/**
 * AccountRepository — covers Account and Session (Q2:A).
 *
 * There is deliberately no `createAccount` on the public path used by the app.
 * FR-7.2 and AR-6 specify a single account with no registration flow, so
 * account creation exists only for provisioning (prisma/seed.ts).
 */
import type { PrismaClient } from '@/generated/prisma/client';
import { prisma as defaultClient } from '@/shared/db/client';

export interface AccountRecord {
  readonly id: string;
  readonly username: string;
  readonly passwordHash: string;
}

export interface SessionRecord {
  readonly id: string;
  readonly token: string;
  readonly accountId: string;
  readonly expiresAt: Date;
  readonly lastActiveAt: Date;
}

export interface AccountRepository {
  findByUsername(username: string): Promise<AccountRecord | null>;
  findById(id: string): Promise<AccountRecord | null>;
  countAccounts(): Promise<number>;
  /** Provisioning only (AR-6). */
  createAccount(username: string, passwordHash: string): Promise<AccountRecord>;
  setPasswordHash(id: string, passwordHash: string): Promise<void>;

  createSession(token: string, accountId: string, expiresAt: Date): Promise<SessionRecord>;
  findSessionByToken(token: string): Promise<SessionRecord | null>;
  /** AR-4: sliding window refresh. */
  touchSession(id: string, lastActiveAt: Date, expiresAt: Date): Promise<void>;
  deleteSession(id: string): Promise<void>;
  deleteSessionByToken(token: string): Promise<void>;
  deleteAllSessionsFor(accountId: string): Promise<void>;

  /** Export contributor support. Excludes secrets — see account-contributors. */
  listAllAccounts(): Promise<AccountRecord[]>;
  deleteAllSessions(): Promise<void>;
}

export class PrismaAccountRepository implements AccountRepository {
  constructor(private readonly db: PrismaClient = defaultClient) {}

  async findByUsername(username: string): Promise<AccountRecord | null> {
    const row = await this.db.account.findUnique({ where: { username } });
    return row ? { id: row.id, username: row.username, passwordHash: row.passwordHash } : null;
  }

  async findById(id: string): Promise<AccountRecord | null> {
    const row = await this.db.account.findUnique({ where: { id } });
    return row ? { id: row.id, username: row.username, passwordHash: row.passwordHash } : null;
  }

  async countAccounts(): Promise<number> {
    return this.db.account.count();
  }

  async createAccount(username: string, passwordHash: string): Promise<AccountRecord> {
    const row = await this.db.account.create({ data: { username, passwordHash } });
    return { id: row.id, username: row.username, passwordHash: row.passwordHash };
  }

  async setPasswordHash(id: string, passwordHash: string): Promise<void> {
    await this.db.account.update({ where: { id }, data: { passwordHash } });
  }

  async createSession(token: string, accountId: string, expiresAt: Date): Promise<SessionRecord> {
    const row = await this.db.session.create({ data: { token, accountId, expiresAt } });
    return {
      id: row.id,
      token: row.token,
      accountId: row.accountId,
      expiresAt: row.expiresAt,
      lastActiveAt: row.lastActiveAt,
    };
  }

  async findSessionByToken(token: string): Promise<SessionRecord | null> {
    const row = await this.db.session.findUnique({ where: { token } });
    return row
      ? {
          id: row.id,
          token: row.token,
          accountId: row.accountId,
          expiresAt: row.expiresAt,
          lastActiveAt: row.lastActiveAt,
        }
      : null;
  }

  async touchSession(id: string, lastActiveAt: Date, expiresAt: Date): Promise<void> {
    await this.db.session.update({ where: { id }, data: { lastActiveAt, expiresAt } });
  }

  async deleteSession(id: string): Promise<void> {
    await this.db.session.delete({ where: { id } });
  }

  async deleteSessionByToken(token: string): Promise<void> {
    await this.db.session.deleteMany({ where: { token } });
  }

  async deleteAllSessionsFor(accountId: string): Promise<void> {
    await this.db.session.deleteMany({ where: { accountId } });
  }

  async listAllAccounts(): Promise<AccountRecord[]> {
    const rows = await this.db.account.findMany();
    return rows.map((r) => ({ id: r.id, username: r.username, passwordHash: r.passwordHash }));
  }

  async deleteAllSessions(): Promise<void> {
    await this.db.session.deleteMany({});
  }
}

export const accountRepository: AccountRepository = new PrismaAccountRepository();
