/**
 * Task validation schemas — XR-2, Q8:A.
 * Shared between client (immediate feedback) and server (authoritative).
 */
import { z } from 'zod';
import { boundedText, cuid, isoDate, optionalBoundedText } from '@/shared/validation/primitives';

export const createTaskSchema = z.object({
  // TR-1: non-empty after trimming, max 200.
  title: boundedText(200, 'Task title'),
  notes: optionalBoundedText(5000, 'Notes'),
  plannedDate: isoDate,
  goalId: cuid.optional(),
});

export const updateTaskSchema = z.object({
  id: cuid,
  title: boundedText(200, 'Task title').optional(),
  notes: optionalBoundedText(5000, 'Notes'),
});

export const setTaskCompleteSchema = z.object({
  id: cuid,
  complete: z.boolean(),
});

export const moveTaskSchema = z.object({
  id: cuid,
  destination: isoDate,
});

export const reorderTasksSchema = z.object({
  date: isoDate,
  // TR-9: the complete ordered set, so a partial reorder cannot be submitted.
  orderedIds: z.array(cuid).min(1, { message: 'An order must include at least one task.' }),
});

export const linkTaskToGoalSchema = z.object({
  id: cuid,
  goalId: cuid.nullable(),
});

export const deleteTaskSchema = z.object({ id: cuid });

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type MoveTaskInput = z.infer<typeof moveTaskSchema>;
export type ReorderTasksInput = z.infer<typeof reorderTasksSchema>;
