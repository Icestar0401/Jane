'use server';

/**
 * Task Server Actions — S1, S2, S4.
 *
 * Each action: establish a session (AR-1), validate with the shared schema
 * (XR-2), call exactly one service method, translate the Result. No repository
 * or Prisma access here — service boundary rules 4 and 5.
 */
import { revalidatePath } from 'next/cache';
import { taskService } from '@/features/tasks/task-service';
import {
  createTaskSchema,
  deleteTaskSchema,
  linkTaskToGoalSchema,
  moveTaskSchema,
  reorderTasksSchema,
  setTaskCompleteSchema,
  updateTaskSchema,
} from '@/features/tasks/task-schemas';
import type { TaskRecord } from '@/features/tasks/task-repository';
import {
  actionFailure,
  toActionResult,
  zodToValidationFailed,
  type ActionResult,
} from './action-result';
import { requireAccountId } from './session';

/** Views are server-rendered, so mutations must invalidate the rendered pages. */
function revalidateViews(): void {
  revalidatePath('/today');
  revalidatePath('/week');
  revalidatePath('/month');
  revalidatePath('/year');
}

export async function createTaskAction(input: unknown): Promise<ActionResult<TaskRecord>> {
  const auth = await requireAccountId();
  if (!auth.ok) return actionFailure(auth.error);

  const parsed = createTaskSchema.safeParse(input);
  if (!parsed.success) return actionFailure(zodToValidationFailed(parsed.error.issues));

  const result = await taskService.create(parsed.data);
  if (result.ok) revalidateViews();
  return toActionResult(result);
}

export async function updateTaskAction(input: unknown): Promise<ActionResult<TaskRecord>> {
  const auth = await requireAccountId();
  if (!auth.ok) return actionFailure(auth.error);

  const parsed = updateTaskSchema.safeParse(input);
  if (!parsed.success) return actionFailure(zodToValidationFailed(parsed.error.issues));

  const { id, ...data } = parsed.data;
  const result = await taskService.update(id, data);
  if (result.ok) revalidateViews();
  return toActionResult(result);
}

export async function setTaskCompleteAction(input: unknown): Promise<ActionResult<TaskRecord>> {
  const auth = await requireAccountId();
  if (!auth.ok) return actionFailure(auth.error);

  const parsed = setTaskCompleteSchema.safeParse(input);
  if (!parsed.success) return actionFailure(zodToValidationFailed(parsed.error.issues));

  // TR-4: this sets completedAt only. plannedDate is untouched.
  const result = await taskService.setComplete(parsed.data.id, parsed.data.complete);
  if (result.ok) revalidateViews();
  return toActionResult(result);
}

export async function deleteTaskAction(input: unknown): Promise<ActionResult<void>> {
  const auth = await requireAccountId();
  if (!auth.ok) return actionFailure(auth.error);

  const parsed = deleteTaskSchema.safeParse(input);
  if (!parsed.success) return actionFailure(zodToValidationFailed(parsed.error.issues));

  const result = await taskService.delete(parsed.data.id);
  if (result.ok) revalidateViews();
  return toActionResult(result);
}

export async function reorderTasksAction(input: unknown): Promise<ActionResult<void>> {
  const auth = await requireAccountId();
  if (!auth.ok) return actionFailure(auth.error);

  const parsed = reorderTasksSchema.safeParse(input);
  if (!parsed.success) return actionFailure(zodToValidationFailed(parsed.error.issues));

  // TR-9: the complete ordered set. A mismatch changes nothing.
  const result = await taskService.reorderWithinDay(parsed.data.date, parsed.data.orderedIds);
  if (result.ok) revalidateViews();
  return toActionResult(result);
}

export async function moveTaskAction(input: unknown): Promise<ActionResult<TaskRecord>> {
  const auth = await requireAccountId();
  if (!auth.ok) return actionFailure(auth.error);

  const parsed = moveTaskSchema.safeParse(input);
  if (!parsed.success) return actionFailure(zodToValidationFailed(parsed.error.issues));

  // TR-10: lands at the front of the destination day.
  const result = await taskService.moveToDate(parsed.data.id, parsed.data.destination);
  if (result.ok) revalidateViews();
  return toActionResult(result);
}

export async function linkTaskToGoalAction(input: unknown): Promise<ActionResult<TaskRecord>> {
  const auth = await requireAccountId();
  if (!auth.ok) return actionFailure(auth.error);

  const parsed = linkTaskToGoalSchema.safeParse(input);
  if (!parsed.success) return actionFailure(zodToValidationFailed(parsed.error.issues));

  const result = await taskService.linkToGoal(parsed.data.id, parsed.data.goalId);
  if (result.ok) revalidateViews();
  return toActionResult(result);
}
