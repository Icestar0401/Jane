import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { GoalComponent } from '@/features/goals/goal-component';
import { PrismaGoalRepository } from '@/features/goals/goal-repository';
import { PrismaTaskRepository } from '@/features/tasks/task-repository';
import { unwrap } from '@/shared/result/result';
import { createTestDb, type TestDb } from '../helpers/test-db';

const db: TestDb = createTestDb();
const goalRepo = new PrismaGoalRepository(db.client);
const taskRepo = new PrismaTaskRepository(db.client);
const goals = new GoalComponent(goalRepo, taskRepo);

afterAll(async () => {
  await db.destroy();
});

beforeEach(async () => {
  await db.client.task.deleteMany({});
  await db.client.goal.updateMany({ data: { parentGoalId: null } });
  await db.client.goal.deleteMany({});
});

describe('GoalComponent — period normalisation on save (GR-2)', () => {
  it('normalises a mid-week date to the Monday for a week goal', async () => {
    // 2026-08-05 is a Wednesday.
    const goal = unwrap(
      await goals.create({ title: 'W', scope: 'week', periodStart: '2026-08-05' }),
    );
    expect(goal.periodStart).toBe('2026-08-03');
  });

  it('normalises to the first of the month', async () => {
    const goal = unwrap(
      await goals.create({ title: 'M', scope: 'month', periodStart: '2026-08-22' }),
    );
    expect(goal.periodStart).toBe('2026-08-01');
  });

  it('normalises to 1 January for a year goal', async () => {
    const goal = unwrap(
      await goals.create({ title: 'Y', scope: 'year', periodStart: '2026-08-22' }),
    );
    expect(goal.periodStart).toBe('2026-01-01');
  });
});

describe('GoalComponent — nesting hierarchy (GR-3, GR-4, Q7:C)', () => {
  it('allows a week goal to belong to a month goal', async () => {
    const month = unwrap(
      await goals.create({ title: 'M', scope: 'month', periodStart: '2026-08-01' }),
    );
    const week = unwrap(
      await goals.create({
        title: 'W',
        scope: 'week',
        periodStart: '2026-08-03',
        parentGoalId: month.id,
      }),
    );
    expect(week.parentGoalId).toBe(month.id);
  });

  it('allows a month goal to belong to a year goal', async () => {
    const year = unwrap(await goals.create({ title: 'Y', scope: 'year', periodStart: '2026-01-01' }));
    const month = unwrap(
      await goals.create({
        title: 'M',
        scope: 'month',
        periodStart: '2026-08-01',
        parentGoalId: year.id,
      }),
    );
    expect(month.parentGoalId).toBe(year.id);
  });

  it('rejects a week goal attaching straight to a year goal', async () => {
    const year = unwrap(await goals.create({ title: 'Y', scope: 'year', periodStart: '2026-01-01' }));
    const result = await goals.create({
      title: 'W',
      scope: 'week',
      periodStart: '2026-08-03',
      parentGoalId: year.id,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.kind).toBe('ValidationFailed');
  });

  it('rejects a parent for a year goal', async () => {
    const other = unwrap(
      await goals.create({ title: 'Y2', scope: 'year', periodStart: '2027-01-01' }),
    );
    const year = unwrap(await goals.create({ title: 'Y', scope: 'year', periodStart: '2026-01-01' }));
    const result = await goals.setParent(year.id, other.id);
    expect(result.ok).toBe(false);
  });

  it('rejects a goal becoming its own parent (GR-4)', async () => {
    const goal = unwrap(await goals.create({ title: 'W', scope: 'week', periodStart: '2026-08-03' }));
    const result = await goals.setParent(goal.id, goal.id);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.kind).toBe('ValidationFailed');
  });

  it('allows a goal to have no parent at all (Q7:C)', async () => {
    const goal = unwrap(await goals.create({ title: 'W', scope: 'week', periodStart: '2026-08-03' }));
    expect(goal.parentGoalId).toBeNull();
  });
});

