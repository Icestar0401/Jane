/**
 * Result type — XR-1, Application Design Q7:C.
 *
 * Expected, recoverable failures are returned as values so they appear in every
 * signature and cannot be forgotten. Bugs and invariant violations throw.
 *
 * This matters most for S14: a failed reflection generation must leave existing
 * data intact and save nothing partial, which is far harder to get wrong when
 * failure is an explicit return value than when it might be thrown from
 * anywhere in a twelve-step sequence.
 */

export type Result<T, E = AppErrorLike> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: E };

/** Minimal shape a Result error must satisfy. */
export interface AppErrorLike {
  readonly kind: string;
}

export function ok<T>(value: T): Result<T, never> {
  return { ok: true, value };
}

export function err<E>(error: E): Result<never, E> {
  return { ok: false, error };
}

export function isOk<T, E>(r: Result<T, E>): r is { ok: true; value: T } {
  return r.ok;
}

export function isErr<T, E>(r: Result<T, E>): r is { ok: false; error: E } {
  return !r.ok;
}

/** Maps the success value, leaving a failure untouched. */
export function mapResult<T, U, E>(r: Result<T, E>, f: (value: T) => U): Result<U, E> {
  return r.ok ? ok(f(r.value)) : r;
}

/**
 * Unwraps a Result, throwing if it is a failure.
 *
 * Only for call sites that have already established success, and for tests.
 * Never for handling an expected failure — that defeats the point of the type.
 */
export function unwrap<T, E extends AppErrorLike>(r: Result<T, E>): T {
  if (!r.ok) {
    throw new Error(`unwrap called on a failed Result: ${r.error.kind}`);
  }
  return r.value;
}
