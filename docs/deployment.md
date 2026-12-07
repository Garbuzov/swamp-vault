# Deployment

An anonymized production reference for self-hosting the vault on a single VPS.
Host names, the domain, the provider and account identifiers live in a private
ops repository and are deliberately absent here. Replace every `<...>`
placeholder with your own values.

## Invariants

- **Same origin.** The SPA and the API are served by one edge (Caddy) under
  `<your-domain>/api/*`. This removes CORS entirely and keeps the session cookie
  same-site, so the client never needs an API token field.
- **Only the edge is public.** Postgres and the API publish no ports; they are
  reachable only on the internal compose network.
- **Zero-knowledge is preserved.** No secret, key or plaintext reaches the server,
  its logs or its backups. See [SECURITY.md](../SECURITY.md).

## Topology

One VPS, one Docker Compose stack, three services:

| Service | Role | Public |
|---|---|---|
| `postgres` | database, volume `postgres-data` | no |
| `server` | Fastify blob store, built from `./server` | no |
| `caddy` | TLS edge, static SPA and `/api` reverse proxy | 80/443 |

The SPA is built locally (`dist/`) and mounted read-only into Caddy.

## Provisioning (fresh Ubuntu)

An idempotent bootstrap installs Docker and the compose plugin, adds a 2 GB
swapfile (a 2 GB box otherwise OOMs on a Postgres build), creates the deploy
directories, and opens only SSH plus 80/443 with `ufw`. `fail2ban` is installed
and the `sshd` jail is active.

## Client build

`VITE_API_URL` is baked into the bundle at build time. For the same-origin
topology set it to `/api`; the client trims the trailing `/api` and re-adds it
itself (`createVaultApi` in [`src/lib/api/vault-api.ts`](../src/lib/api/vault-api.ts)).
An empty value is not "same origin" — the client falls back to
`http://localhost:4000` and breaks in the browser. After building, assert that
`dist/index.html` references `/assets/...` and that `dist/assets/*.js`
contains no `localhost:4000`.

    VITE_API_URL=/api npm ci && npm run build    # -> dist/

## Deploy layout

    /srv/<app>/
      docker-compose.yml
      .env                      # secrets, never committed
      caddy/Caddyfile
      vault/                    # built SPA, mounted read-only
      server/                   # Dockerfile + package files + src/
      backups/                  # pg_dump output (server side)

`vault/` is a mount point: do not rename it, the container keeps the old inode.
Upload to a staging directory and `rsync --delete` into it — without
`--delete`, files from previous builds linger next to the new ones and can mask
a broken bundle.

## Secrets and environment

Copy `.env.example` to `.env` and fill:

- `POSTGRES_PASSWORD` — generate with `openssl rand -hex 32`.
- `VAULT_USER` / `VAULT_PASSWORD` — the bootstrap "door" to the blob store.
  These are not the master password; the server scrypt-hashes the service password
  and never sees the master password.
- `REGISTRATION_ENABLED` — `true` only while creating accounts, `false` after.
- `MAX_USERS` / `MAX_RECORDS` — set real caps for an open-registration box;
  `0` means no cap, which lets a single account fill the disk.
- `SESSION_TTL_HOURS` — default 12.

