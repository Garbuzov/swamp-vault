import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('src', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      // `json` lands coverage/coverage-final.json, the input scripts/merge-coverage.mjs
      // folds together with the Playwright e2e coverage.
      reporter: ['text', 'html', 'json-summary', 'json'],
      include: ['src/**'],
      exclude: ['src/**/*.test.ts', 'src/**/*.d.ts'],
      // Floors are the measured baseline (2026-12), not an aspiration: they
      // exist to catch a regression, and should be raised as coverage grows.
      // Baseline then: lines 15.88, statements 15.5, functions 15.99,
      // branches 15.18 across 1467 instrumented lines.
      thresholds: {
        lines: 15,
        statements: 15,
        functions: 15,
        branches: 14,
        // The crypto layer is where a silent regression costs secrets, so it
        // gets a real floor instead of the project-wide one. Baseline: 99.25
        // lines, 97.97 statements, 100 functions, 93.55 branches.
        'src/lib/crypto/**': { lines: 95, statements: 95, functions: 95, branches: 90 },
      },
    },
  },
});
