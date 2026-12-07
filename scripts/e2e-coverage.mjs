#!/usr/bin/env node
// Run the Playwright suite with e2e coverage enabled. npm scripts cannot set an
// environment variable on Windows cmd, and the project avoids `cross-env`, so
// the flag is injected here and Playwright is spawned with the current Node.
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const cli = require.resolve('@playwright/test/cli');

const result = spawnSync(process.execPath, [cli, 'test', ...process.argv.slice(2)], {
  stdio: 'inherit',
  env: { ...process.env, E2E_COVERAGE: '1' },
});

process.exit(result.status ?? 1);
