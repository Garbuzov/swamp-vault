# Swamp Vault

**Your secrets, under the moss. Only you know where they lie.**

A zero-knowledge, end-to-end encrypted vault for notes and passwords. Everything
is encrypted in the browser before it reaches the server; the server stores only
opaque ciphertext and never sees the master password, the keys or the plaintext.

- **Client** — Vite + React 19 + React Router, in `src/`.
- **Server** — Fastify 5 + PostgreSQL, in `server/`. A "dumb" blob store with
  authentication and no crypto logic.
- **Crypto** — Argon2id + HKDF-SHA256 + AES-256-GCM, composed from `hash-wasm`
  and the native WebCrypto API. See [SECURITY.md](./SECURITY.md) for the full
  threat model and specification.
- **Bilingual with flavors** — a typed translation layer with two independent
  axes: language (`en`/`ru`) and vocabulary flavor (`plain`/`swamp`). The swamp
  flavor swaps plain terms ("Save", "Delete") for swamp ones ("Submerge",
  "Drown"). Both choices live in `localStorage` as the only non-secret UI
  preferences.

## Screenshots

The product UI in English (the app also ships Russian; language and the "swamp"
vocabulary flavor are chosen per device). Landing, the vault record list and the
first of the two password gates:

![Landing page](./docs/screenshots/landing.png)

![Vault record list](./docs/screenshots/vault.png)

![Sign-in screen](./docs/screenshots/sign-in.png)

Development, quality and release checks are described in [CODESTYLE.md](./CODESTYLE.md).

## Documentation map

| Document | Answers |
|---|---|
| [SECURITY.md](./SECURITY.md) | Threat model, crypto spec, audit results, post-quantum stance |
| [DESIGN.md](./DESIGN.md) | Product UI design system, tokens, agent prompt guide |
| [docs/deployment.md](./docs/deployment.md) | Anonymized single-VPS runbook (compose, TLS edge, backups, rollback) |
| [docs/architecture-decisions.md](./docs/architecture-decisions.md) | Decisions and hard-won gotchas, reusable in other projects |
| [docs/server-architecture.html](./docs/server-architecture.html) | How the server is wired: hooks, session, data, file map |
| [docs/scaling.md](./docs/scaling.md) | What breaks first at scale, and the order to fix it |
| [docs/load-test-plan.md](./docs/load-test-plan.md) | What to measure and the expected ceilings |
| [CODESTYLE.md](./CODESTYLE.md) | Formatting, lint tiers, coverage floors, release gate |
| [server/README.md](./server/README.md) | Server config table and API reference |
| [diagrams/index.html](./diagrams/index.html) | SVG schematics: data flow, key hierarchy, CSRF, CORS |

## How it works

1. Sign in with a service password (scrypt-hashed on the server) to get an
   HttpOnly session cookie.
2. A separate **master password** derives the encryption key via Argon2id. It
   never leaves the browser.
3. Each record gets its own random data-encryption key (DEK), wrapped by the
   master key. The payload is AES-256-GCM encrypted and bound to the record id.
4. The server can only store, list and delete opaque blobs — it cannot read them.

### Two passwords, two jobs

| Password | Checked | Primitive | Server sees |
|---|---|---|---|
| **Service password** | Server, at sign-in | scrypt (N=2^17) | Only the hash, never the plaintext |
| **Master password** | Browser, to unlock | Argon2id (64 MiB, t=3) | Never |

The service password is the "door" to the blob store. The master password derives
the key that actually decrypts records and never leaves the browser. Losing it
means losing the data — there is no reset, by design.

## Engineering rigor

The parts that are usually claimed rather than measured:

- **Adversarial audit with recorded evidence.** [SECURITY.md](./SECURITY.md) §9
  lists each probe, its verdict and what was not verified (§9.4), including three
  bugs it found and fixed: a `trustProxy` spoofing hole, a body limit that broke
  restore, and an import that replaced a vault without confirming the backup
  password.
