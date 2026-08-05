/**
 * PeriodSnapshotReader tests.
 *
 * THIS FILE IS A UNIT 1 EXIT CRITERION.
 *
 * Per Units Generation Q2:B the reader reads journal entries and mood ratings
 * from Unit 1 onward, but no UI creates entries until Unit 2. Those code paths
 * are live and unexercised by normal use — precisely the situation where a bug
 * stays invisible because nothing calls it.
 *
 * These tests therefore seed Entry rows DIRECTLY, bypassing the absent journal
 * domain, and assert the reader returns them correctly grouped with moods derived
 * per date. Without this, "it compiles and the app runs" would be mistaken for
 * evidence that the journal read path works.
 */
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { PrismaGoalRepository } from '@/features/goals/goal-repository';
import { PrismaTaskRepository } from '@/features/tasks/task-repository';
import { PrismaPeriodSnapshotReader } from '@/shared/readmodel/period-snapshot-reader';
import { resolve } from '@/shared/period/period-component';
import { createTestDb, utcDate, type TestDb } from '../helpers/test-db';

const db: TestDb = createTestDb();
const reader = new PrismaPeriodSnapshotReader(db.client);
const tasks = new PrismaTaskRepository(db.client);
const goals = new PrismaGoalRepository(db.client);

afterAll(async () => {
  await db.destroy();
});

beforeEach(async () => {
  await db.client.entryTag.deleteMany({});
  await db.client.attachment.deleteMany({});
  await db.client.entry.deleteMany({});
  await db.client.task.deleteMany({});
  await db.client.goal.updateMany({ data: { parentGoalId: null } });
  await db.client.goal.deleteMany({});
});

/** Seeds a journal entry directly — Unit 2's writer does not exist yet. */
async function seedEntry(
  entryDate: string,
  body: string,
  moodRating: number | null,
  writtenAt: string,
): Promise<void> {
  await db.client.entry.create({
    data: {
      entryDate: utcDate(entryDate),
      writtenAt: new Date(writtenAt),
      bodyMarkdown: body,
      moodRating,
    },
  });
}

describe('PeriodSnapshotReader — task and goal reads (Unit 1 exercised paths)', () => {
  it('returns tasks within the period with correct stats', async () => {
    await tasks.create({ title: 'a', plannedDate: '2026-08-03' }, 0);
    const b = await tasks.create({ title: 'b', plannedDate: '2026-08-05' }, 0);
    await tasks.setCompletedAt(b.id, new Date('2026-08-05T12:00:00Z'));
    await tasks.create({ title: 'outside', plannedDate: '2026-09-01' }, 0);

    const snapshot = await reader.read(resolve('week', '2026-08-05'));

    expect(snapshot.tasks.map((t) => t.title)).toEqual(['a', 'b']);
    expect(snapshot.taskStats).toEqual({ total: 2, completed: 1 });
  });

  it('returns the week goals for a day period, giving Today weekly context', async () => {
    await goals.create({ title: 'This week', scope: 'week', periodStart: '2026-08-03' });

    const snapshot = await reader.read(resolve('day', '2026-08-05'));

    expect(snapshot.goals.map((g) => g.title)).toEqual(['This week']);
  });

  it('returns month goals plus the weeks within, for a month period', async () => {
    await goals.create({ title: 'August', scope: 'month', periodStart: '2026-08-01' });
    await goals.create({ title: 'Week 1', scope: 'week', periodStart: '2026-08-03' });
    await goals.create({ title: 'Other year', scope: 'week', periodStart: '2027-02-01' });

    const snapshot = await reader.read(resolve('month', '2026-08-01'));

    expect(snapshot.goals.map((g) => g.title).sort()).toEqual(['August', 'Week 1']);
  });
});

