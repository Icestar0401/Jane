/**
 * The complete AppError union.
 *
 * Unit 3's error kinds (EmptyPeriod, AiUnavailable, AiTimeout,
 * MalformedAiResponse, EditWouldBeLost) are defined here in Unit 1
 * deliberately, so that no Unit 1 file needs editing when Unit 3 arrives.
 * See unit-of-work.md, "Shared Foundations Built in Unit 1".
 *
 * EditWouldBeLost and EmptyPeriod exist as first-class kinds specifically so
 * S13 and S14 are enforced by the type system rather than by discipline.
 */

export interface ValidationIssue {
  readonly path: string;
  readonly message: string;
}

export type AppError =
  // --- Unit 1 ---
  | { readonly kind: 'ValidationFailed'; readonly issues: readonly ValidationIssue[] }
  | { readonly kind: 'NotFound'; readonly entity: string; readonly id: string }
  | { readonly kind: 'NotAuthenticated' }
  | { readonly kind: 'AuthFailed' }
  | {
      readonly kind: 'DeletionBlocked';
      readonly entity: string;
      readonly reason: string;
      readonly blockedBy: readonly { readonly id: string; readonly title: string }[];
    }
  | {
      readonly kind: 'NeedsConfirmation';
      readonly action: string;
      readonly affectedCount: number;
      readonly message: string;
    }
  // --- Unit 2 ---
  | { readonly kind: 'FileTooLarge'; readonly sizeBytes: number; readonly limitBytes: number }
  // --- Unit 3 (defined now, unused until then) ---
  | { readonly kind: 'EmptyPeriod'; readonly periodLabel: string }
  | { readonly kind: 'AiUnavailable'; readonly detail: string }
  | { readonly kind: 'AiTimeout'; readonly elapsedMs: number }
  | { readonly kind: 'MalformedAiResponse'; readonly detail: string }
  | { readonly kind: 'EditWouldBeLost'; readonly reflectionId: string };

export type AppErrorKind = AppError['kind'];

// --- Constructors ---------------------------------------------------------

export const validationFailed = (issues: readonly ValidationIssue[]): AppError => ({
  kind: 'ValidationFailed',
  issues,
});

export const notFound = (entity: string, id: string): AppError => ({
  kind: 'NotFound',
  entity,
  id,
});

export const notAuthenticated = (): AppError => ({ kind: 'NotAuthenticated' });

/**
 * AR-3: one undifferentiated failure regardless of whether the username or the
 * password was wrong. The type carries no discriminator, so nothing can leak
 * which field failed even by accident.
 */
export const authFailed = (): AppError => ({ kind: 'AuthFailed' });

export const deletionBlocked = (
  entity: string,
  reason: string,
  blockedBy: readonly { id: string; title: string }[],
): AppError => ({ kind: 'DeletionBlocked', entity, reason, blockedBy });

export const needsConfirmation = (
  action: string,
  affectedCount: number,
  message: string,
): AppError => ({ kind: 'NeedsConfirmation', action, affectedCount, message });

export const fileTooLarge = (sizeBytes: number, limitBytes: number): AppError => ({
  kind: 'FileTooLarge',
  sizeBytes,
  limitBytes,
});

/**
 * Human-readable message for display. Kept beside the union so a new kind
 * cannot be added without the exhaustiveness check here failing to compile.
 */
export function describeError(error: AppError): string {
  switch (error.kind) {
    case 'ValidationFailed':
      return error.issues.map((i) => i.message).join('; ') || 'That input is not valid.';
    case 'NotFound':
      return `That ${error.entity.toLowerCase()} no longer exists.`;
    case 'NotAuthenticated':
      return 'Please log in to continue.';
    case 'AuthFailed':
      // AR-3: deliberately vague.
      return 'Those credentials are not correct.';
    case 'DeletionBlocked':
      return error.reason;
    case 'NeedsConfirmation':
      return error.message;
    case 'FileTooLarge':
      return `That file is ${formatBytes(error.sizeBytes)}. The limit is ${formatBytes(
        error.limitBytes,
      )}.`;
    case 'EmptyPeriod':
      return `There is nothing recorded for ${error.periodLabel}, so there is nothing to reflect on.`;
    case 'AiUnavailable':
      return 'Reflection could not be generated right now. Nothing was changed.';
    case 'AiTimeout':
      return 'Reflection generation took too long and was stopped. Nothing was changed.';
    case 'MalformedAiResponse':
      return 'The generated reflection could not be read, so it was discarded.';
    case 'EditWouldBeLost':
      return 'You have edited this reflection. Regenerating will discard your edits.';
    default: {
      const exhaustive: never = error;
      return exhaustive;
    }
  }
}

function formatBytes(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  return mb >= 1 ? `${mb.toFixed(1)}MB` : `${Math.ceil(bytes / 1024)}KB`;
}
