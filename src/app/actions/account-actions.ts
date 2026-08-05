'use server';

/**
 * Account Server Actions — S15.
 */
import { redirect } from 'next/navigation';
import { accountService } from '@/features/account/account-service';
import { loginSchema } from '@/features/account/account-schemas';
import {
  actionFailure,
  zodToValidationFailed,
  type ActionResult,
} from './action-result';
import { clearSessionCookie, currentSessionToken, setSessionCookie } from './session';

export async function logInAction(
  _previous: ActionResult<null> | null,
  formData: FormData,
): Promise<ActionResult<null>> {
  const parsed = loginSchema.safeParse({
    username: formData.get('username'),
    password: formData.get('password'),
  });

  if (!parsed.success) {
    return actionFailure(zodToValidationFailed(parsed.error.issues));
  }

  const result = await accountService.logIn(parsed.data.username, parsed.data.password);

  if (!result.ok) {
    // AR-3: one undifferentiated message. Nothing here reveals whether the
    // username exists.
    return actionFailure(result.error);
  }

  await setSessionCookie(result.value.token, result.value.expiresAt);
  redirect('/today');
}

export async function logOutAction(): Promise<void> {
  const token = await currentSessionToken();
  if (token) {
    await accountService.logOut(token);
  }
  await clearSessionCookie();
  redirect('/login');
}
