import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'node:path';

// import.meta.dirname rather than __dirname — this file is ESM (.mts).
const rootDir = import.meta.dirname;

export default defineConfig({
  plugins: [react()],
  test: {
    // Unit tests are pure and run in node. Component tests opt into jsdom
    // per-file with a `// @vitest-environment jsdom` pragma.
    environment: 'node',
    include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'],
    setupFiles: ['./tests/setup.ts'],
    // Integration tests touch a SQLite file. Running test files sequentially
    // avoids cross-test interference on the same database.
    // (Vitest 4 removed `poolOptions`; `fileParallelism` is the replacement.)
    pool: 'forks',
    fileParallelism: false,
  },
  resolve: {
    alias: {
      '@': path.resolve(rootDir, './src'),
    },
  },
});
