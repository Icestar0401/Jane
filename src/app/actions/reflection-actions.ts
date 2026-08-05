'use server';

/**
 * Reflection and data-ownership Server Actions — S12, S13, S14, S16.
 */
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { reflectionService } from '@/features/reflection/reflection-service';
import { dataPortabilityService } from '@/features/portability/data-portability-service';
import type { ReflectionRecord } from '@/features/reflection/reflection-repository';
import type { ExportBundle, EraseSummary } from '@/features/portability/data-portability-service';
import { cuid, horizon, isoDate } from '@/shared/validation/primitives';
import {
  actionFailure,
  toActionResult,
  zodToValidationFailed,
  type ActionResult,
} from './action-result';
import { requireAccountId } from './session';

const generateSchema = z.object({
  horizon,
  anchorDate: isoDate,
  /** Set only when the user has explicitly accepted losing their own edits (S13). */
  confirmOverwriteEdits: z.boolean().default(false),
});

const editSchema = z.object({
  id: cuid,
  summary: z.string().trim().min(1).max(20_000),
  patterns: z.string().trim().min(1).max(20_000),
  suggestedAdjustments: z.string().trim().min(1).max(20_000),
});

const deleteSchema = z.object({ id: cuid });

function revalidateViews(): void {
  revalidatePath('/today');
  revalidatePath('/week');
  revalidatePath('/month');
  revalidatePath('/year');
}

/**
 * S12 generation, with S14's failure behaviour intact.
 *
 * Every failure returns before the single write, so an unreachable model, a timeout,
 * a malformed response, or an empty period all leave any existing reflection exactly
 * as it was.
 */
export async function generateReflectionAction(
  input: unknown,
): Promise<ActionResult<ReflectionRecord>> {
  const auth = await requireAccountId();
  if (!auth.ok) return actionFailure(auth.error);

  const parsed = generateSchema.safeParse(input);
  if (!parsed.success) return actionFailure(zodToValidationFailed(parsed.error.issues));

  const result = await reflectionService.generate(
    parsed.data.horizon,
    parsed.data.anchorDate,
    parsed.data.confirmOverwriteEdits,
  );
  if (result.ok) revalidateViews();
  return toActionResult(result);
}

/** S13: recorded as a user edit, which is what the regeneration guard reads. */
export async function editReflectionAction(input: unknown): Promise<ActionResult<ReflectionRecord>> {
  const auth = await requireAccountId();
  if (!auth.ok) return actionFailure(auth.error);

  const parsed = editSchema.safeParse(input);
  if (!parsed.success) return actionFailure(zodToValidationFailed(parsed.error.issues));

  const { id, ...body } = parsed.data;
  const result = await reflectionService.applyUserEdit(id, body);
  if (result.ok) revalidateViews();
  return toActionResult(result);
}

export async function deleteReflectionAction(input: unknown): Promise<ActionResult<void>> {
  const auth = await requireAccountId();
  if (!auth.ok) return actionFailure(auth.error);

  const parsed = deleteSchema.safeParse(input);
  if (!parsed.success) return actionFailure(zodToValidationFailed(parsed.error.issues));

  const result = await reflectionService.delete(parsed.data.id);
  if (result.ok) revalidateViews();
  return toActionResult(result);
}

/** S16 export — FR-8.1. */
export async function exportAllDataAction(): Promise<ActionResult<ExportBundle>> {
  const auth = await requireAccountId();
  if (!auth.ok) return actionFailure(auth.error);
  return toActionResult(await dataPortabilityService.exportAll());
}

/**
 * S16 erasure — FR-8.2, FR-8.3.
 *
 * Takes the acknowledgement string rather than a boolean so that an accidental call
 * with a default argument cannot destroy everything.
 */
export async function eraseAllDataAction(
  acknowledgement: string,
): Promise<ActionResult<EraseSummary>> {
  const auth = await requireAccountId();
  if (!auth.ok) return actionFailure(auth.error);

  const result = await dataPortabilityService.eraseAll({
    acknowledgement: acknowledgement as 'I understand this permanently deletes everything',
  });
  if (result.ok) revalidateViews();
  return toActionResult(result);
}