describe('GoalComponent — progress derivation (GR-7, GR-8, Algorithm 3)', () => {
  it('reports noLinkedTasks rather than zero when nothing is linked', async () => {
    const goal = unwrap(await goals.create({ title: 'G', scope: 'week', periodStart: '2026-08-03' }));
    const progress = unwrap(await goals.progressFor(goal.id));

    // The whole point of GR-8: this must NOT be a fraction of zero.
    expect(progress.kind).toBe('noLinkedTasks');
    expect(progress).not.toHaveProperty('fraction');
  });

  it('derives a fraction from linked task completion', async () => {
    const goal = unwrap(await goals.create({ title: 'G', scope: 'week', periodStart: '2026-08-03' }));
    const a = await taskRepo.create({ title: 'a', plannedDate: '2026-08-03', goalId: goal.id }, 0);
    await taskRepo.create({ title: 'b', plannedDate: '2026-08-04', goalId: goal.id }, 0);
    await taskRepo.setCompletedAt(a.id, new Date());

    const progress = unwrap(await goals.progressFor(goal.id));

    expect(progress).toEqual({ kind: 'derived', completed: 1, total: 2, fraction: 0.5 });
  });

  it('counts linked tasks outside the goal period too (GR-7)', async () => {
    const goal = unwrap(await goals.create({ title: 'G', scope: 'week', periodStart: '2026-08-03' }));
    // Dated well outside the goal's own week. GR-7 says it still counts, so
    // progress does not fluctuate as dates pass.
    await taskRepo.create({ title: 'later', plannedDate: '2026-12-01', goalId: goal.id }, 0);

    const progress = unwrap(await goals.progressFor(goal.id));

    expect(progress).toMatchObject({ kind: 'derived', total: 1 });
  });

  it('recalculates when a linked task is deleted', async () => {
    const goal = unwrap(await goals.create({ title: 'G', scope: 'week', periodStart: '2026-08-03' }));
    const a = await taskRepo.create({ title: 'a', plannedDate: '2026-08-03', goalId: goal.id }, 0);
    await taskRepo.create({ title: 'b', plannedDate: '2026-08-04', goalId: goal.id }, 1);
    await taskRepo.delete(a.id);

    const progress = unwrap(await goals.progressFor(goal.id));
    expect(progress).toMatchObject({ total: 1, completed: 0 });
  });
});

describe('GoalComponent — completion is independent of progress (GR-10)', () => {
  it('completes a goal with no linked tasks', async () => {
    const goal = unwrap(await goals.create({ title: 'G', scope: 'week', periodStart: '2026-08-03' }));
    const done = unwrap(await goals.setComplete(goal.id, true));
    expect(done.completedAt).not.toBeNull();
    // And progress still reports noLinkedTasks — the two are unrelated.
    expect(unwrap(await goals.progressFor(goal.id)).kind).toBe('noLinkedTasks');
  });

  it('completes a goal whose linked tasks are still open', async () => {
    const goal = unwrap(await goals.create({ title: 'G', scope: 'week', periodStart: '2026-08-03' }));
    await taskRepo.create({ title: 'open', plannedDate: '2026-08-03', goalId: goal.id }, 0);
    const done = unwrap(await goals.setComplete(goal.id, true));
    expect(done.completedAt).not.toBeNull();
  });
});

describe('GoalComponent — deletion (GR-5 as amended, GR-6, Algorithm 4)', () => {
  it('BLOCKS deletion when child goals exist and names them (GR-5)', async () => {
    const year = unwrap(await goals.create({ title: 'Y', scope: 'year', periodStart: '2026-01-01' }));
    unwrap(
      await goals.create({
        title: 'August',
        scope: 'month',
        periodStart: '2026-08-01',
        parentGoalId: year.id,
      }),
    );

    const result = await goals.delete(year.id, true);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.kind).toBe('DeletionBlocked');
      if (result.error.kind === 'DeletionBlocked') {
        expect(result.error.blockedBy.map((c) => c.title)).toEqual(['August']);
      }
    }
    // Nothing was removed.
    expect(await goals.findById(year.id)).not.toBeNull();
  });

  it('blocks even when confirmed is true — blocking is not a confirmation', async () => {
    const year = unwrap(await goals.create({ title: 'Y', scope: 'year', periodStart: '2026-01-01' }));
    unwrap(
      await goals.create({
        title: 'M',
        scope: 'month',
        periodStart: '2026-08-01',
        parentGoalId: year.id,
      }),
    );
    const result = await goals.delete(year.id, true);
    expect(result.ok).toBe(false);
  });

  it('asks for confirmation when linked tasks exist (GR-6)', async () => {
    const goal = unwrap(await goals.create({ title: 'G', scope: 'week', periodStart: '2026-08-03' }));
    await taskRepo.create({ title: 'a', plannedDate: '2026-08-03', goalId: goal.id }, 0);
    await taskRepo.create({ title: 'b', plannedDate: '2026-08-04', goalId: goal.id }, 0);

    const result = await goals.delete(goal.id, false);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.kind).toBe('NeedsConfirmation');
      if (result.error.kind === 'NeedsConfirmation') {
        expect(result.error.affectedCount).toBe(2);
      }
    }
    expect(await goals.findById(goal.id)).not.toBeNull();
  });

  it('unlinks tasks and keeps them once confirmed (GR-6)', async () => {
    const goal = unwrap(await goals.create({ title: 'G', scope: 'week', periodStart: '2026-08-03' }));
    await taskRepo.create({ title: 'survivor', plannedDate: '2026-08-03', goalId: goal.id }, 0);

    unwrap(await goals.delete(goal.id, true));

    expect(await goals.findById(goal.id)).toBeNull();
    const tasks = await taskRepo.listAll();
    expect(tasks).toHaveLength(1);
    expect(tasks[0]?.goalId).toBeNull();
  });

  it('deletes without confirmation when nothing is affected', async () => {
    const goal = unwrap(await goals.create({ title: 'G', scope: 'week', periodStart: '2026-08-03' }));
    unwrap(await goals.delete(goal.id, false));
    expect(await goals.findById(goal.id)).toBeNull();
  });
});