- **Blocking quality gate.** `npm run quality` runs format, typecheck (client and
  server), two lint tiers, tests with measured coverage floors (crypto
  95/95/95/90), build and semgrep; the exit code is the verdict. CI mirrors it.
- **Supply-chain policy.** `npm ci` only, lockfile review, `npm audit` on the
  production tree, dependency-cruiser for layering, and a written rule for adding
  packages ([SECURITY.md](./SECURITY.md) §10).
- **Honest scope.** The threat model names what it does not protect against
  (compromised browser, malicious served JS, weak passwords) instead of omitting it.

## Status

Working, self-hostable personal vault. The core is implemented and covered by
unit, KAT and adversarial tests (see [SECURITY.md](./SECURITY.md) §9): client-side
crypto, the dumb server, auth, rate limiting, export/import.

Not implemented yet — and why this is not a commercial password manager:

- no browser extension or autofill, no mobile apps, no passkeys/WebAuthn, no
  sharing or organizations;
- no independent crypto review — the scheme was inspected only by the author.

Use it for personal notes and passwords. For critical passwords, keep a second,
independently audited manager in parallel ([SECURITY.md](./SECURITY.md) §6).

## Roadmap

- [x] CI on the main branch
- [ ] Browser extension for autofill (long term)

## Quick start

```sh
cp .env.example .env            # set VAULT_PASSWORD; optionally REGISTRATION_ENABLED
docker compose up --build       # starts PostgreSQL + the API server on :4000
```

The client is a static SPA and is not part of the compose stack:

```sh
npm ci
npm run build                   # outputs the static site to dist/
```

Serve `dist/` with any static file server, or with Caddy — see
[Caddyfile](./Caddyfile), which proxies `/api/*` to the server, sets the security
headers and rewrites deep links to `index.html` (the SPA needs a history
fallback).

Open the served site and sign in with the bootstrap account (`VAULT_USER` /
`VAULT_PASSWORD` from `.env`), then set a master password on the unlock screen.
Self-registration is off by default; set `REGISTRATION_ENABLED=true` to allow it.

## Deployment

[docs/deployment.md](./docs/deployment.md) is an anonymized production runbook: a
single-VPS Docker Compose stack (Postgres + server + Caddy), same-origin `/api`,
secret handling, healthchecks, verified backups with a restore test, and rollback.

Host names, domain, provider and account identifiers are kept in a private ops
repository. [`Caddyfile`](./Caddyfile) and [`docker-compose.yml`](./docker-compose.yml)
here are the dev/template versions.

## Development

Client:

```sh
npm run dev         # Vite dev server on :3000 (needs VITE_API_URL in .env)
npm run typecheck
npm run lint
npm test            # unit tests: crypto KATs, API client, i18n contract, generators
```

Server (see [server/README.md](./server/README.md)):

```sh
cd server
cp .env.example .env            # set DATABASE_URL and VAULT_PASSWORD
npm ci
npm run migrate                 # apply schema.sql (idempotent)
npm run dev                     # Node 24 runs TypeScript directly
npm run typecheck
npm test                        # set TEST_DATABASE_URL for the DB-backed suites
```

End-to-end (Playwright) needs the API and a built client served with the production
CSP (`vite preview` sets it):

```sh
npx playwright install chromium
VITE_API_URL=/api npm run build # same-origin API, as in production
npm start                       # preview on :3000, proxies /api to :4000
npm run test:e2e
```

The e2e helpers register throwaway accounts, so set `REGISTRATION_ENABLED=true` in
`server/.env` for this local run (the `e2e/compose.yml` harness already does).

## Security

Read [SECURITY.md](./SECURITY.md) for the threat model, the crypto specification,
the release checklist and the results of the adversarial audit.

Key limitations:

- Losing the master password means losing the data — there is no reset by design.
- Web crypto cannot protect against a compromised browser/device, or a server
  that serves malicious JavaScript (see SECURITY.md §1).
- This is a personal project; it has not been independently crypto-reviewed.

## License

[AGPL-3.0-only](./LICENSE). Both the client (`src/`) and the server (`server/`)
are covered.
