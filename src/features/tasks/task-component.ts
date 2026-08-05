/**
 * TaskComponent — owns the task entity and its invariants (TR-1 to TR-12).
 *
 * Business rules live here. Orchestration lives in TaskService.
 */
import { RECENT_CARRYOVER_WINDOW_DAYS } from '@/shared/config/config';
import { addDays } from '@/shared/period/period-component';
import { notFound, validationFailed, type AppError } from '@/shared/result/app-error';
import { err, ok, type Result } from '@/shared/result/result';
import type {
  CreateTaskData,
  TaskRecord,
  TaskRepository,
  UpdateTaskData,
} from './task-repository';

/**
 * TR-6, Q2:D — carried-over tasks split into individually-listed recent ones and
 * a collapsed older group. No task is ever hidden entirely: `olderCount` is
 * always reported even when the group is collapsed.
 */
export interface CarriedOverTasks {
  readonly recent: readonly TaskRecord[];
  readonly older: readonly TaskRecord[];
  readonly olderCount: number;
}

export class TaskComponent {
  constructor(private readonly repo: TaskRepository) {}

  async create(data: CreateTaskData): Promise<Result<TaskRecord, AppError>> {
    // TR-1 is enforced by the schema at the boundary; this guards the domain
    // against a caller that bypassed it.
    if (data.title.trim() === '') {
      return err(validationFailed([{ path: 'title', message: 'A task needs a title.' }]));
    }
    // TR-2: append.
    const position = await this.repo.countForDate(data.plannedDate);
    return ok(await this.repo.create(data, position));
  }

  async update(id: string, data: UpdateTaskData): Promise<Result<TaskRecord, AppError>> {
    const existing = await this.repo.findById(id);
    if (!existing) return err(notFound('Task', id));
    if (data.title !== undefined && data.title.trim() === '') {
      return err(validationFailed([{ path: 'title', message: 'A task needs a title.' }]));
    }
    return ok(await this.repo.update(id, data));
  }

  /**
   * TR-3, TR-4: sets or clears completedAt. plannedDate is never touched, so a
   * task completed late stays attributed to the day it was planned for and the
   * gap between plan and actual remains visible (Q1:C).
   */
  async setComplete(
    id: string,
    complete: boolean,
    now: Date = new Date(),
  ): Promise<Result<TaskRecord, AppError>> {
    const existing = await this.repo.findById(id);
    if (!existing) return err(notFound('Task', id));
    return ok(await this.repo.setCompletedAt(id, complete ? now : null));
  }

  async delete(id: string): Promise<Result<void, AppError>> {
    const existing = await this.repo.findById(id);
    if (!existing) return err(notFound('Task', id));
    await this.repo.delete(id);
    // TR-12: keep positions contiguous.
    await this.repo.closeGapAfterRemoval(existing.plannedDate, existing.position);
    return ok(undefined);
  }

  /**
   * TR-9: requires the complete ordered set for the date. A mismatch changes
   * nothing — a partial reorder leaves the unnamed tasks' positions ambiguous,
   * so it is rejected rather than guessed at.
   */
  async reorderWithinDay(
    date: string,
    orderedIds: readonly string[],
  ): Promise<Result<void, AppError>> {
    const existing = await this.repo.listForDate(date);
    const existingIds = new Set(existing.map((t) => t.id));
    const suppliedIds = new Set(orderedIds);

    const sameSize = existingIds.size === suppliedIds.size;
    const sameMembers = [...existingIds].every((id) => suppliedIds.has(id));

    if (!sameSize || !sameMembers) {
      return err(
        validationFailed([
          {
            path: 'orderedIds',
            message: 'The supplied order does not match the tasks on that day.',
          },
        ]),
      );
    }
    await this.repo.applyOrder(date, orderedIds);
    return ok(undefined);
  }

  /** TR-10, Q10:B: lands at the front of the destination day. */
  async moveToDate(id: string, destination: string): Promise<Result<TaskRecord, AppError>> {
    const existing = await this.repo.findById(id);
    if (!existing) return err(notFound('Task', id));
    return ok(await this.repo.moveToDate(id, destination));
  }

  /** TR-11: at most one goal, any scope. null unlinks. */
  async linkToGoal(id: string, goalId: string | null): Promise<Result<TaskRecord, AppError>> {
    const existing = await this.repo.findById(id);
    if (!existing) return err(notFound('Task', id));
    return ok(await this.repo.setGoal(id, goalId));
  }

  listForDate(date: string): Promise<TaskRecord[]> {
    return this.repo.listForDate(date);
  }

  listForGoal(goalId: string): Promise<TaskRecord[]> {
    return this.repo.listForGoal(goalId);
  }

  /**
   * Algorithm 2 — TR-5, TR-6, TR-7, TR-8.
   *
   * Derived on every read rather than stored: a persisted "carried over" flag
   * would need recomputing at every midnight boundary and would be wrong until
   * it ran.
   *
   * TR-8 falls out of the query predicate rather than needing its own check: a
   * completed past task has a non-null completedAt, so it never matches.
   */
  async carriedOverFor(today: string): Promise<CarriedOverTasks> {
    const candidates = await this.repo.listIncompleteBefore(today);

    // TR-7: nothing outstanding means no section at all, not an empty one.
    if (candidates.length === 0) {
      return { recent: [], older: [], olderCount: 0 };
    }

    const cutoff = addDays(today, -RECENT_CARRYOVER_WINDOW_DAYS);
    const recent = candidates.filter((t) => t.plannedDate >= cutoff);
    const older = candidates.filter((t) => t.plannedDate < cutoff);

    return { recent, older, olderCount: older.length };
  }
}
