/**
 * Shared Zod primitives — XR-2, Application Design Q8:A.
 *
 * One definition per input shape, used client-side for immediate feedback and
 * server-side for correctness. The server-side check is authoritative.
 *
 * Types are derived from schemas rather than declared twice, which removes a
 * class of drift between validation and the type system.
 */
import { z } from 'zod';

/** Trimmed, non-empty, length-bounded text. */
export const boundedText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .min(1, { message: `${label} cannot be empty.` })
    .max(max, { message: `${label} cannot be longer than ${max} characters.` });

/** Optional text: empty string and undefined both become undefined. */
export const optionalBoundedText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, { message: `${label} cannot be longer than ${max} characters.` })
    .optional()
    .transform((v) => (v === '' ? undefined : v));

/**
 * A date with no time component, as YYYY-MM-DD.
 *
 * XR-3: tasks, entries, and period starts belong to a day, not an instant.
 * Keeping them as date-only strings at the boundary avoids timezone drift at
 * day edges.
 */
export const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, { message: 'Expected a date in YYYY-MM-DD form.' })
  .refine((s) => !Number.isNaN(Date.parse(`${s}T00:00:00`)), {
    message: 'That is not a real date.',
  });

export const goalScope = z.enum(['week', 'month', 'year']);

export const horizon = z.enum(['day', 'week', 'month', 'year']);

/**
 * Mood rating — Q8:B. Five labelled points.
 *
 * Nullable at the entity level so "no mood" stays distinct from the middling
 * value 3 (FR-4.4). This schema validates a supplied rating; absence is handled
 * by the caller making it optional.
 */
export const moodRating = z
  .number()
  .int({ message: 'Mood must be a whole number.' })
  .min(1, { message: 'Mood must be between 1 and 5.' })
  .max(5, { message: 'Mood must be between 1 and 5.' });

/** Tag names are lower-cased so reuse works (FR-4.3). Used in Unit 2. */
export const tagName = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, { message: 'A tag cannot be empty.' })
  .max(30, { message: 'A tag cannot be longer than 30 characters.' });

export const cuid = z.string().min(1, { message: 'An identifier is required.' });

export type IsoDate = z.infer<typeof isoDate>;
export type GoalScope = z.infer<typeof goalScope>;
export type Horizon = z.infer<typeof horizon>;
export type MoodRating = z.infer<typeof moodRating>;
