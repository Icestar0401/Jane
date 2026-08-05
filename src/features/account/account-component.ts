/**
 * AccountComponent — the single account and its sessions (AR-1 to AR-6).
 *
 * Note what is absent: there is no register method. FR-7.2 and AR-6 specify a
 * single account with no registration flow, so account creation exists only as a
 * provisioning step (prisma/seed.ts), not as a runtime capability.
 */
import { randomBytes } from 'node:crypto';
import argon2 from 'argon2';
import { SESSION_LIFETIME_DAYS } from '@/shared/config/config';
import {
  authFailed,
  notAuthenticated,
  validationFailed,
  type AppError,
} from '@/shared/result/app-error';
import { err, ok, type Result } from '@/shared/result/result';
import type { AccountRepository, SessionRecord } from './account-repository';

const MS_PER_DAY = 86_400_000;

/**
 * A precomputed Argon2id hash of a value nobody will submit.
 *
 * Used to keep the unknown-username path similar in duration to the wrong-
 * password path, so response timing does not reveal whether a username exists
 * (AR-3). Computed once at module load rather than per request.
 */
let dummyHashPromise: Promise<string> | null = null;
function dummyHash(): Promise<string> {
  dummyHashPromise ??= argon2.hash(randomBytes(32).toString('hex'), { type: argon2.argon2id });
  return dummyHashPromise;
}

export class AccountComponent {
  constructor(private readonly repo: AccountRepository) {}

  /** AR-2: Argon2id, per Q9:A. */
  static hashPassword(password: string): Promise<string> {
    return argon2.hash(password, { type: argon2.argon2id });
  }

  /**
   * AR-3: one undifferentiated failure whether the username or the password was
   * wrong. The returned error type carries no discriminator, so nothing can leak
   * which field failed even by accident.
   */
  async verifyCredentials(
    username: string,
    password: string,
  ): Promise<Result<string, AppError>> {
    const account = await this.repo.findByUsername(username.trim());

    if (!account) {
      // Spend comparable time so timing does not distinguish the two paths.
      await argon2.verify(await dummyHash(), password).catch(() => false);
      return err(authFailed());
    }

    let valid = false;
    try {
      valid = await argon2.verify(account.passwordHash, password);
    } catch {
      // A malformed stored hash is a provisioning problem, not a credential
      // problem. Still an undifferentiated failure to the caller.
      valid = false;
    }

    return valid ? ok(account.id) : err(authFailed());
  }

  async createSession(accountId: string, now: Date = new Date()): Promise<SessionRecord> {
    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(now.getTime() + SESSION_LIFETIME_DAYS * MS_PER_DAY);
    return this.repo.createSession(token, accountId, expiresAt);
  }

  /**
   * Algorithm 7 — AR-1, AR-4.
   *
   * Expiry is a sliding inactivity window, not an absolute age: a session used
   * daily never expires, one untouched for the lifetime does. That is what S15's
   * "expires after a period of inactivity" requires.
   *
   * Expired sessions are deleted on discovery rather than swept periodically.
   * Simpler, and there is no accumulation problem for one user.
   */
  async validateSession(
    token: string,
    now: Date = new Date(),
  ): Promise<Result<string, AppError>> {
    const session = await this.repo.findSessionByToken(token);
    if (!session) return err(notAuthenticated());

    if (session.expiresAt.getTime() <= now.getTime()) {
      await this.repo.deleteSession(session.id);
      return err(notAuthenticated());
    }

    const expiresAt = new Date(now.getTime() + SESSION_LIFETIME_DAYS * MS_PER_DAY);
    await this.repo.touchSession(session.id, now, expiresAt);
    return ok(session.accountId);
  }

  /** AR-5: the token becomes invalid immediately. */
  async endSession(token: string): Promise<void> {
    await this.repo.deleteSessionByToken(token);
  }

  /** Provisioning only (AR-6). Refuses if an account already exists. */
  async provisionAccount(
    username: string,
    password: string,
  ): Promise<Result<string, AppError>> {
    const existing = await this.repo.countAccounts();
    if (existing > 0) {
      return err(
        validationFailed([
          {
            path: 'username',
            message:
              'An account already exists. This application supports exactly one account (FR-7.2).',
          },
        ]),
      );
    }
    const hash = await AccountComponent.hashPassword(password);
    const account = await this.repo.createAccount(username.trim(), hash);
    return ok(account.id);
  }
}