describe('PeriodSnapshotReader — journal read paths (INERT in Unit 1, seeded directly)', () => {
  it('returns entries falling within the period, ordered by when written', async () => {
    await seedEntry('2026-08-04', 'monday thoughts', 4, '2026-08-04T20:00:00Z');
    await seedEntry('2026-08-06', 'wednesday thoughts', 2, '2026-08-06T21:00:00Z');
    await seedEntry('2026-09-01', 'next month', 5, '2026-09-01T20:00:00Z');

    const snapshot = await reader.read(resolve('week', '2026-08-05'));

    expect(snapshot.entries.map((e) => e.bodyMarkdown)).toEqual([
      'monday thoughts',
      'wednesday thoughts',
    ]);
  });

  it('returns an empty list when no entries exist, which is the Unit 1 reality', async () => {
    await tasks.create({ title: 'a', plannedDate: '2026-08-05' }, 0);
    const snapshot = await reader.read(resolve('week', '2026-08-05'));
    expect(snapshot.entries).toEqual([]);
    expect(snapshot.moods).toEqual([]);
  });

  it('preserves a null mood as null rather than defaulting it (FR-4.4)', async () => {
    await seedEntry('2026-08-05', 'no mood recorded', null, '2026-08-05T20:00:00Z');

    const snapshot = await reader.read(resolve('day', '2026-08-05'));

    expect(snapshot.entries[0]?.moodRating).toBeNull();
    // A null mood must not appear as a day mood at all — it is absent, not middling.
    expect(snapshot.moods).toEqual([]);
  });

  it('round-trips entryDate as a calendar date (XR-3)', async () => {
    await seedEntry('2026-01-01', 'new year', 3, '2026-01-01T23:00:00Z');
    const snapshot = await reader.read(resolve('day', '2026-01-01'));
    expect(snapshot.entries[0]?.entryDate).toBe('2026-01-01');
  });
});

describe('PeriodSnapshotReader — day mood derivation (S10, latest-entry rule)', () => {
  it('takes the latest mood of the day when several entries carry one', async () => {
    await seedEntry('2026-08-05', 'morning was rough', 1, '2026-08-05T08:00:00Z');
    await seedEntry('2026-08-05', 'afternoon better', 3, '2026-08-05T14:00:00Z');
    await seedEntry('2026-08-05', 'ended well', 5, '2026-08-05T22:00:00Z');

    const snapshot = await reader.read(resolve('day', '2026-08-05'));

    // The documented rule: latest wins. Not a mean (2.99 would be meaningless on
    // an ordinal scale) and not the extreme (one bad hour should not define a day).
    expect(snapshot.moods).toEqual([{ date: '2026-08-05', rating: 5 }]);
    expect(await reader.dayMood('2026-08-05')).toBe(5);
  });

  it('ignores entries with no mood when deriving the day mood', async () => {
    await seedEntry('2026-08-05', 'rated', 2, '2026-08-05T08:00:00Z');
    await seedEntry('2026-08-05', 'unrated but later', null, '2026-08-05T22:00:00Z');

    // The later entry has no mood, so it must not blank out the earlier rating.
    expect(await reader.dayMood('2026-08-05')).toBe(2);
  });

  it('returns null for a day with no moods at all', async () => {
    expect(await reader.dayMood('2026-08-05')).toBeNull();
  });

  it('derives one mood per date across a week', async () => {
    await seedEntry('2026-08-03', 'mon', 3, '2026-08-03T20:00:00Z');
    await seedEntry('2026-08-05', 'wed early', 1, '2026-08-05T08:00:00Z');
    await seedEntry('2026-08-05', 'wed late', 4, '2026-08-05T20:00:00Z');

    const snapshot = await reader.read(resolve('week', '2026-08-05'));

    expect(snapshot.moods).toEqual([
      { date: '2026-08-03', rating: 3 },
      { date: '2026-08-05', rating: 4 },
    ]);
  });
});

describe('PeriodSnapshotReader — isEmpty, which Unit 3 depends on (S14)', () => {
  it('is empty when the period has nothing at all', async () => {
    expect(await reader.isEmpty(resolve('week', '2026-08-05'))).toBe(true);
  });

  it('is not empty when a task exists', async () => {
    await tasks.create({ title: 'a', plannedDate: '2026-08-05' }, 0);
    expect(await reader.isEmpty(resolve('week', '2026-08-05'))).toBe(false);
  });

  it('is not empty when only a goal exists', async () => {
    await goals.create({ title: 'W', scope: 'week', periodStart: '2026-08-03' });
    expect(await reader.isEmpty(resolve('week', '2026-08-05'))).toBe(false);
  });

  it('is not empty when only a journal entry exists — the Unit 2 case, working now', async () => {
    await seedEntry('2026-08-05', 'just wrote something', null, '2026-08-05T20:00:00Z');
    expect(await reader.isEmpty(resolve('week', '2026-08-05'))).toBe(false);
  });

  it('ignores data outside the period', async () => {
    await tasks.create({ title: 'elsewhere', plannedDate: '2026-09-15' }, 0);
    expect(await reader.isEmpty(resolve('week', '2026-08-05'))).toBe(true);
  });
});

describe('PeriodSnapshotReader — read-only by construction', () => {
  it('exposes no write methods', () => {
    const surface = Object.getOwnPropertyNames(Object.getPrototypeOf(reader));
    for (const forbidden of ['create', 'update', 'delete', 'save', 'write']) {
      expect(surface).not.toContain(forbidden);
    }
  });
});
