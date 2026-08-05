/**
 * Test database helper.
 *
 * Creates a real temporary SQLite database per test file by applying the
 * committed migrations. Using the real migrations rather than a hand-built
 * schema means these tests would catch a migration that does not match the
 * Prisma schema — which is a genuine failure mode worth covering.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import { PrismaClient } from '@/generated/prisma/client';

export interface TestDb {
  readonly client: PrismaClient;
  readonly url: string;
  destroy(): Promise<void>;
}

export function createTestDb(): TestDb {
  const dir = mkdtempSync(join(tmpdir(), 'planner-test-'));
  const file = join(dir, 'test.db');
  const url = `file:${file}`;

  // Apply committed migrations to the fresh file.
  execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
    env: { ...process.env, DATABASE_URL: url },
    stdio: 'pipe',
  });

  const client = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url }) });

  return {
    client,
    url,
    async destroy() {
      await client.$disconnect();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

/** Date-only helper matching the repositories' storage convention. */
export function utcDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y as number, (m as number) - 1, d as number));
}
