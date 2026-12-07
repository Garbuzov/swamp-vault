# Code style & quality gate

This is the human-readable summary. The automated checks are the source of
truth; when they disagree with this file, update this file.

## Stack

- Node 24, ESM (`"type": "module"`).
- Client: strict TS (bundler resolution), React 19, Vite.
- Server: strict TS (`nodenext`, `noUncheckedIndexedAccess`), Fastify 5, PostgreSQL.

## Formatting

Prettier, config in [`.prettierrc.json`](./.prettierrc.json):

- `semi`, `singleQuote`, `trailingComma: all`, `printWidth: 100`.

Run `npm run format` to fix, `npm run format:check` to verify.

## Linting

Two tiers, intentionally separate:

- **Baseline** ([`eslint.config.mjs`](./eslint.config.mjs)) — blocking in CI
  (`npm run lint`). `typescript-eslint/recommended` + `react-hooks`.
- **Strict** ([`eslint.config.strict.mjs`](./eslint.config.strict.mjs)) —
  blocking (`npm run lint:strict`). Type-aware (`recommendedTypeChecked`) +
  `sonarjs` + `unicorn`; `no-explicit-any` is an error here.
- **Server** ([`server/eslint.config.mjs`](./server/eslint.config.mjs)) —
  type-aware + `sonarjs`, strict from day one.

Some `unicorn` rules are off in the strict config, with the reason next to the
rule: they encode a style the project does not use (`no-null` against `T | null`
state and nullable DB rows, `filename-case` against PascalCase components,
`consistent-boolean-name`, `name-replacements` turning `Props` into
`Properties`, two comment-layout rules) or prefer a rewrite that loses
information (`prefer-await` against `await x.catch(() => fallback)`).
`sonarjs/no-hardcoded-passwords` is off for the i18n dictionary only: it is UI
copy, not credentials.

## Architecture

[`dependency-cruiser`](./.dependency-cruiser.cjs) enforces:

- no circular module dependencies;
- the client (`src/`) never imports the server (`server/`), and vice versa.

`npm run depcruise` reports violations.

## Tests & coverage

- Vitest unit tests (client and server), Playwright e2e in CI.
- Coverage via `@vitest/coverage-v8`; `npm run coverage`.
- Floors are in the Vitest configs and are the measured baseline, not an
  aspiration: client 15% lines / 15% statements / 15% functions / 14% branches,
  crypto (`src/lib/crypto/**`) 95 / 95 / 95 / 90, server 85 / 82 / 88 / 82.
  A drop below fails the run. Raise them when coverage rises; do not lower them
  to unblock a branch.
- The server floors need `TEST_DATABASE_URL`: the database suites skip without
  it, coverage then collapses, and the thresholds fail on purpose.

## Dependencies & security

- `npm audit` (root + server) and `osv-scanner` for known CVEs.
- `gitleaks` for secrets committed to history. Four findings are known benign
  (three UI strings that look like tokens, one deliberate marker in
  `server/src/logging.test.ts`); the step reports but does not block.
- `semgrep` (SAST) runs pinned registry packs — `p/typescript`, `p/react`,
  `p/owasp-top-ten`, `p/secrets` — never `--config auto`, which logs in to the
  Semgrep service. Only `ERROR`-severity findings fail the gate; an unreachable
  rule registry is a warning, not a finding. `.semgrepignore` excludes generated
  output and local harnesses. One rule is excluded by id with a comment in
  `scripts/quality.mjs`.
- `npm outdated` for freshness; treat major bumps (e.g. TypeScript 7) as a
  separate, reviewed decision, not a routine update.
- GitHub Actions are referenced by major tag (`@v7`), not by commit SHA. Pinning
  to SHAs is stronger against a moved tag, but without an automated updater it
  turns every action bump into manual work. Revisit if the workflows start
  handling secrets.
- [`SECURITY.md`](./SECURITY.md) is the crypto/security source of truth. No
  hand-rolled cryptography; only compositions of proven primitives.

## Release gate

`npm run quality` runs the whole local gate and its exit code is the verdict.

- **Hard** — format, typecheck (both), baseline and strict lint (both), tests
  with coverage floors, build, `semgrep` errors.
- **Soft** — `npm audit`, `osv-scanner`, `gitleaks`, `depcruise`, `npm outdated`.
  These report and are worth reading; they do not fail a release on their own.

CI mirrors this in [`.github/workflows/quality.yml`](./.github/workflows/quality.yml):
the client and server jobs block, the security job stays advisory (see the
gitleaks note above). `--client`, `--server`, `--security` and `--skip-security`
narrow the run.

## What is NOT automated

These need a human (or an agent with a checklist), not a linter:

- SOLID and design quality — linters only give heuristics (complexity, size).
- Independent review of the crypto scheme (`SECURITY.md` admits it is
  author-reviewed only).

## Rules of engagement

Fix findings from first principles. Do not silence a rule mechanically to make
the gate green — rework the code or, with a reason, narrow the rule in the
config and note why.
