/**
 * GoalComponent — owns the goal entity and its invariants (GR-1 to GR-10).
 *
 * Note what is absent: there is no setProgress method, and no way to write a
 * progress value at all. FR-2.5 and GR-9 require progress be derived, and the
 * absence of the capability is what makes the rule unbreakable rather than
 * merely documented.
 */
import type { GoalScope } from '@/shared/period/period';
import { normalisePeriodStart } from '@/shared/period/period-component';
import {
  deletionBlocked,
  needsConfirmation,
  notFound,
  validationFailed,
  type AppError,
} from '@/shared/result/app-error';
import { err, ok, type Result } from '@/shared/result/result';
import type { TaskRepository } from '@/features/tasks/task-repository';
import type {
  CreateGoalData,
  GoalRecord,
  GoalRepository,
  UpdateGoalData,
} from './goal-repository';

/**
 * GR-8: a discriminated union, not a number.
 *
 * `noLinkedTasks` and a fraction of zero are different statements. Zero asserts
 * that work exists and none is done; noLinkedTasks asserts that no work has been
 * attached. A single numeric return would force conflating them, and a caller
 * would eventually render "0%" for a goal with nothing linked. Making it a union
 * means the confusion cannot be expressed.
 */
export type GoalProgress =
  | { readonly kind: 'derived'; readonly completed: number; readonly total: number; readonly fraction: number }
  | { readonly kind: 'noLinkedTasks' };

/** GR-3: the only legal parent scope for each child scope. */
const LEGAL_PARENT_SCOPE: Record<GoalScope, GoalScope | null> = {
  week: 'month',
  month: 'year',
  year: null,
};

export class GoalComponent {
  constructor(
    private readonly goals: GoalRepository,
    private readonly tasks: TaskRepository,
  ) {}

  async create(data: CreateGoalData): Promise<Result<GoalRecord, AppError>> {
    if (data.title.trim() === '') {
      return err(validationFailed([{ path: 'title', message: 'A goal needs a title.' }]));
    }
    // GR-2: normalise on save so period matching is an equality test.
    const periodStart = normalisePeriodStart(data.scope, data.periodStart);

    if (data.parentGoalId) {
      const check = await this.validateParent(data.scope, data.parentGoalId);
      if (!check.ok) return check;
    }

    return ok(await this.goals.create({ ...data, periodStart }));
  }

  async update(id: string, data: UpdateGoalData): Promise<Result<GoalRecord, AppError>> {
    const existing = await this.goals.findById(id);
    if (!existing) return err(notFound('Goal', id));
    if (data.title !== undefined && data.title.trim() === '') {
      return err(validationFailed([{ path: 'title', message: 'A goal needs a title.' }]));
    }
    return ok(await this.goals.update(id, data));
  }

  /**
   * GR-10: completion is independent of derived progress. A goal with no linked
   * tasks, or with tasks still open, can be completed — a goal achieved by means
   * outside the task list can legitimately be closed.
   */
  async setComplete(
    id: string,
    complete: boolean,
    now: Date = new Date(),
  ): Promise<Result<GoalRecord, AppError>> {
    const existing = await this.goals.findById(id);
    if (!existing) return err(notFound('Goal', id));
    return ok(await this.goals.setCompletedAt(id, complete ? now : null));
  }

  /** GR-3, GR-4. */
  async setParent(id: string, parentGoalId: string | null): Promise<Result<GoalRecord, AppError>> {
    const existing = await this.goals.findById(id);
    if (!existing) return err(notFound('Goal', id));

    if (parentGoalId === null) {
      return ok(await this.goals.setParent(id, null));
    }

    if (parentGoalId === id) {
      // GR-4: a goal cannot be its own ancestor. Reachable via user input, so a
      // Result rather than a throw.
      return err(
        validationFailed([{ path: 'parentGoalId', message: 'A goal cannot be its own parent.' }]),
      );
    }

    const check = await this.validateParent(existing.scope, parentGoalId);
    if (!check.ok) return check;

    return ok(await this.goals.setParent(id, parentGoalId));
  }

