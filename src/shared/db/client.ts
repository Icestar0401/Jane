/**
 * Prisma client construction and lifecycle.
 *
 * This is the ONLY module that knows which database engine is in use. The AWS
 * move replaces the adapter here and changes the schema provider; nothing above
 * this file changes (NFR-2.2, NFR-2.3).
 *
 * Service boundary rule 5: nothing above the service layer imports Prisma.
 *
 * The exported client is LAZY. Importing a repository module must not open a
 * database connection or require DATABASE_URL to be set — otherwise unit tests
 * that inject their own client, and any module that merely imports a type,
 * would fail at import time. Construction happens on first property access.
 */
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import { PrismaClient } from '@/generated/prisma/client';
import { databaseUrl } from '@/shared/config/config';

function createClient(): PrismaClient {
  const adapter = new PrismaBetterSqlite3({ url: databaseUrl() });
  return new PrismaClient({ adapter });
}

/**
 * Next.js dev mode re-evaluates modules on hot reload, which would otherwise
 * open a new connection on every change. Caching on globalThis is the standard
 * remedy.
 */
const globalForPrisma = globalThis as unknown as { prismaInstance?: PrismaClient };

function instance(): PrismaClient {
  if (!globalForPrisma.prismaInstance) {
    globalForPrisma.prismaInstance = createClient();
  }
  return globalForPrisma.prismaInstance;
}

/**
 * Lazy proxy over the real client. Behaves exactly like a PrismaClient at every
 * call site, but defers construction until something is actually used.
 */
export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, property, receiver) {
    const client = instance() as unknown as Record<string | symbol, unknown>;
    const value = Reflect.get(client, property, receiver);
    return typeof value === 'function' ? value.bind(client) : value;
  },
  has(_target, property) {
    return property in (instance() as unknown as object);
  },
}) as PrismaClient;

export type { PrismaClient };