Behind the edge the server runs with `COOKIE_SECURE=true` and
`TRUST_PROXY=true`; `TRUST_PROXY` must stay `false` on a directly published
port (see [architecture-decisions.md](./architecture-decisions.md) #13).

## Compose

- Postgres 18 with `shared_buffers=256MB`, `max_connections=50` (sized for a
  2 GB box); the volume mounts at `/var/lib/postgresql` (18+ layout).
- Server: no published ports; `depends_on: postgres` until its healthcheck passes.
- Caddy: publishes 80/443, mounts the Caddyfile, the SPA and its data/config
  volumes; `depends_on: server` until healthy.
- Every service has a healthcheck and a log cap (`10m × 3`) so a noisy
  process cannot fill the disk.

## Edge config (the non-cosmetic parts)

[`Caddyfile`](../Caddyfile) is the template; the production copy adds the real
domain. Two details are not cosmetic:

1. **Static files must 404, not fall back to the SPA.** A `handle @staticFiles`
   block serves `/assets/*`, `/diagrams/*`, `/fonts/*`, `/gfx/*`,
   `/sounds/*` directly. Without it, a missing `main-<hash>.js` returns
   `index.html` with a 200, so a stale HTML can load HTML where a script belongs.
2. **Unhashed HTML must revalidate.** The SPA handle sends
   `Cache-Control: no-cache`; a cached `index.html` keeps pointing at bundle
   hashes the next deploy deletes.

TLS 1.3 only is deliberate: no TLS 1.2 fallback for the handful of accounts this
serves. The edge prefers `X25519MLKEM768` but does not require it — a client
without ML-KEM still completes a TLS 1.3 handshake with classical X25519. See
[SECURITY.md](../SECURITY.md) §3 for the post-quantum decision.

Security headers and CSP are set by Caddy exactly as in the repo `Caddyfile`
(HSTS, `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`,
`Permissions-Policy`, COOP, a CSP without `unsafe-inline`, and Trusted Types).

## Healthchecks

| Service | Probe | Meaning |
|---|---|---|
| postgres | `pg_isready` | accepts connections |
| server | `GET /healthz` via `node -e fetch` | API answers; does not touch the DB, so a slow Postgres does not mark it unhealthy |
| caddy | `wget --spider http://127.0.0.1:2019/config/` | process up and config loaded |

Same thresholds: 30 s interval, 5 s timeout, 3 failures -> `unhealthy`. Docker
does not restart an unhealthy container (`unless-stopped` reacts to a dead
process only), so `docker compose up -d --force-recreate <service>` is the
manual step. `docker compose up -d --wait --wait-timeout 180` fails the command
if a service never becomes healthy.

## Backups

A dump that has never been restored is a hypothesis. Two pieces:

1. **Pull.** `pg_dump -Fc` inside the postgres container, gzip, `sha256sum` on
   the server, `scp` to the operator machine, then verify the local hash matches.
   `pg_dumpall --globals-only` is taken alongside. Retention: the newest 7 on the
   server, N on the operator machine; warn when free space drops below 2 GiB.
2. **Restore test.** Load the newest dump into a throwaway `postgres:18-alpine`
   container, compare row counts and content checksums (`md5` computed inside the
   database, never printed) against the live database, and remove the container on
   exit. Return code 0 and `RESTORE OK` is the only success signal. The live
   database is read, never written.

The dump contains only ciphertext blobs and account metadata; it is useless
without the master password, but it is the only thing that restores service after
a disk loss.

## Server hardening

- SSH key-only: `PermitRootLogin prohibit-password`,
  `PasswordAuthentication no`, `KbdInteractiveAuthentication no`, plus a
  cloud-init drop-in (`ssh_pwauth: false`) so a reboot does not restore passwords.
- `fail2ban` `sshd` jail active; `ufw` allows SSH plus 80/443.
- 2 GB swap on a 2 GB box.

## Verify after deploy

    curl -I https://<your-domain>                      # HSTS/CSP present
    curl -s https://<your-domain>/api/auth/session     # no-store, {"authenticated":false}
    curl -o /dev/null -w '%{http_code}\n' https://<your-domain>/assets/missing.js   # 404, not 200

Then in a browser: sign in with the bootstrap account, set the master password,
create a note, reload, and reopen it.

## Rollback

- SPA: keep the last two or three `vault.bak-<stamp>` directories; restore with
  `rsync -a --delete vault.bak-<stamp>/ vault/`.
- Server: redeploy the previous `server/` tree and
  `docker compose up -d --build server`.
- Database: restore the newest verified dump (see the restore test). This is the
  last resort, and the reason backups are verified.

## Deliberately not in this document

Host names, IP addresses, provider, account identifiers, SSH aliases and the real
domain live in a private ops repository. This file keeps only the reusable shape.