  private async validateParent(
    childScope: GoalScope,
    parentGoalId: string,
  ): Promise<Result<void, AppError>> {
    const parent = await this.goals.findById(parentGoalId);
    if (!parent) return err(notFound('Goal', parentGoalId));

    const legal = LEGAL_PARENT_SCOPE[childScope];
    if (legal === null) {
      return err(
        validationFailed([
          {
            path: 'parentGoalId',
            message: 'A yearly goal cannot have a parent.',
          },
        ]),
      );
    }
    if (parent.scope !== legal) {
      return err(
        validationFailed([
          {
            path: 'parentGoalId',
            message: `A ${childScope}ly goal can only belong to a ${legal}ly goal.`,
          },
        ]),
      );
    }
    return ok(undefined);
  }

  /**
   * Algorithm 4 — GR-5 (as amended) and GR-6.
   *
   * Two different treatments, deliberately. Child goals BLOCK; linked tasks warn
   * and proceed. Unlinking a task is trivially reversible by relinking it,
   * whereas dissolving a goal hierarchy loses structure the user deliberately
   * built.
   *
   * GR-5's blocking behaviour comes from Q4:A. Story S3's child-goal criterion
   * was amended to match, by AI decision after follow-up 4a went unanswered.
   */
  async delete(id: string, confirmed: boolean): Promise<Result<void, AppError>> {
    const existing = await this.goals.findById(id);
    if (!existing) return err(notFound('Goal', id));

    const children = await this.goals.listChildren(id);
    if (children.length > 0) {
      return err(
        deletionBlocked(
          'Goal',
          `Cannot delete: ${children.length} child ${
            children.length === 1 ? 'goal' : 'goals'
          } must be reassigned or deleted first.`,
          children.map((c) => ({ id: c.id, title: c.title })),
        ),
      );
    }

    const linked = await this.tasks.listForGoal(id);
    if (linked.length > 0 && !confirmed) {
      return err(
        needsConfirmation(
          'deleteGoal',
          linked.length,
          `${linked.length} ${
            linked.length === 1 ? 'task' : 'tasks'
          } will be unlinked. The tasks themselves are kept.`,
        ),
      );
    }

    // GR-6: tasks survive, only the link goes.
    await this.goals.deleteAndUnlinkTasks(id);
    return ok(undefined);
  }

  /**
   * Algorithm 3 — GR-7, GR-8.
   *
   * All linked tasks count regardless of plannedDate. Filtering to the goal's
   * own period would make progress fluctuate as dates pass, which reads as a
   * bug rather than a feature.
   *
   * Derived on every read, never cached. Caching would introduce invalidation on
   * create, complete, un-complete, delete, link, unlink, and move — seven paths
   * to get wrong, for no benefit at single-user data volume.
   */
  async progressFor(id: string): Promise<Result<GoalProgress, AppError>> {
    const existing = await this.goals.findById(id);
    if (!existing) return err(notFound('Goal', id));

    const linked = await this.tasks.listForGoal(id);
    if (linked.length === 0) {
      return ok({ kind: 'noLinkedTasks' });
    }

    const completed = linked.filter((t) => t.completedAt !== null).length;
    return ok({
      kind: 'derived',
      completed,
      total: linked.length,
      fraction: completed / linked.length,
    });
  }

  listByScopeAndPeriod(scope: GoalScope, periodStart: string): Promise<GoalRecord[]> {
    return this.goals.listByScopeAndPeriod(scope, normalisePeriodStart(scope, periodStart));
  }

  listChildren(id: string): Promise<GoalRecord[]> {
    return this.goals.listChildren(id);
  }

  findById(id: string): Promise<GoalRecord | null> {
    return this.goals.findById(id);
  }
}
