#!/usr/bin/env node
// Release gate runner. Hard steps decide the exit code; soft steps only report.
// Hard: format, typecheck, both linters, tests with coverage floors, build, and
// semgrep ERROR findings. Soft: dependency freshness, `npm audit` (a fresh CVE
// advisory should not block an unrelated release), gitleaks, osv-scanner,
// dependency-cruiser. Scope flags for CI:
//   node scripts/quality.mjs            # everything, local (incl. Docker security)
//   node scripts/quality.mjs --client   # client only
//   node scripts/quality.mjs --server   # server only
//   node scripts/quality.mjs --security # Docker scans only, no node_modules needed
//   node scripts/quality.mjs --skip-security
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const server = join(root, 'server');
const argv = process.argv.slice(2);

function parseScope(args) {
  if (args.includes('--security')) return 'security';
  if (args.includes('--server')) return 'server';
  if (args.includes('--client')) return 'client';
  return 'all';
}

const scope = parseScope(argv);
const skipSecurity = argv.includes('--skip-security');
const hasDocker = spawnSync('docker', ['--version'], { encoding: 'utf8' }).status === 0;
const mountPath = root.replaceAll('\\', '/');

const npmSteps = [
  { name: 'format:check', hard: true, scope: 'client', cwd: root, args: ['run', 'format:check'] },
  {
    name: 'typecheck (client)',
    hard: true,
    scope: 'client',
    cwd: root,
    args: ['run', 'typecheck'],
  },
  {
    name: 'typecheck (server)',
    hard: true,
    scope: 'server',
    cwd: server,
    args: ['run', 'typecheck'],
  },
  {
    name: 'lint (client, baseline)',
    hard: true,
    scope: 'client',
    cwd: root,
    args: ['run', 'lint'],
  },
  {
    name: 'lint:strict (client)',
    hard: true,
    scope: 'client',
    cwd: root,
    args: ['run', 'lint:strict'],
  },
  { name: 'lint (server)', hard: true, scope: 'server', cwd: server, args: ['run', 'lint'] },
  {
    name: 'test+coverage (client)',
    hard: true,
    scope: 'client',
    cwd: root,
    args: ['run', 'coverage'],
  },
  {
    name: 'test+coverage (server)',
    hard: true,
    scope: 'server',
    cwd: server,
    args: ['run', 'coverage'],
    skipIf: () => !process.env.TEST_DATABASE_URL,
    skipReason: 'no Postgres (set TEST_DATABASE_URL)',
  },
  {
    name: 'build (client)',
    hard: true,
    scope: 'client',
    cwd: root,
    args: ['run', 'build'],
    // The bundle bakes VITE_API_URL in at build time; give it an origin that is
    // not the localhost fallback, so a broken substitution fails here. Build
    // only — see run().
    env: { VITE_API_URL: 'https://vault.example.com' },
  },
  { name: 'depcruise', hard: false, scope: 'client', cwd: root, args: ['run', 'depcruise'] },
  { name: 'audit (root)', hard: false, scope: 'client', cwd: root, args: ['audit'] },
  { name: 'audit (server)', hard: false, scope: 'server', cwd: server, args: ['audit'] },
  { name: 'outdated (root)', hard: false, scope: 'client', cwd: root, args: ['outdated'] },
  { name: 'outdated (server)', hard: false, scope: 'server', cwd: server, args: ['outdated'] },
];

// --- semgrep -----------------------------------------------------------------
// Pinned registry packs, never `--config auto`: the CLI help warns that `auto`
// logs in to Semgrep and ships metrics. `--metrics=off` and
// `--disable-version-check` keep the scan local apart from fetching the rules.
//
// One rule is excluded on purpose:
//   javascript.express.security.injection.raw-html-format
// fires on <img alt={`${t(...)} ${t(...)}`} /> in src/pages/TechPage.tsx. That
// is JSX, so React escapes the attribute; the project never uses
// dangerouslySetInnerHTML. Re-check if raw HTML is ever introduced.
const semgrepArgs = [
  '--json',
  '--quiet',
  '--metrics=off',
  '--disable-version-check',
  '--config p/typescript',
  '--config p/react',
  '--config p/owasp-top-ten',
  '--config p/secrets',
  '--exclude-rule javascript.express.security.injection.raw-html-format.raw-html-format',
].join(' ');

