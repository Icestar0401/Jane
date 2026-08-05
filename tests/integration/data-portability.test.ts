/**
 * Data portability tests — S16, FR-8.1 to FR-8.3.
 *
 * The most important test here is the COMPLETENESS test: it asserts every persisted
 * domain has both an export and an erasure contributor. That is the mechanism which
 * stops FR-8.2 decaying silently the first time someone adds a table and forgets the
 * export — turning an invisible incomplete export into a failing test.
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { DataPortabilityService } from '@/features/portability/data-portability-service';
import { PrismaAttachmentRepository } from '@/features/attachments/attachment-repository';
import { AttachmentComponent } from '@/features/attachments/attachment-component';
import { PrismaJournalRepository } from '@/features/journal/journal-repository';
import { PrismaTaskRepository } from '@/features/tasks/task-repository';
import { PrismaGoalRepository } from '@/features/goals/goal-repository';
import { PrismaReflectionRepository } from '@/features/reflection/reflection-repository';
import { LocalAttachmentStore } from '@/shared/ports/local-attachment-store';
import { createContributorRegistry } from '@/shared/portability/contributor-registry';
import {
  ALL_CONTRIBUTOR_NAMES,
} from '@/shared/portability/register-contributors';
import {
  createTaskErasureContributor,
  createTaskExportContributor,
} from '@/features/tasks/task-contributors';
import {
  createGoalErasureContributor,
  createGoalExportContributor,
} from '@/features/goals/goal-contributors';
import {
  createAccountErasureContributor,
  createAccountExportContributor,
} from '@/features/account/account-contributors';
import {
  createAttachmentErasureContributor,
  createAttachmentExportContributor,
  createJournalErasureContributor,
  createJournalExportContributor,
} from '@/features/journal/journal-contributors';
import {
  createReflectionErasureContributor,
  createReflectionExportContributor,
} from '@/features/reflection/reflection-contributors';
import { PrismaAccountRepository } from '@/features/account/account-repository';
import { unwrap } from '@/shared/result/result';
import { createTestDb, utcDate, type TestDb } from '../helpers/test-db';

const db: TestDb = createTestDb();
const storeDir = mkdtempSync(join(tmpdir(), 'planner-export-'));
const store = new LocalAttachmentStore(storeDir);

const taskRepo = new PrismaTaskRepository(db.client);
const goalRepo = new PrismaGoalRepository(db.client);
const journalRepo = new PrismaJournalRepository(db.client);
const attachmentRepo = new PrismaAttachmentRepository(db.client);
const reflectionRepo = new PrismaReflectionRepository(db.client);
const accountRepo = new PrismaAccountRepository(db.client);
const attachments = new AttachmentComponent(attachmentRepo, store);

/** A registry wired to the test database, mirroring register-contributors.ts. */
function buildRegistry() {
  const registry = createContributorRegistry();
  registry.registerExport(createTaskExportContributor(taskRepo));
  registry.registerErasure(createTaskErasureContributor(taskRepo));
  registry.registerExport(createGoalExportContributor(goalRepo));
  registry.registerErasure(createGoalErasureContributor(goalRepo));
  registry.registerExport(createAccountExportContributor(accountRepo));
  registry.registerErasure(createAccountErasureContributor(accountRepo));
  // Attachments before journal — the ordering the production registration relies on.
  registry.registerExport(createAttachmentExportContributor(attachmentRepo));
  registry.registerErasure(createAttachmentErasureContributor(attachmentRepo, store));
  registry.registerExport(createJournalExportContributor(journalRepo));
  registry.registerErasure(createJournalErasureContributor(journalRepo));
  registry.registerExport(createReflectionExportContributor(reflectionRepo));
  registry.registerErasure(createReflectionErasureContributor(reflectionRepo));
  return registry;
}

function buildService() {
  return new DataPortabilityService(buildRegistry(), attachmentRepo, store);
}

afterAll(async () => {
  await db.destroy();
  rmSync(storeDir, { recursive: true, force: true });
});

beforeEach(async () => {
  await db.client.reflection.deleteMany({});
  await db.client.entryTag.deleteMany({});
  await db.client.attachment.deleteMany({});
  await db.client.entry.deleteMany({});
  await db.client.tag.deleteMany({});
  await db.client.task.deleteMany({});
  await db.client.goal.updateMany({ data: { parentGoalId: null } });
  await db.client.goal.deleteMany({});
  await db.client.session.deleteMany({});
  await db.client.account.deleteMany({});
});

async function seedEverything(): Promise<{ attachmentId: string }> {
  await accountRepo.createAccount('jane', 'argon2-hash-placeholder');
  await taskRepo.create({ title: 'a task', plannedDate: '2026-08-05' }, 0);
  await goalRepo.create({ title: 'a goal', scope: 'week', periodStart: '2026-08-03' });

  const entry = await journalRepo.create({
    entryDate: '2026-08-05',
    bodyMarkdown: 'private thoughts',
    moodRating: 3,
  });
  await journalRepo.replaceTags(entry.id, ['personal']);

  const attachment = unwrap(
    await attachments.attach(entry.id, '2026-08-05', {
      filename: 'photo.png',
      contentType: 'image/png',
      content: Buffer.from('fake-image-bytes'),
    }),
  );

  await db.client.reflection.create({
    data: {
      horizon: 'day',
      periodStart: utcDate('2026-08-05'),
      periodEnd: utcDate('2026-08-05'),
      summary: 's',
      patterns: 'p',
      suggestedAdjustments: 'a',
      modelId: 'test-model',
    },
  });

  return { attachmentId: attachment.id };
}

