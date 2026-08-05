/**
 * AccountService — login, logout, session validation.
 */
import type { AppError } from '@/shared/result/app-error';
import type { Result } from '@/shared/result/result';
import { AccountComponent } from './account-component';
import { accountRepository, type AccountRepository } from './account-repository';

export interface LoginOutcome {
  readonly token: string;
  readonly expiresAt: Date;
}

export class AccountService {
  private readonly account: AccountComponent;

  constructor(repo: AccountRepository = accountRepository) {
    this.account = new AccountComponent(repo);
  }

  /**
   * Verify then create a session. Failure is undifferentiated (AR-3): the caller
   * receives AuthFailed whether the username was unknown or the password wrong.
   */
  async logIn(username: string, password: string): Promise<Result<LoginOutcome, AppError>> {
    const verified = await this.account.verifyCredentials(username, password);
    if (!verified.ok) return verified;

    const session = await this.account.createSession(verified.value);
    return { ok: true, value: { token: session.token, expiresAt: session.expiresAt } };
  }

  /** AR-1, AR-4. Refreshes the sliding window as a side effect. */
  validateSession(token: string): Promise<Result<string, AppError>> {
    return this.account.validateSession(token);
  }

  logOut(token: string): Promise<void> {
    return this.account.endSession(token);
  }

  /** Provisioning only (AR-6), used by prisma/seed.ts. */
  provision(username: string, password: string): Promise<Result<string, AppError>> {
    return this.account.provisionAccount(username, password);
  }
}

export const accountService = new AccountService();
