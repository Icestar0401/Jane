'use server';

/**
 * Journal and attachment Server Actions — S9, S10, S11, and S8's search.
 */
import { revalidatePath } from 'next/cache';
import { MAX_ATTACHMENT_BYTES } from '@/shared/config/config';
import { attachmentService } from '@/features/attachments/attachment-service';
import { journalService } from '@/features/journal/journal-service';
import type { AttachmentRecord } from '@/features/attachments/attachment-repository';
import type { EntryRecord, EntryWithDetail } from '@/features/journal/journal-repository';
import type { SearchResult } from '@/features/journal/journal-component';
import {
  createEntrySchema,
  deleteAttachmentSchema,
  deleteEntrySchema,
  setEntryMoodSchema,
  setEntryTagsSchema,
  updateEntryBodySchema,
  updateEntryDateSchema,
} from '@/features/journal/journal-schemas';
import { fileTooLarge } from '@/shared/result/app-error';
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
  revalidatePath('/search');
}

export async function createEntryAction(input: unknown): Promise<ActionResult<EntryWithDetail>> {
  const auth = await requireAccountId();
  if (!auth.ok) return actionFailure(auth.error);

  const parsed = createEntrySchema.safeParse(input);
  if (!parsed.success) return actionFailure(zodToValidationFailed(parsed.error.issues));

  const result = await journalService.create(parsed.data);
  if (result.ok) revalidateViews();
  return toActionResult(result);
}

export async function updateEntryBodyAction(input: unknown): Promise<ActionResult<EntryRecord>> {
  const auth = await requireAccountId();
  if (!auth.ok) return actionFailure(auth.error);

  const parsed = updateEntryBodySchema.safeParse(input);
  if (!parsed.success) return actionFailure(zodToValidationFailed(parsed.error.issues));

  // ER-3: writtenAt is untouched by an edit.
  const result = await journalService.updateBody(parsed.data.id, parsed.data.bodyMarkdown);
  if (result.ok) revalidateViews();
  return toActionResult(result);
}

export async function updateEntryDateAction(input: unknown): Promise<ActionResult<EntryRecord>> {
  const auth = await requireAccountId();
  if (!auth.ok) return actionFailure(auth.error);

  const parsed = updateEntryDateSchema.safeParse(input);
  if (!parsed.success) return actionFailure(zodToValidationFailed(parsed.error.issues));

  const result = await journalService.updateDate(parsed.data.id, parsed.data.entryDate);
  if (result.ok) revalidateViews();
  return toActionResult(result);
}

export async function setEntryMoodAction(input: unknown): Promise<ActionResult<EntryRecord>> {
  const auth = await requireAccountId();
  if (!auth.ok) return actionFailure(auth.error);

  const parsed = setEntryMoodSchema.safeParse(input);
  if (!parsed.success) return actionFailure(zodToValidationFailed(parsed.error.issues));

  // MO-2: null clears the mood, which is distinct from setting it to 3.
  const result = await journalService.setMood(parsed.data.id, parsed.data.moodRating);
  if (result.ok) revalidateViews();
  return toActionResult(result);
}

export async function setEntryTagsAction(input: unknown): Promise<ActionResult<EntryWithDetail>> {
  const auth = await requireAccountId();
  if (!auth.ok) return actionFailure(auth.error);

  const parsed = setEntryTagsSchema.safeParse(input);
  if (!parsed.success) return actionFailure(zodToValidationFailed(parsed.error.issues));

  const result = await journalService.setTags(parsed.data.id, parsed.data.tags);
  if (result.ok) revalidateViews();
  return toActionResult(result);
}

export async function deleteEntryAction(input: unknown): Promise<ActionResult<void>> {
  const auth = await requireAccountId();
  if (!auth.ok) return actionFailure(auth.error);

  const parsed = deleteEntrySchema.safeParse(input);
  if (!parsed.success) return actionFailure(zodToValidationFailed(parsed.error.issues));

  // Removes attachment binaries before the entry row (ER-7, AT-9).
  const result = await journalService.delete(parsed.data.id);
  if (result.ok) revalidateViews();
  return toActionResult(result);
}

/**
 * Attachment upload. Takes FormData because a File cannot cross a Server Action
 * boundary as a plain argument.
 */
export async function attachFileAction(formData: FormData): Promise<ActionResult<AttachmentRecord>> {
  const auth = await requireAccountId();
  if (!auth.ok) return actionFailure(auth.error);

  const entryId = formData.get('entryId');
  const file = formData.get('file');

  if (typeof entryId !== 'string' || entryId === '' || !(file instanceof File)) {
    return actionFailure({
      kind: 'ValidationFailed',
      issues: [{ path: 'file', message: 'Choose a file to attach.' }],
    });
  }

  // AT-2: checked here before the bytes are read into memory, and again in the
  // component, which is the authoritative check.
  if (file.size > MAX_ATTACHMENT_BYTES) {
    return actionFailure(fileTooLarge(file.size, MAX_ATTACHMENT_BYTES));
  }

  const content = Buffer.from(await file.arrayBuffer());
  const result = await attachmentService.attach(entryId, {
    filename: file.name,
    // AT-1: recorded, not validated against a whitelist. Accepted risk R-1.
    contentType: file.type || 'application/octet-stream',
    content,
  });

  if (result.ok) revalidateViews();
  return toActionResult(result);
}

export async function deleteAttachmentAction(input: unknown): Promise<ActionResult<void>> {
  const auth = await requireAccountId();
  if (!auth.ok) return actionFailure(auth.error);

  const parsed = deleteAttachmentSchema.safeParse(input);
  if (!parsed.success) return actionFailure(zodToValidationFailed(parsed.error.issues));

  // AT-8, Q9:C: binary first, then metadata.
  const result = await attachmentService.delete(parsed.data.id);
  if (result.ok) revalidateViews();
  return toActionResult(result);
}

/** Read action for tag autocomplete (TG-5). */
export async function listTagsAction(): Promise<ActionResult<{ name: string; usageCount: number }[]>> {
  const auth = await requireAccountId();
  if (!auth.ok) return actionFailure(auth.error);
  return { ok: true, value: await journalService.listAllTags() };
}

/** Search — completes S8. */
export async function searchEntriesAction(
  query: string,
  tag: string | null,
): Promise<ActionResult<SearchResult[]>> {
  const auth = await requireAccountId();
  if (!auth.ok) return actionFailure(auth.error);
  return { ok: true, value: await journalService.search(query, tag) };
}
