/**
 * TaskService — the task domain's public face.
 *
 * Service boundary rules: a route or Server Action calls exactly one service
 * method; a service never calls another service; nothing above this layer
 * touches a repository or Prisma directly.
 *
 * Orchestration only. Rules are in TaskComponent.
 */
import { todayIso } from '@/shared/period/period-component';
import type { AppError } from '@/shared/result/app-error';
import type { Result } from '@/shared/result/result';
import { TaskComponent, type CarriedOverTasks } from './task-component';
import { taskRepository, type TaskRecord, type TaskRepository } from './task-repository';

export class TaskService {
  private readonly tasks: TaskComponent;

  constructor(repo: TaskRepository = taskRepository) {
    this.tasks = new TaskComponent(repo);
  }

  create(input: {
    title: string;
    notes?: string | undefined;
    plannedDate: string;
    goalId?: string | undefined;
  }): Promise<Result<TaskRecord, AppError>> {
    return this.tasks.create(input);
  }

  update(
    id: string,
    data: { title?: string | undefined; notes?: string | null | undefined },
  ): Promise<Result<TaskRecord, AppError>> {
    return this.tasks.update(id, data);
  }

  /**
   * Completion needs no cross-domain coordination: goal progress is derived on
   * read and never cached, so there is nothing to invalidate.
   */
  setComplete(id: string, complete: boolean): Promise<Result<TaskRecord, AppError>> {
    return this.tasks.setComplete(id, complete);
  }

  delete(id: string): Promise<Result<void, AppError>> {
    return this.tasks.delete(id);
  }

  reorderWithinDay(date: string, orderedIds: readonly string[]): Promise<Result<void, AppError>> {
    return this.tasks.reorderWithinDay(date, orderedIds);
  }

  moveToDate(id: string, destination: string): Promise<Result<TaskRecord, AppError>> {
    return this.tasks.moveToDate(id, destination);
  }

  linkToGoal(id: string, goalId: string | null): Promise<Result<TaskRecord, AppError>> {
    return this.tasks.linkToGoal(id, goalId);
  }

  listForDate(date: string): Promise<TaskRecord[]> {
    return this.tasks.listForDate(date);
  }

  /** Uses today's date from the clock at the entry point, not inside the domain. */
  carriedOver(today: string = todayIso()): Promise<CarriedOverTasks> {
    return this.tasks.carriedOverFor(today);
  }
}

export const taskService = new TaskService();
