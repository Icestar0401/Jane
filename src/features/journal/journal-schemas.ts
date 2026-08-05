/**
 * Journal validation schemas — XR-2, Q8:A.
 */
import { z } from 'zod';
import { MAX_ENTRY_BODY_CHARS, MAX_TAGS_PER_ENTRY } from '@/shared/config/config';
import { cuid, isoDate, moodRating, tagName } from '@/shared/validation/primitives';

const body = z
  .string()
  .trim()
  .min(1, { message: 'An entry cannot be empty.' })
  .max(MAX_ENTRY_BODY_CHARS, {
    message: `An entry cannot be longer than ${MAX_ENTRY_BODY_CHARS} characters.`,
  });

const tagList = z
  .array(tagName)
  .max(MAX_TAGS_PER_ENTRY, { message: `At most ${MAX_TAGS_PER_ENTRY} tags.` })
  .optional();

export const createEntrySchema = z.object({
  // ER-4, Q6:B — any date is permitted.
  entryDate: isoDate,
  bodyMarkdown: body,
  // MO-2 — null is a real value meaning "no mood", never coerced to 3.
  moodRating: moodRating.nullable().optional(),
  tags: tagList,
});

export const updateEntryBodySchema = z.object({ id: cuid, bodyMarkdown: body });
export const updateEntryDateSchema = z.object({ id: cuid, entryDate: isoDate });
export const setEntryMoodSchema = z.object({ id: cuid, moodRating: moodRating.nullable() });
export const setEntryTagsSchema = z.object({ id: cuid, tags: z.array(tagName).max(MAX_TAGS_PER_ENTRY) });
export const deleteEntrySchema = z.object({ id: cuid });

export const searchSchema = z.object({
  query: z.string().trim().max(200).default(''),
  tag: tagName.nullable().optional(),
});

export const deleteAttachmentSchema = z.object({ id: cuid });

export type CreateEntryInput = z.infer<typeof createEntrySchema>;
export type SearchInput = z.infer<typeof searchSchema>;