describe('S16 completeness — every domain has contributors (FR-8.2)', () => {
  it('registers a contributor for every persisted domain', () => {
    const names = buildService().registeredNames();
    for (const expected of ALL_CONTRIBUTOR_NAMES) {
      expect(names).toContain(expected);
    }
  });

  it('has BOTH an export and an erasure contributor for each domain', () => {
    const registry = buildRegistry();
    const exportNames = registry.allExport().map((c) => c.name).sort();
    const erasureNames = registry.allErasure().map((c) => c.name).sort();
    // A domain with only one of the two would export data it cannot erase, or erase
    // data it never exported. Both are silent failures of FR-8.2.
    expect(exportNames).toEqual(erasureNames);
  });

  it('rejects a duplicate contributor name rather than silently overwriting', () => {
    const registry = buildRegistry();
    expect(() => registry.registerExport(createTaskExportContributor(taskRepo))).toThrow(
      /already registered/,
    );
  });
});

describe('S16 export — FR-8.1', () => {
  it('includes every section', async () => {
    await seedEverything();
    const bundle = unwrap(await buildService().exportAll());

    for (const section of ALL_CONTRIBUTOR_NAMES) {
      expect(Object.keys(bundle.data)).toContain(section);
    }
  });

  it('includes the actual content, not just structure', async () => {
    await seedEverything();
    const bundle = unwrap(await buildService().exportAll());
    const json = JSON.stringify(bundle);

    expect(json).toContain('a task');
    expect(json).toContain('a goal');
    expect(json).toContain('private thoughts');
    expect(json).toContain('personal');
    expect(json).toContain('photo.png');
  });

  it('includes attachment binaries', async () => {
    const { attachmentId } = await seedEverything();
    const bundle = unwrap(await buildService().exportAll());

    const encoded = bundle.attachmentBinaries[attachmentId];
    expect(encoded).toBeDefined();
    expect(Buffer.from(encoded as string, 'base64').toString('utf8')).toBe('fake-image-bytes');
  });

  it('EXCLUDES the password hash and session tokens', async () => {
    await seedEverything();
    const json = JSON.stringify(unwrap(await buildService().exportAll()));

    // Credential material in a file the user may store unencrypted is a needless
    // exposure, so account export is deliberately narrowed to the username.
    expect(json).not.toContain('argon2-hash-placeholder');
    expect(json).not.toContain('passwordHash');
  });

  it('is self-describing so it can be reconstructed elsewhere', async () => {
    await seedEverything();
    const bundle = unwrap(await buildService().exportAll());
    expect(bundle.format).toBe('daily-planner-export');
    expect(bundle.version).toBe(1);
    expect(bundle.exportedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(bundle.notes.length).toBeGreaterThan(0);
  });

  it('reports a missing binary rather than silently dropping it', async () => {
    const { attachmentId } = await seedEverything();
    const record = await attachmentRepo.findById(attachmentId);
    if (!record) throw new Error('fixture');
    await store.delete(record.storageRef);

    const bundle = unwrap(await buildService().exportAll());

    expect(bundle.attachmentBinaries[attachmentId]).toBeUndefined();
    expect(bundle.notes.some((n) => n.includes('missing'))).toBe(true);
  });
});

describe('S16 erasure — FR-8.2, FR-8.3', () => {
  it('refuses without the exact acknowledgement', async () => {
    await seedEverything();
    const result = await buildService().eraseAll({
      acknowledgement: 'yes' as 'I understand this permanently deletes everything',
    });
    expect(result.ok).toBe(false);
    // Nothing was touched.
    expect(await taskRepo.listAll()).toHaveLength(1);
  });

  it('genuinely deletes content, not a soft-delete flag', async () => {
    await seedEverything();

    unwrap(
      await buildService().eraseAll({
        acknowledgement: 'I understand this permanently deletes everything',
      }),
    );

    expect(await taskRepo.listAll()).toHaveLength(0);
    expect(await goalRepo.listAll()).toHaveLength(0);
    expect(await journalRepo.listAll()).toHaveLength(0);
    expect(await attachmentRepo.listAll()).toHaveLength(0);
    expect(await reflectionRepo.listAll()).toHaveLength(0);
  });

  it('deletes attachment binaries from disk too', async () => {
    const { attachmentId } = await seedEverything();
    const record = await attachmentRepo.findById(attachmentId);
    if (!record) throw new Error('fixture');
    expect(await store.exists(record.storageRef)).toBe(true);

    unwrap(
      await buildService().eraseAll({
        acknowledgement: 'I understand this permanently deletes everything',
      }),
    );

    expect(await store.exists(record.storageRef)).toBe(false);
  });

  it('KEEPS the account so the app remains usable', async () => {
    await seedEverything();

    unwrap(
      await buildService().eraseAll({
        acknowledgement: 'I understand this permanently deletes everything',
      }),
    );

    // Deliberate narrowing: FR-8.2 erases content. Deleting the account would leave
    // the app unusable with no registration flow to recover through (FR-7.2).
    expect(await accountRepo.countAccounts()).toBe(1);
  });

  it('reports what was erased', async () => {
    await seedEverything();
    const summary = unwrap(
      await buildService().eraseAll({
        acknowledgement: 'I understand this permanently deletes everything',
      }),
    );
    expect(summary.erased).toContain('journal');
    expect(summary.erased).toContain('reflections');
    expect(summary.binariesDeleted).toBe(1);
  });
});
