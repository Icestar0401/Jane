import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { AttachmentComponent, isPreviewableImage } from '@/features/attachments/attachment-component';
import { PrismaAttachmentRepository } from '@/features/attachments/attachment-repository';
import { PrismaJournalRepository } from '@/features/journal/journal-repository';
import { LocalAttachmentStore } from '@/shared/ports/local-attachment-store';
import type { StorageRef } from '@/shared/ports/attachment-store-port';
import { unwrap } from '@/shared/result/result';
import { createTestDb, type TestDb } from '../helpers/test-db';

const db: TestDb = createTestDb();
const storeDir = mkdtempSync(join(tmpdir(), 'planner-attach-'));
const store = new LocalAttachmentStore(storeDir);
const repo = new PrismaAttachmentRepository(db.client);
const journal = new PrismaJournalRepository(db.client);
const attachments = new AttachmentComponent(repo, store);

afterAll(async () => {
  await db.destroy();
  rmSync(storeDir, { recursive: true, force: true });
});

let entryId: string;

beforeEach(async () => {
  await db.client.attachment.deleteMany({});
  await db.client.entry.deleteMany({});
  const entry = await journal.create({ entryDate: '2026-08-05', bodyMarkdown: 'day' });
  entryId = entry.id;
});

const file = (name: string, type: string, bytes: number) => ({
  filename: name,
  contentType: type,
  content: Buffer.alloc(bytes, 1),
});

describe('AttachmentComponent — size limit (AT-2, AT-3)', () => {
  it('accepts a file under the limit', async () => {
    const record = unwrap(
      await attachments.attach(entryId, '2026-08-05', file('notes.txt', 'text/plain', 1024)),
    );
    expect(record.sizeBytes).toBe(1024);
  });

  it('rejects a file over 25MB, naming the actual limit', async () => {
    const result = await attachments.attach(
      entryId,
      '2026-08-05',
      file('huge.bin', 'application/octet-stream', 26_214_401),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.kind).toBe('FileTooLarge');
      if (result.error.kind === 'FileTooLarge') {
        expect(result.error.limitBytes).toBe(26_214_400);
        expect(result.error.sizeBytes).toBe(26_214_401);
      }
    }
  });

  it('accepts a file exactly at the limit', async () => {
    const result = await attachments.attach(
      entryId,
      '2026-08-05',
      file('exact.bin', 'application/octet-stream', 26_214_400),
    );
    expect(result.ok).toBe(true);
  });

  it('rejects an empty file', async () => {
    const result = await attachments.attach(entryId, '2026-08-05', file('e.txt', 'text/plain', 0));
    expect(result.ok).toBe(false);
  });
});

describe('AttachmentComponent — any type is accepted (AT-1, accepted risk R-1)', () => {
  it('accepts an executable without inspection', async () => {
    // This is deliberate policy, not an oversight: CQ6:B chose any file type, and
    // the containment is that nothing lands under a user-controlled name (AT-4)
    // and nothing is served inline (AT-6).
    const record = unwrap(
      await attachments.attach(
        entryId,
        '2026-08-05',
        file('payload.exe', 'application/x-msdownload', 64),
      ),
    );
    expect(record.contentType).toBe('application/x-msdownload');
  });

  it('accepts an html file', async () => {
    const record = unwrap(
      await attachments.attach(entryId, '2026-08-05', file('page.html', 'text/html', 32)),
    );
    expect(record.filename).toBe('page.html');
  });
});

describe('AttachmentComponent — the filename never reaches the filesystem (AT-4)', () => {
  it('stores under a generated id in a date-sharded path', async () => {
    const record = unwrap(
      await attachments.attach(entryId, '2026-08-05', file('report.pdf', 'application/pdf', 16)),
    );
    expect(record.storageRef).toMatch(/^2026\/08\/[0-9a-f]{32}$/);
    expect(record.storageRef).not.toContain('report');
  });

  it('neutralises a traversal attempt in the supplied filename', async () => {
    const record = unwrap(
      await attachments.attach(
        entryId,
        '2026-08-05',
        file('../../../etc/passwd', 'text/plain', 16),
      ),
    );
    // The name is preserved for the download header but plays no part in the path.
    expect(record.filename).toBe('../../../etc/passwd');
    expect(record.storageRef).toMatch(/^2026\/08\/[0-9a-f]{32}$/);
    expect(await store.exists(record.storageRef)).toBe(true);
  });

  it('refuses a ref that would escape the base directory', async () => {
    await expect(store.get('../../escape' as StorageRef)).resolves.toBeNull();
    await expect(store.exists('../../escape' as StorageRef)).resolves.toBe(false);
  });
});

describe('AttachmentComponent — deletion ordering (AT-8, Q9:C)', () => {
  it('removes the binary and the metadata', async () => {
    const record = unwrap(
      await attachments.attach(entryId, '2026-08-05', file('a.txt', 'text/plain', 8)),
    );
    expect(await store.exists(record.storageRef)).toBe(true);

    unwrap(await attachments.delete(record.id));

    expect(await store.exists(record.storageRef)).toBe(false);
    expect(await repo.findById(record.id)).toBeNull();
  });

  it('reports NotFound for an unknown attachment', async () => {
    const result = await attachments.delete('missing');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.kind).toBe('NotFound');
  });

  it('surfaces a broken reference as NotFound rather than crashing', async () => {
    const record = unwrap(
      await attachments.attach(entryId, '2026-08-05', file('a.txt', 'text/plain', 8)),
    );
    // Simulate the failure mode Q9:C deliberately prefers: a row pointing at
    // nothing, which is visible and diagnosable.
    await store.delete(record.storageRef);

    const result = await attachments.read(record.id);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.kind).toBe('NotFound');
  });
});

describe('AttachmentComponent — entry deletion leaves nothing orphaned (AT-9)', () => {
  it('removes every binary for the entry', async () => {
    const a = unwrap(await attachments.attach(entryId, '2026-08-05', file('a', 'text/plain', 8)));
    const b = unwrap(await attachments.attach(entryId, '2026-08-05', file('b', 'text/plain', 8)));

    await attachments.deleteAllForEntry(entryId);

    expect(await store.exists(a.storageRef)).toBe(false);
    expect(await store.exists(b.storageRef)).toBe(false);
  });
});

describe('AttachmentComponent — round trip', () => {
  it('reads back exactly what was written', async () => {
    const content = Buffer.from('hello attachment', 'utf8');
    const record = unwrap(
      await attachments.attach(entryId, '2026-08-05', {
        filename: 'greeting.txt',
        contentType: 'text/plain',
        content,
      }),
    );
    const read = unwrap(await attachments.read(record.id));
    expect(read.content.toString('utf8')).toBe('hello attachment');
    expect(read.record.filename).toBe('greeting.txt');
  });
});

describe('isPreviewableImage — decides inline preview only, never the response header', () => {
  it('recognises common image types', () => {
    expect(isPreviewableImage('image/png')).toBe(true);
    expect(isPreviewableImage('IMAGE/JPEG')).toBe(true);
  });

  it('does not treat svg as previewable', () => {
    // SVG can carry script, and AT-1 means the type is attacker-controlled.
    expect(isPreviewableImage('image/svg+xml')).toBe(false);
  });

  it('does not treat html as previewable', () => {
    expect(isPreviewableImage('text/html')).toBe(false);
  });
});
