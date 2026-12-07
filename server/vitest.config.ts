import { defineConfig } from 'vitest/config';

// Both database suites apply schema.sql in beforeAll. Running them in parallel
// can race on CREATE TABLE IF NOT EXISTS, so files are serialised to keep CI
// deterministic. Everything else still runs as usual.
export default defineConfig({
  test: {
    fileParallelism: false,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'json-summary'],
      include: ['src/**'],
      exclude: ['src/**/*.test.ts', 'src/**/*.d.ts'],
      // Measured baseline with a real Postgres (2026-12): statements 83.41,
      // branches 83.47, functions 90, lines 85.98. The database suites skip
      // without TEST_DATABASE_URL, so a run without a database reports far
      // lower numbers and fails here by design.
      thresholds: {
        lines: 85,
        statements: 82,
        functions: 88,
        branches: 82,
      },
    },
  },
});
