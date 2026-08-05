/**
 * ErrorBanner.
 *
 * Note the DeletionBlocked case: GR-5 blocking is an ERROR, not a confirmation.
 * It names the blocking children so the user knows what to deal with, and offers
 * no way to proceed anyway. ConfirmDialog is deliberately not involved.
 */
import type { AppError } from '@/shared/result/app-error';

export function ErrorBanner({ error, message }: { readonly error: AppError; readonly message: string }) {
  return (
    <div
      role="alert"
      data-testid="error-banner"
      className="rounded border border-danger/40 bg-danger/5 px-3 py-2 text-sm text-danger"
    >
      <p data-testid="error-banner-message">{message}</p>

      {error.kind === 'DeletionBlocked' && error.blockedBy.length > 0 ? (
        <ul className="mt-1 list-disc pl-5" data-testid="error-banner-blocked-by">
          {error.blockedBy.map((child) => (
            <li key={child.id}>{child.title}</li>
          ))}
        </ul>
      ) : null}

      {error.kind === 'ValidationFailed' && error.issues.length > 1 ? (
        <ul className="mt-1 list-disc pl-5">
          {error.issues.map((issue) => (
            <li key={`${issue.path}-${issue.message}`}>{issue.message}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
