'use client';

/**
 * LoginForm — S15.
 *
 * AR-3: a credential failure shows one message and never indicates which field
 * was wrong. The form does not attempt to be helpful here on purpose.
 */
import { useActionState } from 'react';
import { logInAction } from '@/app/actions/account-actions';
import type { ActionResult } from '@/app/actions/action-result';

export function LoginForm() {
  const [state, formAction, pending] = useActionState<ActionResult<null> | null, FormData>(
    logInAction,
    null,
  );

  return (
    <form
      action={formAction}
      data-testid="login-form"
      className="w-full max-w-sm space-y-4 rounded-lg border border-line bg-surface p-6 shadow-sm"
    >
      <h1 className="text-lg font-semibold">Daily Planner</h1>
      <p className="text-sm text-ink-muted">This planner is private. Please log in.</p>

      <div className="space-y-1">
        <label htmlFor="username" className="block text-sm font-medium">
          Username
        </label>
        <input
          id="username"
          name="username"
          type="text"
          autoComplete="username"
          required
          data-testid="login-form-username-input"
          className="w-full rounded border border-line px-3 py-2"
        />
      </div>

      <div className="space-y-1">
        <label htmlFor="password" className="block text-sm font-medium">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          data-testid="login-form-password-input"
          className="w-full rounded border border-line px-3 py-2"
        />
      </div>

      {state && !state.ok ? (
        <p
          role="alert"
          data-testid="login-form-error"
          className="rounded border border-danger/40 bg-danger/5 px-3 py-2 text-sm text-danger"
        >
          {state.message}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        data-testid="login-form-submit-button"
        className="w-full rounded bg-accent px-3 py-2 text-sm font-medium text-white disabled:opacity-60"
      >
        {pending ? 'Signing in…' : 'Sign in'}
      </button>
    </form>
  );
}
