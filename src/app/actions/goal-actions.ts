'use server';

/**
 * Goal Server Actions — S3, S4.
 */
import { revalidatePath } from 'next/cache';
import { goalService } from '@/features/goals/goal-service';
import {
  createGoalSchema,
  deleteGoalSchema,
  setGoalCompleteSchema,
  setGoalParentSchema,
  updateGoalSchema,
} from '@/features/goals/goal-schemas';
import type { GoalRecord } from '@/features/goals/goal-repository';
import {
  actionFailure,
  toActionResult,
  zodToValidationFailed,
  type ActionResult,
} from './action-result';
import { requireAccountId } from './session';

function revalidateViews(): void {
  revalidatePath('/today');
  revalidatePath('/week');
  revalidatePath('/month');
  revalidatePath('/year');
}

export async function createGoalAction(input: unknown): Promise<ActionResult<GoalRecord>> {
  const auth = await requireAccountId();
  if (!auth.ok) return actionFailure(auth.error);

  const parsed = createGoalSchema.safeParse(input);
  if (!parsed.success) return actionFailure(zodToValidationFailed(parsed.error.issues));

  const result = await goalService.create(parsed.data);
  if (result.ok) revalidateViews();
  return toActionResult(result);
}

export async function updateGoalAction(input: unknown): Promise<ActionResult<GoalRecord>> {
  const auth = await requireAccountId();
  if (!auth.ok) return actionFailure(auth.error);

  const parsed = updateGoalSchema.safeParse(input);
  if (!parsed.success) return actionFailure(zodToValidationFailed(parsed.error.issues));

  const { id, ...data } = parsed.data;
  const result = await goalService.update(id, data);
  if (result.ok) revalidateViews();
  return toActionResult(result);
}

export async function setGoalCompleteAction(input: unknown): Promise<ActionResult<GoalRecord>> {
  const auth = await requireAccountId();
  if (!auth.ok) return actionFailure(auth.error);

  const parsed = setGoalCompleteSchema.safeParse(input);
  if (!parsed.success) return actionFailure(zodToValidationFailed(parsed.error.issues));

  // GR-10: completion is independent of derived progress.
  const result = await goalService.setComplete(parsed.data.id, parsed.data.complete);
  if (result.ok) revalidateViews();
  return toActionResult(result);
}

export async function setGoalParentAction(input: unknown): Promise<ActionResult<GoalRecord>> {
  const auth = await requireAccountId();
  if (!auth.ok) return actionFailure(auth.error);

  const parsed = setGoalParentSchema.safeParse(input);
  if (!parsed.success) return actionFailure(zodToValidationFailed(parsed.error.issues));

  // GR-3 enforces the legal scope pairing server-side regardless of what the UI
  // offered.
  const result = await goalService.setParent(parsed.data.id, parsed.data.parentGoalId);
  if (result.ok) revalidateViews();
  return toActionResult(result);
}

/**
 * Deletion has two distinct failure modes and they are NOT the same thing:
 *
 * - `DeletionBlocked` (GR-5) — child goals exist. Not confirmable. The UI shows
 *   an error naming the blocking children; there is no "confirm anyway".
 * - `NeedsConfirmation` (GR-6) — linked tasks exist. The UI confirms, then
 *   re-invokes with confirmed: true, and the tasks are unlinked rather than
 *   deleted.
 */
export async function deleteGoalAction(input: unknown): Promise<ActionResult<void>> {
  const auth = await requireAccountId();
  if (!auth.ok) return actionFailure(auth.error);

  const parsed = deleteGoalSchema.safeParse(input);
  if (!parsed.success) return actionFailure(zodToValidationFailed(parsed.error.issues));

  const result = await goalService.delete(parsed.data.id, parsed.data.confirmed);
  if (result.ok) revalidateViews();
  return toActionResult(result);
}

/** Read used by the goal editor to offer only legal parents (GR-3). */
export async function listGoalProgressAction(
  goalId: string,
): Promise<ActionResult<{ kind: string; completed?: number; total?: number; fraction?: number }>> {
  const auth = await requireAccountId();
  if (!auth.ok) return actionFailure(auth.error);
  return toActionResult(await goalService.progressFor(goalId));
}
