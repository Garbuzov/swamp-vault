#!/usr/bin/env node
// Combine the vitest unit coverage and the Playwright e2e coverage into one
// report:
//   unit data:  coverage/coverage-final.json      (vitest `json` reporter)
//   e2e data:   coverage/e2e/.tmp/coverage-*.json (e2e/coverage.ts, one per worker)
// Output: coverage/combined/coverage-final.json + a text summary on stdout.
//
// The tools do not share an instrumenter: vitest maps V8 coverage through an AST
// (one statement per AST node, 1482 executable lines), v8-to-istanbul maps it per
// source line (4915 lines, comments and blank lines included). So the e2e run is
// used only for the set of lines it covered, projected onto vitest's statement
// map. That keeps one honest denominator and makes unit/e2e/combined comparable.
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import libCoverage from 'istanbul-lib-coverage';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const unitPath = join(root, 'coverage', 'coverage-final.json');
const e2eDir = join(root, 'coverage', 'e2e', '.tmp');
const outDir = join(root, 'coverage', 'combined');

const normalize = (p) => p.replaceAll('\\', '/');

async function readIfExists(path) {
  if (!existsSync(path)) return undefined;
  try {
    return JSON.parse(await readFile(path, 'utf8'));
  } catch (error) {
    console.error(`[coverage] cannot parse ${path}: ${error.message}`);
    return undefined;
  }
}

/** path -> Set<line> of lines whose statement hit count is greater than zero. */
function coveredLinesByFile(data) {
  const out = new Map();
  for (const [path, file] of Object.entries(data)) {
    const key = normalize(path);
    let lines = out.get(key);
    if (!lines) {
      lines = new Set();
      out.set(key, lines);
    }
    for (const index of Object.keys(file.s ?? {})) {
      if ((file.s[index] ?? 0) <= 0) continue;
      const line = file.statementMap?.[index]?.start?.line;
      if (typeof line === 'number') lines.add(line);
    }
  }
  return out;
}

function unionCoveredLines(parts) {
  const out = new Map();
  for (const part of parts) {
    for (const [path, lines] of part) {
      let target = out.get(path);
      if (!target) {
        target = new Set();
        out.set(path, target);
      }
      for (const line of lines) target.add(line);
    }
  }
  return out;
}

/**
 * Rebuild vitest's statement map with e2e lines folded in. includeUnit=false
 * yields the e2e-only view on the same denominator; includeUnit=true yields the
 * combined coverage. Function/branch data is dropped: it is not merged.
 */
function buildReport(unitData, e2eLines, includeUnit) {
  const report = {};
  for (const [path, file] of Object.entries(unitData)) {
    const key = normalize(path);
    const lines = e2eLines.get(key);
    const s = {};
    for (const index of Object.keys(file.s ?? {})) {
      const unitHit = (file.s[index] ?? 0) > 0;
      const line = file.statementMap?.[index]?.start?.line;
      const e2eHit = typeof line === 'number' && (lines?.has(line) ?? false);
      s[index] = (includeUnit && unitHit) || e2eHit ? 1 : 0;
    }
    report[key] = {
      path: key,
      statementMap: file.statementMap,
      fnMap: {},
      branchMap: {},
      s,
      f: {},
      b: {},
    };
  }
  return report;
}

const unitObject = await readIfExists(unitPath);
const e2eParts = [];
if (existsSync(e2eDir)) {
  for (const file of (await readdir(e2eDir)).filter((entry) => entry.endsWith('.json'))) {
    const object = await readIfExists(join(e2eDir, file));
    if (object) e2eParts.push(coveredLinesByFile(object));
  }
}

if (!unitObject) {
  console.error('[coverage] missing coverage/coverage-final.json (run `npm run coverage` first).');
  process.exit(1);
}

const e2eLines = unionCoveredLines(e2eParts);

const reports = [
  ['unit (vitest)', buildReport(unitObject, new Map(), true)],
  ['e2e (playwright)', buildReport(unitObject, e2eLines, false)],
  ['combined', buildReport(unitObject, e2eLines, true)],
];

for (const [label, report] of reports) {
  const lines = libCoverage.createCoverageMap(report).getCoverageSummary().lines;
  const pct = lines.pct === 'Unknown' ? '  n/a' : `${lines.pct.toFixed(2).padStart(6)}%`;
  console.log(
    `${label.padEnd(18)} files=${String(Object.keys(report).length).padStart(3)}  ` +
      `lines=${String(lines.covered).padStart(4)}/${String(lines.total).padEnd(4)} (${pct})`,
  );
}

const combined = reports[2][1];
await mkdir(outDir, { recursive: true });
await writeFile(join(outDir, 'coverage-final.json'), JSON.stringify(combined));
console.log(`[coverage] wrote ${join(outDir, 'coverage-final.json')}`);
