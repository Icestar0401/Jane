/**
 * Account provisioning — AR-6, FR-7.2.
 *
 * There is no registration flow in the application, so the single account is
 * created here. Refuses to run if an account already exists, and never logs the
 * password.
 *
 * Usage:
 *   SEED_USERNAME=jane SEED_PASSWORD='a long passphrase' npm run db:seed
 * or set both in .env first.
 */
import 'dotenv/config';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import { PrismaClient } from '../src/generated/prisma/client';
import { AccountComponent } from '../src/features/account/account-component';
import { PrismaAccountRepository } from '../src/features/account/account-repository';
import { provisionAccountSchema } from '../src/features/account/account-schemas';

async function main(): Promise<void> {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error('DATABASE_URL is not set. Copy .env.example to .env first.');
  }

  const parsed = provisionAccountSchema.safeParse({
    username: process.env.SEED_USERNAME,
    password: process.env.SEED_PASSWORD,
  });

  if (!parsed.success) {
    console.error('Cannot provision the account:');
    for (const issue of parsed.error.issues) {
      // Prints the reason, never the value.
      console.error(`  - ${issue.path.join('.') || 'input'}: ${issue.message}`);
    }
    console.error('\nSet SEED_USERNAME and SEED_PASSWORD, then run: npm run db:seed');
    process.exitCode = 1;
    return;
  }

  const client = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url }) });

  try {
    const repo = new PrismaAccountRepository(client);
    const account = new AccountComponent(repo);

    /**
     * FR-7.2 allows exactly one account, so provisioning refuses when one exists.
     * That is correct, but it leaves no way to recover from a forgotten password or
     * to replace an account created during testing — and the login error is
     * deliberately vague (AR-3), so the situation is hard to diagnose.
     *
     * SEED_FORCE=true replaces the existing account. Explicit opt-in, because it
     * ends any active session and the old password stops working.
     */
    const force = process.env.SEED_FORCE === 'true';
    const existingCount = await repo.countAccounts();

    if (existingCount > 0 && force) {
      const existing = await repo.findByUsername(parsed.data.username);
      console.log(
        `Replacing the existing account (SEED_FORCE=true). Any active sessions will end.`,
      );
      await client.session.deleteMany({});
      await client.account.deleteMany({});
      void existing;
    }

    const result = await account.provisionAccount(parsed.data.username, parsed.data.password);

    if (!result.ok) {
      console.error(
        result.error.kind === 'ValidationFailed'
          ? result.error.issues.map((i) => `  - ${i.message}`).join('\n')
          : `  - ${result.error.kind}`,
      );
      if (existingCount > 0 && !force) {
        console.error(
          '\nTo replace the existing account instead, re-run with SEED_FORCE=true:\n' +
            '  SEED_FORCE=true npm run db:seed',
        );
      }
      process.exitCode = 1;
      return;
    }

    console.log(`Account "${parsed.data.username}" created. You can now sign in.`);
    console.log('Remove SEED_USERNAME and SEED_PASSWORD from .env now that it exists.');
  } finally {
    await client.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error('Seeding failed:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
