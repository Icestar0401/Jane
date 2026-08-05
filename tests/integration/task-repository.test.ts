import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { PrismaTaskRepository, type TaskRepository } from '@/features/tasks/task-repository';
import { createTestDb, type TestDb } from '../helpers/test-db';

let db: TestDb;
let repo: TaskRepository;

db = createTestDb();
repo = new PrismaTaskRepository(db.client);

afterAll(async () => {
  await db.destroy();
});

beforeEach(async () => {
  await db.client.task.deleteMany({});
  await db.client.goal.deleteMany({});
});

/** Appends in order, mirroring TR-2. */
async function seedDay(date: string, titles: string[]): Promise<void> {
  for (const [i, title] of titles.entries()) {
    await repo.create({ title, plannedDate: date }, i);
  }
}

async function positionsFor(date: string): Promise<number[]> {
  return (await repo.listForDate(date)).map((t) => t.position);
}

describe('TaskRepository — position invariant 0..n-1 (business-logic-model invariants)', () => {
  it('appends contiguously', async () => {
    await seedDay('2026-08-05', ['a', 'b', 'c']);
    expect(await positionsFor('2026-08-05')).toEqual([0, 1, 2]);
  });

  it('closes the gap after a removal', async () => {
    await seedDay('2026-08-05', ['a', 'b', 'c']);
    const tasks = await repo.listForDate('2026-08-05');
    const middle = tasks[1];
    if (!middle) throw new Error('fixture');
    await repo.delete(middle.id);
    await repo.closeGapAfterRemoval('2026-08-05', middle.position);
    expect(await positionsFor('2026-08-05')).toEqual([0, 1]);
  });

  it('rewrites positions contiguously on reorder (TR-9)', async () => {
    await seedDay('2026-08-05', ['a', 'b', 'c']);
    const ids = (await repo.listForDate('2026-08-05')).map((t) => t.id);
    const reversed = [...ids].reverse();
    await repo.applyOrder('2026-08-05', reversed);
    const after = await repo.listForDate('2026-08-05');
    expect(after.map((t) => t.position)).toEqual([0, 1, 2]);
    expect(after.map((t) => t.id)).toEqual(reversed);
  });
});

describe('TaskRepository — moveToDate lands at position 0 (TR-10, Q10:B)', () => {
  it('places the moved task first and shifts the rest up', async () => {
    await seedDay('2026-08-05', ['x']);
    await seedDay('2026-08-06', ['a', 'b']);
    const mover = (await repo.listForDate('2026-08-05'))[0];
    if (!mover) throw new Error('fixture');

    await repo.moveToDate(mover.id, '2026-08-06');

    const dest = await repo.listForDate('2026-08-06');
    expect(dest.map((t) => t.title)).toEqual(['x', 'a', 'b']);
    expect(dest.map((t) => t.position)).toEqual([0, 1, 2]);
    expect(await repo.listForDate('2026-08-05')).toHaveLength(0);
  });

  it('closes the gap on the source date', async () => {
    await seedDay('2026-08-05', ['a', 'b', 'c']);
    const mover = (await repo.listForDate('2026-08-05'))[1];
    if (!mover) throw new Error('fixture');

    await repo.moveToDate(mover.id, '2026-08-07');

    expect(await positionsFor('2026-08-05')).toEqual([0, 1]);
  });

  it('is a no-op when the destination equals the current date', async () => {
    await seedDay('2026-08-05', ['a', 'b']);
    const first = (await repo.listForDate('2026-08-05'))[0];
    if (!first) throw new Error('fixture');
    await repo.moveToDate(first.id, '2026-08-05');
    const after = await repo.listForDate('2026-08-05');
    expect(after.map((t) => t.title)).toEqual(['a', 'b']);
  });
});

describe('TaskRepository — completion never rewrites plannedDate (TR-4, Q1:C)', () => {
  it('records completedAt and leaves plannedDate alone', async () => {
    await seedDay('2026-08-01', ['old']);
    const task = (await repo.listForDate('2026-08-01'))[0];
    if (!task) throw new Error('fixture');

    const completionInstant = new Date('2026-08-06T09:30:00Z');
    const updated = await repo.setCompletedAt(task.id, completionInstant);

    expect(updated.plannedDate).toBe('2026-08-01');
    expect(updated.completedAt?.toISOString()).toBe(completionInstant.toISOString());
  });

  it('un-completing clears completedAt without touching plannedDate', async () => {
    await seedDay('2026-08-01', ['old']);
    const task = (await repo.listForDate('2026-08-01'))[0];
    if (!task) throw new Error('fixture');
    await repo.setCompletedAt(task.id, new Date());
    const reopened = await repo.setCompletedAt(task.id, null);
    expect(reopened.completedAt).toBeNull();
    expect(reopened.plannedDate).toBe('2026-08-01');
  });
});

describe('TaskRepository — carry-over query (TR-5, TR-8)', () => {
  it('returns only incomplete tasks dated before the cutoff', async () => {
    await seedDay('2026-08-01', ['stale']);
    await seedDay('2026-08-02', ['done-late']);
    await seedDay('2026-08-05', ['today']);

    const doneLate = (await repo.listForDate('2026-08-02'))[0];
    if (!doneLate) throw new Error('fixture');
    await repo.setCompletedAt(doneLate.id, new Date('2026-08-04T00:00:00Z'));

    const carried = await repo.listIncompleteBefore('2026-08-05');

    // TR-8: a completed past task never carries over, whenever it was completed.
    expect(carried.map((t) => t.title)).toEqual(['stale']);
  });

  it('returns an empty list when nothing is outstanding (TR-7)', async () => {
    await seedDay('2026-08-05', ['today']);
    expect(await repo.listIncompleteBefore('2026-08-05')).toEqual([]);
  });

  it('orders oldest first', async () => {
    await seedDay('2026-07-20', ['oldest']);
    await seedDay('2026-08-01', ['newer']);
    const carried = await repo.listIncompleteBefore('2026-08-05');
    expect(carried.map((t) => t.title)).toEqual(['oldest', 'newer']);
  });
});

describe('TaskRepository — date-only round-tripping (XR-3)', () => {
  it('reads back the same calendar date it was given', async () => {
    // A host timezone west of UTC would shift this by a day if the repository
    // read stored dates in local time.
    await seedDay('2026-01-01', ['new year']);
    const task = (await repo.listForDate('2026-01-01'))[0];
    expect(task?.plannedDate).toBe('2026-01-01');
  });
});

describe('TaskRepository — period range reads', () => {
  it('returns tasks across a date range ordered by date then position', async () => {
    await seedDay('2026-08-04', ['mon-a', 'mon-b']);
    await seedDay('2026-08-06', ['wed']);
    const range = await repo.listBetween('2026-08-03', '2026-08-09');
    expect(range.map((t) => t.title)).toEqual(['mon-a', 'mon-b', 'wed']);
  });

  it('excludes dates outside the range', async () => {
    await seedDay('2026-08-02', ['before']);
    await seedDay('2026-08-05', ['inside']);
    const range = await repo.listBetween('2026-08-03', '2026-08-09');
    expect(range.map((t) => t.title)).toEqual(['inside']);
  });
});
