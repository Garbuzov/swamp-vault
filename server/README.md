# Swamp Vault server

Opaque blob storage for the encrypted vault. The server never sees the master
password, keys or plaintext: it stores whatever the client sends and returns it
byte-for-byte. See [../SECURITY.md](../SECURITY.md) for the threat model.

## Security notes

- Service passwords are hashed with scrypt (N=2^17, r=8, p=1); the parameters are
  encoded in the stored hash so they can be raised later without breaking rows.
- The login rate limiter is in-memory and per process: it resets on restart and is
  not shared across instances. Fine for a single server; use a shared store if you
  scale out behind a load balancer.

## Run locally

Postgres and the server come up together:

```sh
docker compose up --build
```

For iterating on the server code, run only Postgres in Docker and the server on
the host (Node 24 executes the TypeScript directly — no build step):

```sh
docker compose up -d postgres
cp server/.env.example server/.env      # then set VAULT_PASSWORD
cd server && npm install && npm run dev
```

## Configuration

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `DATABASE_URL` | yes | — | Postgres connection string |
| `VAULT_USER` | no | `admin` | Bootstrap account, created only while `users` is empty |
| `VAULT_PASSWORD` | yes | — | Bootstrap account password; hashed with scrypt at boot |
| `REGISTRATION_ENABLED` | no | `false` | Allow open `POST /api/auth/register` (off by default) |
| `ALLOWED_USERS` | no | — (empty) | Comma-separated usernames allowed to self-register; empty = no allowlist |
| `MAX_USERS` | no | `0` | Cap on total accounts; `0` = no cap |
| `MAX_RECORDS` | no | `0` | Cap on records per user; `0` = no cap. Bounds one account to `MAX_RECORDS × MAX_BODY_BYTES` on disk |
| `MIN_PASSWORD_LENGTH` | no | `10` | Minimum service password length |
| `SESSION_SECRET` | no | auto-generated | Overrides the DB-persisted session signing key; changing it invalidates every session |
| `SESSION_TTL_HOURS` | no | `12` | Session cookie lifetime |
| `COOKIE_SECURE` | no | `NODE_ENV === 'production'` | Send the cookie over HTTPS only |
| `LOGIN_ATTEMPTS` | no | `10` | Failed logins per IP per window |
| `LOGIN_WINDOW_MS` | no | `900000` | Throttling window in ms |
| `CORS_ORIGIN` | no | `http://localhost:3000` | Allowed client origin |
| `TRUST_PROXY` | no | `false` | Trust `X-Forwarded-For`; enable only behind your own proxy |
| `PORT` | no | `4000` | Listen port |
| `HOST` | no | `0.0.0.0` | Listen address |
| `MAX_BODY_BYTES` | no | `262144` | Max request body size |
| `LOG_LEVEL` | no | `info` | pino log level (`silent` disables request logs) |

`VAULT_USER`/`VAULT_PASSWORD` are the "door" to the blob store. They are **not** the
master password: that one never reaches the server.

## API

Sign in first: the server sets an HttpOnly `vault_session` cookie which the browser then
sends automatically. Every `/api/vault/*` route is scoped to the session user, so one
account can never read or delete another account's records.
Every response carries `Cache-Control: no-store`.

State-changing requests (`POST`/`PUT`/`DELETE`) must also echo the non-HttpOnly
`vault_csrf` cookie in the `x-csrf-token` header (double-submit CSRF protection).
Login, register and logout are exempt because they establish or clear the session.

| Method | Path | Purpose |
|---|---|---|
| GET | `/healthz` | Liveness (no auth) |
| POST | `/api/auth/register` | Create an account and start a session |
| POST | `/api/auth/login` | `{ username, password }` → session cookie |
| POST | `/api/auth/logout` | Clear the cookie |
| GET | `/api/auth/session` | `{ authenticated, username }` |
| POST | `/api/auth/password` | Change the service password (invalidates other sessions) |
| GET | `/api/vault` | `{ records: [...] }`, newest first |
| GET | `/api/vault/:id` | One record, 404 if absent |
| PUT | `/api/vault/:id` | Upsert a record |
| DELETE | `/api/vault/:id` | Remove a record (idempotent) |
| GET | `/api/vault/_meta` | KDF params + verifier |
| PUT | `/api/vault/_meta` | Set KDF params + verifier |
| POST | `/api/vault/rewrap` | Rotate every wrapped key + the meta in one transaction |
| GET | `/api/check-password?prefix=XXXXX` | HIBP k-anonymity range lookup for a 5-hex SHA-1 prefix (24 h cache) |

A record is `{ id, v, wrappedKey: { nonce, ct }, payload: { nonce, ct }, createdAt, updatedAt }`.
The server treats `wrappedKey`/`payload` as opaque strings.

## Checks

```sh
npm run typecheck
npm test
```

`repo.integration.test.ts` runs against a real database and is skipped unless
`TEST_DATABASE_URL` is set, e.g.:

```sh
TEST_DATABASE_URL=postgres://vault:vault-dev-password@localhost:5432/vault npm test
```
