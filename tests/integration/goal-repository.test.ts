import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { PrismaGoalRepository, type GoalRepository } from '@/features/goals/goal-repository';
import { PrismaTaskRepository, type TaskRepository } from '@/features/tasks/task-repository';
import { createTestDb, type TestDb } from '../helpers/test-db';

const db: TestDb = createTestDb();
const goals: GoalRepository = new PrismaGoalRepository(db.client);
const tasks: TaskRepository = new PrismaTaskRepository(db.client);

afterAll(async () => {
  await db.destroy();
});

beforeEach(async () => {
  await db.client.task.deleteMany({});
  await db.client.goal.updateMany({ data: { parentGoalId: null } });
  await db.client.goal.deleteMany({});
});

describe('GoalRepository — deleting a goal unlinks tasks, never deletes them (GR-6)', () => {
  it('sets goalId to null and keeps the tasks', async () => {
    const goal = await goals.create({
      title: 'Ship the planner',
      scope: 'month',
      periodStart: '2026-08-01',
    });
    await tasks.create({ title: 'write schema', plannedDate: '2026-08-05', goalId: goal.id }, 0);
    await tasks.create({ title: 'write tests', plannedDate: '2026-08-06', goalId: goal.id }, 0);

    await goals.deleteAndUnlinkTasks(goal.id);

    expect(await goals.findById(goal.id)).toBeNull();
    const surviving = await tasks.listAll();
    expect(surviving).toHaveLength(2);
    expect(surviving.every((t) => t.goalId === null)).toBe(true);
  });
});

describe('GoalRepository — the hierarchy is protected at the database level (GR-5)', () => {
  it('refuses to delete a goal that still has children', async () => {
    const parent = await goals.create({
      title: 'Year of shipping',
      scope: 'year',
      periodStart: '2026-01-01',
    });
    const child = await goals.create({
      title: 'August',
      scope: 'month',
      periodStart: '2026-08-01',
      parentGoalId: parent.id,
    });

    // The domain rule blocks this with a good message (GR-5). The schema's
    // Restrict action is the backstop, and this asserts the backstop works.
    await expect(goals.deleteAndUnlinkTasks(parent.id)).rejects.toThrow();

    expect(await goals.findById(parent.id)).not.toBeNull();
    expect(await goals.findById(child.id)).not.toBeNull();
  });

  it('allows deletion once the children are detached', async () => {
    const parent = await goals.create({
      title: 'Year',
      scope: 'year',
      periodStart: '2026-01-01',
    });
    const child = await goals.create({
      title: 'Month',
      scope: 'month',
      periodStart: '2026-08-01',
      parentGoalId: parent.id,
    });

    await goals.setParent(child.id, null);
    await goals.deleteAndUnlinkTasks(parent.id);

    expect(await goals.findById(parent.id)).toBeNull();
    expect(await goals.findById(child.id)).not.toBeNull();
  });

  it('lists children for the deletion block to report', async () => {
    const parent = await goals.create({ title: 'Y', scope: 'year', periodStart: '2026-01-01' });
    await goals.create({
      title: 'August',
      scope: 'month',
      periodStart: '2026-08-01',
      parentGoalId: parent.id,
    });
    await goals.create({
      title: 'September',
      scope: 'month',
      periodStart: '2026-09-01',
      parentGoalId: parent.id,
    });

    const children = await goals.listChildren(parent.id);
    expect(children.map((c) => c.title).sort()).toEqual(['August', 'September']);
  });
});

describe('GoalRepository — there is no way to persist progress (GR-9, FR-2.5)', () => {
  it('exposes no progress field on the record', async () => {
    const goal = await goals.create({ title: 'G', scope: 'week', periodStart: '2026-08-03' });
    expect(Object.keys(goal)).not.toContain('progress');
    expect(Object.keys(goal)).not.toContain('fraction');
  });
});

describe('GoalRepository — completion is independent of progress (GR-10)', () => {
  it('completes a goal with no linked tasks at all', async () => {
    const goal = await goals.create({ title: 'G', scope: 'week', periodStart: '2026-08-03' });
    const completed = await goals.setCompletedAt(goal.id, new Date('2026-08-09T12:00:00Z'));
    expect(completed.completedAt).not.toBeNull();
  });

  it('reopens a completed goal', async () => {
    const goal = await goals.create({ title: 'G', scope: 'week', periodStart: '2026-08-03' });
    await goals.setCompletedAt(goal.id, new Date());
    const reopened = await goals.setCompletedAt(goal.id, null);
    expect(reopened.completedAt).toBeNull();
  });
});

describe('GoalRepository — period queries (GR-2)', () => {
  it('finds goals by scope and normalised period start', async () => {
    await goals.create({ title: 'W1', scope: 'week', periodStart: '2026-08-03' });
    await goals.create({ title: 'W2', scope: 'week', periodStart: '2026-08-10' });
    await goals.create({ title: 'M', scope: 'month', periodStart: '2026-08-01' });

    const week = await goals.listByScopeAndPeriod('week', '2026-08-03');
    expect(week.map((g) => g.title)).toEqual(['W1']);
  });

  it('finds goals of a scope within a date range', async () => {
    await goals.create({ title: 'W1', scope: 'week', periodStart: '2026-08-03' });
    await goals.create({ title: 'W2', scope: 'week', periodStart: '2026-08-10' });
    await goals.create({ title: 'W-outside', scope: 'week', periodStart: '2026-09-07' });

    const inAugust = await goals.listByScopeBetween('week', '2026-08-01', '2026-08-31');
    expect(inAugust.map((g) => g.title)).toEqual(['W1', 'W2']);
  });

  it('round-trips periodStart as a calendar date', async () => {
    const goal = await goals.create({ title: 'NY', scope: 'year', periodStart: '2026-01-01' });
    const read = await goals.findById(goal.id);
    expect(read?.periodStart).toBe('2026-01-01');
  });
});
