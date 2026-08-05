/**
 * GoalService — the goal domain's public face.
 *
 * Orchestration only; rules are in GoalComponent. Note that deletion returns a
 * Result whose failure may be `NeedsConfirmation` rather than a true error —
 * that is the GR-6 warn-then-proceed flow, and the caller re-invokes with
 * confirmed: true.
 */
import type { GoalScope } from '@/shared/period/period';
import type { AppError } from '@/shared/result/app-error';
import type { Result } from '@/shared/result/result';
import { taskRepository, type TaskRepository } from '@/features/tasks/task-repository';
import { GoalComponent, type GoalProgress } from './goal-component';
import { goalRepository, type GoalRecord, type GoalRepository } from './goal-repository';

export class GoalService {
  private readonly goals: GoalComponent;

  constructor(
    goalRepo: GoalRepository = goalRepository,
    taskRepo: TaskRepository = taskRepository,
  ) {
    this.goals = new GoalComponent(goalRepo, taskRepo);
  }

  create(input: {
    title: string;
    description?: string | undefined;
    scope: GoalScope;
    periodStart: string;
    parentGoalId?: string | undefined;
  }): Promise<Result<GoalRecord, AppError>> {
    return this.goals.create(input);
  }

  update(
    id: string,
    data: { title?: string | undefined; description?: string | null | undefined },
  ): Promise<Result<GoalRecord, AppError>> {
    return this.goals.update(id, data);
  }

  setComplete(id: string, complete: boolean): Promise<Result<GoalRecord, AppError>> {
    return this.goals.setComplete(id, complete);
  }

  setParent(id: string, parentGoalId: string | null): Promise<Result<GoalRecord, AppError>> {
    return this.goals.setParent(id, parentGoalId);
  }

  /**
   * GR-5 blocks when child goals exist and returns DeletionBlocked.
   * GR-6 returns NeedsConfirmation when linked tasks exist and confirmed is
   * false; the caller then re-invokes with confirmed: true.
   */
  delete(id: string, confirmed = false): Promise<Result<void, AppError>> {
    return this.goals.delete(id, confirmed);
  }

  progressFor(id: string): Promise<Result<GoalProgress, AppError>> {
    return this.goals.progressFor(id);
  }

  listByScopeAndPeriod(scope: GoalScope, periodStart: string): Promise<GoalRecord[]> {
    return this.goals.listByScopeAndPeriod(scope, periodStart);
  }

  listChildren(id: string): Promise<GoalRecord[]> {
    return this.goals.listChildren(id);
  }

  findById(id: string): Promise<GoalRecord | null> {
    return this.goals.findById(id);
  }
}

export const goalService = new GoalService();
