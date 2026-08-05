import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { TaskComponent } from '@/features/tasks/task-component';
import { PrismaTaskRepository } from '@/features/tasks/task-repository';
import { unwrap } from '@/shared/result/result';
import { createTestDb, type TestDb } from '../helpers/test-db';

const db: TestDb = createTestDb();
const repo = new PrismaTaskRepository(db.client);
const tasks = new TaskComponent(repo);

afterAll(async () => {
  await db.destroy();
});

beforeEach(async () => {
  await db.client.task.deleteMany({});
});

describe('TaskComponent — creation (TR-1, TR-2)', () => {
  it('appends new tasks in order', async () => {
    unwrap(await tasks.create({ title: 'first', plannedDate: '2026-08-05' }));
    unwrap(await tasks.create({ title: 'second', plannedDate: '2026-08-05' }));
    const listed = await tasks.listForDate('2026-08-05');
    expect(listed.map((t) => [t.title, t.position])).toEqual([
      ['first', 0],
      ['second', 1],
    ]);
  });

  it('rejects a whitespace-only title even if the schema was bypassed', async () => {
    const result = await tasks.create({ title: '   ', plannedDate: '2026-08-05' });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.kind).toBe('ValidationFailed');
  });
});

describe('TaskComponent — completion preserves the planned date (TR-4, Q1:C)', () => {
  it('keeps plannedDate and records when it was actually finished', async () => {
    const task = unwrap(await tasks.create({ title: 'late', plannedDate: '2026-08-01' }));
    const finishedOn = new Date('2026-08-06T10:00:00Z');

    const done = unwrap(await tasks.setComplete(task.id, true, finishedOn));

    // The gap between these two is the data Q1:C exists to capture.
    expect(done.plannedDate).toBe('2026-08-01');
    expect(done.completedAt?.toISOString()).toBe(finishedOn.toISOString());
  });

  it('can be un-completed', async () => {
    const task = unwrap(await tasks.create({ title: 't', plannedDate: '2026-08-05' }));
    unwrap(await tasks.setComplete(task.id, true));
    const reopened = unwrap(await tasks.setComplete(task.id, false));
    expect(reopened.completedAt).toBeNull();
  });

  it('reports NotFound for an unknown task rather than throwing', async () => {
    const result = await tasks.setComplete('does-not-exist', true);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.kind).toBe('NotFound');
  });
});

describe('TaskComponent — carry-over (TR-5 to TR-8, Q2:D)', () => {
  it('returns nothing at all when there is no outstanding work (TR-7)', async () => {
    unwrap(await tasks.create({ title: 'today', plannedDate: '2026-08-05' }));
    const carried = await tasks.carriedOverFor('2026-08-05');
    expect(carried).toEqual({ recent: [], older: [], olderCount: 0 });
  });

  it('lists recent carry-over individually and groups the older ones', async () => {
    // Window is 7 days, so the cutoff for 2026-08-10 is 2026-08-03.
    unwrap(await tasks.create({ title: 'ancient', plannedDate: '2026-06-01' }));
    unwrap(await tasks.create({ title: 'old', plannedDate: '2026-07-30' }));
    unwrap(await tasks.create({ title: 'recent', plannedDate: '2026-08-08' }));

    const carried = await tasks.carriedOverFor('2026-08-10');

    expect(carried.recent.map((t) => t.title)).toEqual(['recent']);
    expect(carried.older.map((t) => t.title)).toEqual(['ancient', 'old']);
    // TR-6: nothing is hidden — the count is always reported.
    expect(carried.olderCount).toBe(2);
  });

  it('excludes completed past tasks whenever they were completed (TR-8)', async () => {
    const late = unwrap(await tasks.create({ title: 'done late', plannedDate: '2026-08-01' }));
    unwrap(await tasks.setComplete(late.id, true, new Date('2026-08-09T00:00:00Z')));

    const carried = await tasks.carriedOverFor('2026-08-10');

    expect([...carried.recent, ...carried.older]).toHaveLength(0);
  });

  it('does not treat today as carried over', async () => {
    unwrap(await tasks.create({ title: 'today', plannedDate: '2026-08-05' }));
    const carried = await tasks.carriedOverFor('2026-08-05');
    expect(carried.olderCount).toBe(0);
    expect(carried.recent).toHaveLength(0);
  });
});

describe('TaskComponent — reordering requires the complete set (TR-9)', () => {
  it('rejects a partial order and changes nothing', async () => {
    const a = unwrap(await tasks.create({ title: 'a', plannedDate: '2026-08-05' }));
    unwrap(await tasks.create({ title: 'b', plannedDate: '2026-08-05' }));

    const result = await tasks.reorderWithinDay('2026-08-05', [a.id]);

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.kind).toBe('ValidationFailed');
    const unchanged = await tasks.listForDate('2026-08-05');
    expect(unchanged.map((t) => t.title)).toEqual(['a', 'b']);
  });

  it('rejects an order naming a task from another day', async () => {
    unwrap(await tasks.create({ title: 'a', plannedDate: '2026-08-05' }));
    const other = unwrap(await tasks.create({ title: 'other', plannedDate: '2026-08-06' }));
    const result = await tasks.reorderWithinDay('2026-08-05', [other.id]);
    expect(result.ok).toBe(false);
  });

  it('applies a complete reordering', async () => {
    const a = unwrap(await tasks.create({ title: 'a', plannedDate: '2026-08-05' }));
    const b = unwrap(await tasks.create({ title: 'b', plannedDate: '2026-08-05' }));
    unwrap(await tasks.reorderWithinDay('2026-08-05', [b.id, a.id]));
    const after = await tasks.listForDate('2026-08-05');
    expect(after.map((t) => t.title)).toEqual(['b', 'a']);
  });
});

describe('TaskComponent — deletion keeps positions contiguous (TR-12)', () => {
  it('closes the gap', async () => {
    unwrap(await tasks.create({ title: 'a', plannedDate: '2026-08-05' }));
    const b = unwrap(await tasks.create({ title: 'b', plannedDate: '2026-08-05' }));
    unwrap(await tasks.create({ title: 'c', plannedDate: '2026-08-05' }));

    unwrap(await tasks.delete(b.id));

    const after = await tasks.listForDate('2026-08-05');
    expect(after.map((t) => [t.title, t.position])).toEqual([
      ['a', 0],
      ['c', 1],
    ]);
  });
});
