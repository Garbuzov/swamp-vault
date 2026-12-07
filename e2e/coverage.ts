// Optional per-test V8 coverage for the e2e suite.
//
// Playwright runs against the built (minified) dist/ bundle, so raw v8 coverage
// reports 0% for src/. The e2e build emits inline sourcemaps (see e2e/build.mjs);
// this fixture takes V8 precise coverage through CDP, remaps it back to
// src/*.tsx with v8-to-istanbul, and writes one JSON file per worker.
// scripts/merge-coverage.mjs then folds those into the unit coverage.
//
// Opt-in only: `E2E_COVERAGE=1 npm run coverage:e2e`. A plain `npm run test:e2e`
// does not touch the profiler and pays no overhead.
import { test as base, expect } from '@playwright/test';
import v8ToIstanbul from 'v8-to-istanbul';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ENABLED = process.env.E2E_COVERAGE === '1';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TMP_DIR = join(ROOT, 'coverage', 'e2e', '.tmp');

const normalize = (p: string) => p.replaceAll('\\', '/');
const SRC_PREFIX = `${normalize(join(ROOT, 'src'))}/`;

interface FileCoverageData {
  path: string;
  statementMap: Record<string, unknown>;
  fnMap: Record<string, unknown>;
  branchMap: Record<string, unknown>;
  s: Record<string, number>;
  f: Record<string, number>;
  b: Record<string, number[]>;
}

const accumulated = new Map<string, FileCoverageData>();

/** Fold one remapped file coverage into the worker accumulator (hit counts sum). */
function addCoverage(data: Record<string, FileCoverageData>): void {
  for (const [path, fileCoverage] of Object.entries(data)) {
    const key = normalize(path);
    if (!key.startsWith(SRC_PREFIX)) continue; // our source only, never vendor chunks
    const existing = accumulated.get(key);
    if (!existing) {
      accumulated.set(key, { ...fileCoverage, path: key });
      continue;
    }
    for (const k of Object.keys(fileCoverage.s))
      existing.s[k] = (existing.s[k] ?? 0) + fileCoverage.s[k];
    for (const k of Object.keys(fileCoverage.f))
      existing.f[k] = (existing.f[k] ?? 0) + fileCoverage.f[k];
    for (const k of Object.keys(fileCoverage.b)) {
      const prior = existing.b[k] ?? [];
      existing.b[k] = fileCoverage.b[k].map((v, i) => (prior[i] ?? 0) + v);
    }
  }
}

/** Both Caddy (e2e stack) and `vite preview` serve dist/ at /, so strip the origin. */
function scriptUrlToFile(url: string): string | undefined {
  if (!url || !url.endsWith('.js')) return undefined;
  let pathname: string;
  try {
    pathname = new URL(url).pathname;
  } catch {
    return undefined;
  }
  return join(ROOT, 'dist', pathname.replace(/^\//, ''));
}

async function flush(workerIndex: number): Promise<void> {
  if (accumulated.size === 0) return;
  await mkdir(TMP_DIR, { recursive: true });
  await writeFile(
    join(TMP_DIR, `coverage-${workerIndex}.json`),
    JSON.stringify(Object.fromEntries(accumulated)),
  );
}

interface CoverageFixtures {
  _e2eCoverage: void;
}

export const test = base.extend<CoverageFixtures>({
  _e2eCoverage: [
    async ({ page }, use, testInfo) => {
      if (!ENABLED) {
        await use();
        return;
      }

      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Profiler.enable');
      await cdp.send('Profiler.startPreciseCoverage', {
        callCount: true,
        detailed: true,
        allowTriggeredUpdates: false,
      });

      await use();

      try {
        const { result } = await cdp.send('Profiler.takePreciseCoverage');
        for (const script of result) {
          const file = scriptUrlToFile(script.url);
          if (!file) continue;
          try {
            // The executed script is byte-identical to dist/ (compression is
            // transparent), so the inline sourcemap is read from disk rather
            // than through the Debugger domain, which needs Debugger.enable.
            const source = await readFile(file, 'utf8');
            const converter = v8ToIstanbul(file, 0, { source });
            await converter.load();
            converter.applyCoverage(script.functions);
            addCoverage(converter.toIstanbul() as Record<string, FileCoverageData>);
          } catch {
            // A single unmappable chunk must not abort the whole coverage run.
          }
        }
        await flush(testInfo.workerIndex);
      } finally {
        await cdp.send('Profiler.stopPreciseCoverage').catch(() => {});
        await cdp.detach().catch(() => {});
      }
    },
    { auto: true },
  ],
});

export { expect };
