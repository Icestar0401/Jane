import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { JournalComponent } from '@/features/journal/journal-component';
import { PrismaJournalRepository } from '@/features/journal/journal-repository';
import { unwrap } from '@/shared/result/result';
import { createTestDb, type TestDb } from '../helpers/test-db';

const db: TestDb = createTestDb();
const repo = new PrismaJournalRepository(db.client);
const journal = new JournalComponent(repo);

afterAll(async () => {
  await db.destroy();
});

beforeEach(async () => {
  await db.client.entryTag.deleteMany({});
  await db.client.attachment.deleteMany({});
  await db.client.entry.deleteMany({});
  await db.client.tag.deleteMany({});
});

describe('JournalComponent — entry creation (ER-1, ER-2, ER-4)', () => {
  it('creates an entry', async () => {
    const entry = unwrap(
      await journal.create({ entryDate: '2026-08-05', bodyMarkdown: 'A decent day.' }),
    );
    expect(entry.bodyMarkdown).toBe('A decent day.');
    expect(entry.moodRating).toBeNull();
  });

  it('rejects an empty body', async () => {
    const result = await journal.create({ entryDate: '2026-08-05', bodyMarkdown: '   ' });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.kind).toBe('ValidationFailed');
  });

  it('allows several entries on the same day, oldest first (ER-2, ER-6)', async () => {
    unwrap(await journal.create({ entryDate: '2026-08-05', bodyMarkdown: 'first' }));
    unwrap(await journal.create({ entryDate: '2026-08-05', bodyMarkdown: 'second' }));
    const listed = await journal.listForDate('2026-08-05');
    expect(listed.map((e) => e.bodyMarkdown)).toEqual(['first', 'second']);
  });

  it('permits backdating to any date (ER-4, Q6:B)', async () => {
    const entry = unwrap(
      await journal.create({ entryDate: '2020-01-15', bodyMarkdown: 'a while ago' }),
    );
    expect(entry.entryDate).toBe('2020-01-15');
  });

  it('stores markdown exactly as written (ER-5)', async () => {
    const source = '# Heading\n\n- a\n- b';
    const entry = unwrap(await journal.create({ entryDate: '2026-08-05', bodyMarkdown: source }));
    expect(entry.bodyMarkdown).toBe(source);
  });
});

describe('JournalComponent — writtenAt never changes on edit (ER-3)', () => {
  it('keeps the original writtenAt after a body update', async () => {
    const created = unwrap(
      await journal.create({ entryDate: '2026-08-05', bodyMarkdown: 'original' }),
    );
    const originalWrittenAt = created.writtenAt.toISOString();

    unwrap(await journal.updateBody(created.id, 'revised'));

    const after = await journal.findWithDetail(created.id);
    expect(after?.bodyMarkdown).toBe('revised');
    expect(after?.writtenAt.toISOString()).toBe(originalWrittenAt);
  });

  it('keeps writtenAt when the entry date is changed', async () => {
    const created = unwrap(await journal.create({ entryDate: '2026-08-05', bodyMarkdown: 'x' }));
    const originalWrittenAt = created.writtenAt.toISOString();
    unwrap(await journal.updateDate(created.id, '2026-07-01'));
    const after = await journal.findWithDetail(created.id);
    expect(after?.entryDate).toBe('2026-07-01');
    expect(after?.writtenAt.toISOString()).toBe(originalWrittenAt);
  });
});

describe('JournalComponent — mood (MO-1, MO-2, MO-3)', () => {
  it('accepts a mood in range', async () => {
    const entry = unwrap(
      await journal.create({ entryDate: '2026-08-05', bodyMarkdown: 'x', moodRating: 4 }),
    );
    expect(entry.moodRating).toBe(4);
  });

  it('rejects a mood outside 1 to 5', async () => {
    const result = await journal.create({
      entryDate: '2026-08-05',
      bodyMarkdown: 'x',
      moodRating: 9,
    });
    expect(result.ok).toBe(false);
  });

  it('treats no mood as null, never as the middling value 3 (MO-2, FR-4.4)', async () => {
    const entry = unwrap(await journal.create({ entryDate: '2026-08-05', bodyMarkdown: 'x' }));
    expect(entry.moodRating).toBeNull();
    expect(entry.moodRating).not.toBe(3);
  });

  it('clears a mood back to null (MO-3)', async () => {
    const entry = unwrap(
      await journal.create({ entryDate: '2026-08-05', bodyMarkdown: 'x', moodRating: 2 }),
    );
    const cleared = unwrap(await journal.setMood(entry.id, null));
    expect(cleared.moodRating).toBeNull();
  });
});

describe('JournalComponent — day mood derivation (MO-4, Q1:A)', () => {
  const at = (iso: string, mood: number | null) => ({
    id: iso,
    entryDate: '2026-08-05',
    writtenAt: new Date(iso),
    bodyMarkdown: 'x',
    moodRating: mood,
  });

  it('takes the latest entry that carries a mood', () => {
    const mood = JournalComponent.deriveDayMood([
      at('2026-08-05T08:00:00Z', 1),
      at('2026-08-05T14:00:00Z', 3),
      at('2026-08-05T22:00:00Z', 5),
    ]);
    expect(mood).toBe(5);
  });

  it('skips a later entry with no mood rather than clearing the day', () => {
    const mood = JournalComponent.deriveDayMood([
      at('2026-08-05T08:00:00Z', 2),
      at('2026-08-05T22:00:00Z', null),
    ]);
    expect(mood).toBe(2);
  });

  it('returns null when nothing carries a mood', () => {
    expect(JournalComponent.deriveDayMood([at('2026-08-05T08:00:00Z', null)])).toBeNull();
  });

  it('returns null for no entries', () => {
    expect(JournalComponent.deriveDayMood([])).toBeNull();
  });
});