function judgeSemgrep(res) {
  const raw = res.stdout ?? '';
  const start = raw.indexOf('{');
  if (res.status !== 0 || start === -1) {
    console.log('  no report: rules unreachable or Docker failed (infrastructure, not a finding)');
    return { ok: false, infra: true };
  }
  let report;
  try {
    report = JSON.parse(raw.slice(start));
  } catch {
    console.log('  no report: output is not valid JSON');
    return { ok: false, infra: true };
  }

  const findings = report.results ?? [];
  const grouped = new Map();
  for (const finding of findings) {
    const key = `${finding.extra?.severity ?? 'UNKNOWN'} ${finding.check_id ?? 'unknown'}`;
    grouped.set(key, (grouped.get(key) ?? 0) + 1);
  }
  console.log(`  findings: ${findings.length}`);
  for (const [key, count] of [...grouped].sort((a, b) => b[1] - a[1])) {
    console.log(`    ${String(count).padStart(3)} ${key}`);
  }

  const errors = findings.filter((finding) => finding.extra?.severity === 'ERROR');
  for (const finding of errors) {
    console.log(`    ERROR ${finding.path}:${finding.start?.line} ${finding.check_id}`);
  }
  return { ok: errors.length === 0, infra: false };
}

const securitySteps = [
  {
    name: 'gitleaks (secrets)',
    cmd: `docker run --rm -v "${mountPath}:/src" zricethezav/gitleaks:latest detect --source /src --no-banner --redact`,
  },
  {
    name: 'osv-scanner (dependency CVEs)',
    cmd: `docker run --rm -v "${mountPath}:/src" -w /src ghcr.io/google/osv-scanner:latest -r /src`,
  },
  {
    name: 'semgrep (SAST)',
    cmd: `docker run --rm -v "${mountPath}:/src" -w /src semgrep/semgrep:latest semgrep scan ${semgrepArgs} .`,
    hard: true,
    evaluate: judgeSemgrep,
  },
];

// A step's `env` is merged over the inherited environment. Keep it narrow:
// Vitest builds import.meta.env from process.env, so a job-wide VITE_* value
// makes any test of the unset-env fallback fail for a reason that has nothing
// to do with the code under test.
function run(cwd, args, env) {
  const cmd = `npm ${args.map((a) => `"${a}"`).join(' ')}`;
  return spawnSync(cmd, {
    cwd,
    encoding: 'utf8',
    shell: true,
    env: env ? { ...process.env, ...env } : process.env,
  });
}

function tail(text, n = 30) {
  if (!text) return '';
  return text.trimEnd().split('\n').slice(-n).join('\n');
}

const results = [];
let hardFailed = 0;
let ran = 0;

for (const step of npmSteps) {
  if (scope !== 'all' && step.scope !== scope) continue;
  ran++;
  if (step.skipIf?.()) {
    console.log(`\n[skip] ${step.name} — ${step.skipReason}`);
    results.push({ name: step.name, status: 'skip' });
    continue;
  }
  const res = run(step.cwd, step.args, step.env);
  const ok = res.status === 0;
  const status = ok ? 'pass' : step.hard ? 'fail' : 'warn';
  console.log(`\n[${status}] ${step.name}`);
  if (!ok) {
    const out = tail(`${res.stdout ?? ''}\n${res.stderr ?? ''}`);
    if (out) console.log(out);
    if (step.hard) hardFailed++;
  }
  results.push({ name: step.name, status });
}

const wantSecurity = (scope === 'all' || scope === 'security') && !skipSecurity;

if (wantSecurity && hasDocker) {
  for (const step of securitySteps) {
    ran++;
    console.log(`\n[run] ${step.name} (pulls image on first run)`);
    const res = spawnSync(step.cmd, { cwd: root, encoding: 'utf8', shell: true });
    const verdict = step.evaluate ? step.evaluate(res) : { ok: res.status === 0, infra: false };
    const status = verdict.ok ? 'pass' : verdict.infra || !step.hard ? 'warn' : 'fail';
    console.log(`[${status}] ${step.name}`);
    if (!verdict.ok && !step.evaluate) {
      const out = tail(`${res.stdout ?? ''}\n${res.stderr ?? ''}`);
      if (out) console.log(out);
    }
    if (status === 'fail') hardFailed++;
    results.push({ name: step.name, status });
  }
} else if (wantSecurity) {
  if (scope === 'security') {
    console.error('Security scans requested but Docker is not available.');
    process.exit(2);
  }
  console.log(
    '\n[skip] security scans — Docker not available (run in CI or install Docker Desktop)',
  );
}

if (ran === 0) {
  console.error('No steps matched the requested scope.');
  process.exit(2);
}

console.log('\n=== Summary ===');
for (const r of results) console.log(`  ${r.status.padEnd(5)} ${r.name}`);
console.log(`\nhard failures: ${hardFailed}`);
process.exit(hardFailed > 0 ? 1 : 0);
