/**
 * Goal validation schemas — XR-2, Q8:A.
 */
import { z } from 'zod';
import {
  boundedText,
  cuid,
  goalScope,
  isoDate,
  optionalBoundedText,
} from '@/shared/validation/primitives';

export const createGoalSchema = z.object({
  title: boundedText(200, 'Goal title'),
  description: optionalBoundedText(2000, 'Description'),
  scope: goalScope,
  // Normalised to the scope on save (GR-2), so any date within the period works.
  periodStart: isoDate,
  parentGoalId: cuid.optional(),
});

export const updateGoalSchema = z.object({
  id: cuid,
  title: boundedText(200, 'Goal title').optional(),
  description: optionalBoundedText(2000, 'Description'),
});

export const setGoalCompleteSchema = z.object({
  id: cuid,
  complete: z.boolean(),
});

export const setGoalParentSchema = z.object({
  id: cuid,
  parentGoalId: cuid.nullable(),
});

export const deleteGoalSchema = z.object({
  id: cuid,
  // GR-6: confirmation is required only when linked tasks would be unlinked.
  confirmed: z.boolean().default(false),
});

export type CreateGoalInput = z.infer<typeof createGoalSchema>;
export type UpdateGoalInput = z.infer<typeof updateGoalSchema>;
export type DeleteGoalInput = z.infer<typeof deleteGoalSchema>;