describe('JournalComponent — tags (TG-1 to TG-5)', () => {
  it('lower-cases and deduplicates on save', async () => {
    const entry = unwrap(
      await journal.create({
        entryDate: '2026-08-05',
        bodyMarkdown: 'x',
        tags: ['Work', 'work', ' WORK '],
      }),
    );
    expect(entry.tags).toEqual(['work']);
  });

  it('reuses an existing tag row rather than duplicating (TG-2)', async () => {
    unwrap(await journal.create({ entryDate: '2026-08-05', bodyMarkdown: 'a', tags: ['tired'] }));
    unwrap(await journal.create({ entryDate: '2026-08-06', bodyMarkdown: 'b', tags: ['Tired'] }));
    const tags = await journal.listAllTags();
    expect(tags.filter((t) => t.name === 'tired')).toHaveLength(1);
    expect(tags.find((t) => t.name === 'tired')?.usageCount).toBe(2);
  });

  it('replaces the whole tag set (TG-3)', async () => {
    const entry = unwrap(
      await journal.create({ entryDate: '2026-08-05', bodyMarkdown: 'x', tags: ['a', 'b'] }),
    );
    const updated = unwrap(await journal.setTags(entry.id, ['c']));
    expect(updated.tags).toEqual(['c']);
  });

  it('keeps a tag with no remaining associations (TG-4)', async () => {
    const entry = unwrap(
      await journal.create({ entryDate: '2026-08-05', bodyMarkdown: 'x', tags: ['orphan'] }),
    );
    unwrap(await journal.setTags(entry.id, []));
    const tags = await journal.listAllTags();
    // Deleting it would shrink the autocomplete vocabulary the user built.
    expect(tags.map((t) => t.name)).toContain('orphan');
  });

  it('orders suggestions by usage then name (TG-5)', async () => {
    unwrap(await journal.create({ entryDate: '2026-08-01', bodyMarkdown: 'x', tags: ['common'] }));
    unwrap(await journal.create({ entryDate: '2026-08-02', bodyMarkdown: 'y', tags: ['common'] }));
    unwrap(await journal.create({ entryDate: '2026-08-03', bodyMarkdown: 'z', tags: ['rare'] }));
    const tags = await journal.listAllTags();
    expect(tags[0]?.name).toBe('common');
  });

  it('rejects more than 20 tags', async () => {
    const many = Array.from({ length: 21 }, (_, i) => `tag${i}`);
    const result = await journal.create({
      entryDate: '2026-08-05',
      bodyMarkdown: 'x',
      tags: many,
    });
    expect(result.ok).toBe(false);
  });
});

describe('JournalComponent — search (SR-1 to SR-6, completing S8)', () => {
  beforeEach(async () => {
    unwrap(
      await journal.create({
        entryDate: '2026-08-01',
        bodyMarkdown: 'Felt Anxious about the deadline',
        tags: ['work'],
      }),
    );
    unwrap(
      await journal.create({
        entryDate: '2026-08-05',
        bodyMarkdown: 'A calm and restful day',
        tags: ['rest'],
      }),
    );
  });

  it('matches case-insensitively (SR-1)', async () => {
    const results = await journal.search('anxious', null);
    expect(results).toHaveLength(1);
    expect(results[0]?.entry.bodyMarkdown).toContain('Anxious');
  });

  it('matches tag names from the same box (SR-2)', async () => {
    const results = await journal.search('rest', null);
    // Matches both the tag "rest" and the word "restful".
    expect(results.length).toBeGreaterThanOrEqual(1);
    expect(results.some((r) => r.entry.tags.includes('rest'))).toBe(true);
  });

  it('filters by tag independently of the query (SR-3)', async () => {
    const results = await journal.search('', 'work');
    expect(results).toHaveLength(1);
    expect(results[0]?.entry.tags).toContain('work');
  });

  it('returns newest first (SR-4)', async () => {
    const results = await journal.search('day', null);
    const dates = results.map((r) => r.entry.entryDate);
    expect(dates).toEqual([...dates].sort().reverse());
  });

  it('returns nothing for a blank query with no filter, rather than everything (SR-5)', async () => {
    expect(await journal.search('', null)).toEqual([]);
  });

  it('returns an empty list when nothing matches (SR-6)', async () => {
    expect(await journal.search('zzzzznotpresent', null)).toEqual([]);
  });

  it('provides an excerpt containing the match', async () => {
    const results = await journal.search('deadline', null);
    expect(results[0]?.excerpt.toLowerCase()).toContain('deadline');
  });

  it('reports which tags matched', async () => {
    const results = await journal.search('work', null);
    expect(results[0]?.matchedTags).toContain('work');
  });
});
