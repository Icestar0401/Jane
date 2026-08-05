/**
 * Server Action result shape.
 *
 * Actions translate a domain `Result` into something serialisable that a client
 * component can render. Domain `AppError` objects are already plain data, so they
 * cross the boundary unchanged — but the human-readable message is attached here
 * so every call site does not have to call describeError itself.
 */
import { describeError, type AppError } from '@/shared/result/app-error';
import type { Result } from '@/shared/result/result';

export type ActionResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: AppError; readonly message: string };

export function toActionResult<T>(result: Result<T, AppError>): ActionResult<T> {
  if (result.ok) return { ok: true, value: result.value };
  return { ok: false, error: result.error, message: describeError(result.error) };
}

export function actionFailure(error: AppError): ActionResult<never> {
  return { ok: false, error, message: describeError(error) };
}

/**
 * Turns a Zod error into the domain's ValidationFailed shape, so validation
 * failures at the boundary are indistinguishable from domain validation failures
 * to the caller.
 */
export function zodToValidationFailed(issues: readonly { path: readonly (string | number | symbol)[]; message: string }[]): AppError {
  return {
    kind: 'ValidationFailed',
    issues: issues.map((i) => ({ path: i.path.join('.') || '_', message: i.message })),
  };
}
