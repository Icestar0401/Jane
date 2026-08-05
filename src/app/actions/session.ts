/**
 * Session access for Server Actions and server components.
 *
 * AR-1: every content path must establish a valid session before touching data.
 * The middleware guards navigation, but Server Actions are separate entry points
 * and are not covered by middleware — so each one calls requireAccountId. A
 * middleware-only guard would leave every mutation reachable without a session.
 */
import { cookies } from 'next/headers';
import { SESSION_COOKIE_NAME } from '@/shared/config/config';
import { accountService } from '@/features/account/account-service';
import { notAuthenticated, type AppError } from '@/shared/result/app-error';
import { err, ok, type Result } from '@/shared/result/result';

export async function currentAccountId(): Promise<string | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const validated = await accountService.validateSession(token);
  return validated.ok ? validated.value : null;
}

/** Returns NotAuthenticated rather than throwing, so actions can return it. */
export async function requireAccountId(): Promise<Result<string, AppError>> {
  const accountId = await currentAccountId();
  return accountId ? ok(accountId) : err(notAuthenticated());
}

export async function setSessionCookie(token: string, expiresAt: Date): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    // Secure is correct in production. Left off in development because the local
    // dev server is plain HTTP and the cookie would otherwise never be set.
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: expiresAt,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE_NAME);
}

export async function currentSessionToken(): Promise<string | null> {
  const store = await cookies();
  return store.get(SESSION_COOKIE_NAME)?.value ?? null;
}
