/**
 * Prisma 7 configuration.
 *
 * Prisma 7 removed `url` from the schema's datasource block. Connection details
 * for migration and introspection commands live here; the runtime client uses a
 * driver adapter (see src/shared/db/client.ts).
 *
 * NFR-2.1: the URL comes from configuration, never hardcoded, so the AWS move
 * is an environment change rather than a code change.
 */
import 'dotenv/config';
import { defineConfig } from '@prisma/config';

const url = process.env.DATABASE_URL;

if (!url) {
  throw new Error(
    'DATABASE_URL is not set. Copy .env.example to .env and set it before running Prisma commands.',
  );
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  datasource: { url },
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
});
