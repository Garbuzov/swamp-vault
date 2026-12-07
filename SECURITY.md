# Security — threat model and crypto specification

A zero-knowledge vault for notes and passwords. The client encrypts, the server
stores opaque blobs. The password and keys never reach the server.

## 1. Threat model

### What we protect against

- Server compromise: a leaked database, backup or admin access to the DB only
  exposes random bytes; the contents cannot be read without the password.
- Traffic interception — covered by TLS.
- Offline brute-force of leaked ciphertext — covered by Argon2id plus a strong
  password.

### What we do NOT protect against (honestly)

| Threat | Why it is out of scope |
|---|---|
| Browser/device compromise (XSS, malware, keylogger, extension) | The key and password live in JS memory while the service is unlocked |
| The server serving malicious JS | The client code is downloaded from the server on every load; the web has no code signing |
| A weak password | No scheme survives brute-forcing a short password |
| Phishing the user | Outside the code |

**Conclusion:** for a web app, the server and its deployment pipeline stay inside
the trust boundary. We rule out "a DB admin read the contents", but not "the server
served a malicious client". This is a fundamental limitation of web crypto; native
signed apps (KeePassXC, the native Bitwarden clients) are stronger here.

## 2. Principles

- **Zero-knowledge:** the server sees no password, no key, no plaintext, and no
  field values. Only `id`, size and `updatedAt`.
- **Key in memory only.** No secrets touch `localStorage`/`sessionStorage`/`indexedDB`.
  The only persisted values are the non-secret UI preferences (language, flavor).
- **Dumb server.** A blob store with no cryptography and no password logic.
- **No hand-rolled cryptography.** Only a composition of proven primitives.

## 3. Crypto specification

### Primitives and libraries

| Task | Primitive | Implementation |
|---|---|---|
| KDF | Argon2id | `hash-wasm` (WASM) |
| Key derivation | HKDF-SHA256 | `SubtleCrypto.deriveBits` |
| AEAD | AES-256-GCM | native `SubtleCrypto` |
| Password check | HMAC-SHA256 | `SubtleCrypto` |
| Randomness | CSPRNG | `crypto.getRandomValues` |

### KDF parameters

- `salt` = 16 random bytes.
- `memory` = 64 MiB (65536 KiB), `iterations` = 3, `parallelism` = 1.
- Output — 32 bytes `masterKey`.
- 64 MiB is a compromise for a personal service; on a weak phone 48 MiB works,
  on a desktop raising it to 256 MiB is fine. The parameters are stored next to
  the records so they can be changed without losing data.

### Key schedule

```
masterKey  = Argon2id(password, salt)               // 32 bytes, in memory only
authKey    = HKDF-SHA256(masterKey, info="auth")    // for the password check
verifier   = HMAC-SHA256(authKey, "verify")         // stored on the server
DEK        = getRandomValues(32)                    // fresh random key per record
wrappedKey = AES-256-GCM(masterKey, nonce, DEK)     // wraps the record key
payload    = AES-256-GCM(DEK, nonce, plaintextJSON) // the record itself
```

- **Per-record `DEK` + wrapping** — so a password change only rewraps the `DEK`,
  without re-encrypting the contents.
- **`masterKey`** is imported into `SubtleCrypto` as a non-extractable
  `CryptoKey` for each AES operation. The raw bytes necessarily stay in JS memory
  for the session — JavaScript offers no reliable zeroing, so a "secure wipe" is
  not claimed (see §1).
- **Nonce:** 12 bytes from `getRandomValues`, fresh for every operation; a
  (key, nonce) pair is never reused. Reusing a nonce in GCM is catastrophic.
- **AAD:** `additionalData` carries `recordId + purpose` (`"payload"` /
  `"wrappedKey"`), binding the ciphertext to its record and role so blobs cannot
  be swapped between records.
- **Format version:** every record has a `v` field for future migrations.

### Post-quantum migration: a decision, not a gap

There is no asymmetric cryptography here: keys come from Argon2id and are never
transported, so no public-key envelope exists for "harvest now, decrypt later" to
attack. AES-256-GCM, HMAC-SHA256 and Argon2id are untouched by Shor's algorithm;
Grover only halves the effective key length, which 256-bit keys absorb. The
absence of RSA/ECDH is deliberate.

That stops being true the first time a key moves between two parties. Recorded
here so the next feature does not reach for ECDH out of habit:

- **Key agreement** (device sync, record sharing, any multi-device or multi-user
  path): **hybrid `X25519 + ML-KEM-768` only, never plain X25519 or ECDH.** A
  classical-only agreement is decryptable after the fact once a
  cryptographically relevant quantum computer exists, and the ciphertext it
  protected stays in the database. The hybrid keeps classical security if ML-KEM
  is later broken, and quantum security if X25519 is broken by Shor.
- **Signatures: `ML-DSA-65`**, for cases where a detached, independently
  verifiable signature is actually needed (signed backups, signed release
  artifacts). HMAC stays symmetric: a MAC checked by the same server that holds
  the key is not a signature, and ML-DSA does not replace it.
- **Symmetric primitives stay.** AES-256, not AES-128; SHA-256, not SHA-1;
  Argon2id. Neither ML-KEM nor ML-DSA applies to them, and swapping them "for
  post-quantum" would be noise.
- **TLS is the one part already migrated.** The production edge negotiates
  `X25519MLKEM768` on TLS 1.3 (Caddy 2.11.9 / Go 1.27.3, verified by handshake
  on 2026-12-05). Since the same day the edge is TLS 1.3 only
  (`protocols tls1.3`), which drops the TLS 1.2 fallback and the clients older
  than 2019 — IE11 and the stock browser of Android below 10 — that a
  four-account service does not need.
- **TLS 1.3 only is not hybrid-only.** A client that offers no ML-KEM group
  still completes a TLS 1.3 handshake with classical X25519: verified on
  2026-12-05 with an `X25519`-only client, which connected as `TLSv1.3`,
  `X25519`, 253 bits. The hybrid is therefore the server's preference, not a
  requirement, and every browser older than Chrome 131 / Firefox 132 (late
  2024) lands in that case. Caddy exposes `curves x25519mlkem768`, which would
  make the hybrid mandatory; it is not enabled, because it cuts off 2024-era
  clients. This is an open decision, not a finished migration.

If a change ever introduces RSA, ECDH, ECDSA or Ed25519 into this codebase, this
section is the reason to reject it in review.

### Password check

The `verifier` is stored on the server and used ONLY to check the entered
password. It is a hash of a derived key, not the password, and it cannot decrypt
anything. Offline brute-force is possible against both the `verifier` and the
ciphertext — strength depends entirely on Argon2id and the password. The
comparison is constant-time (via `SubtleCrypto`, never `===`).

An alternative without a `verifier`: try to decrypt a canary record and catch the
AEAD error. Functionally equivalent, but the `verifier` is cleaner and faster.

### Record format (plaintext, encrypted whole)

```json
{ "v": 1, "name": "...", "username": "...", "password": "...", "url": "...", "notes": "..." }
```

Every field except `name` is optional. A `password` makes it a password entry;
without one it is a note. Everything, including `name`, is encrypted.

## 4. Attack surface and mitigations

Ranked by real danger for a web-crypto app.

| # | Threat | Mitigation |
|---|---|---|
| 1 | **XSS** — stealing the password/key from memory | Escape all output, no `dangerouslySetInnerHTML`; strict CSP (`script-src 'self'`, `object-src 'none'`, `base-uri 'none'`, `frame-ancestors 'none'`); no third-party scripts/analytics |
| 2 | **Supply chain** — a malicious npm package = RCE in the origin | lockfile, `npm audit`, minimal dependencies, pinned versions, diff review, no runtime CDN, SRI for external resources |
| 3 | **Server serving malicious JS** | Minimal deployment surface, pinned client versions, bundle monitoring; accept the residual risk |
| 4 | **Offline brute-force** | Argon2id with honest parameters + a strong password (min 16 characters or a long passphrase) |
| 5 | **GCM nonce reuse** | Fresh random nonce per operation, a unit test for uniqueness |
| 6 | **Key persisted to storage** | Key in memory only; idle-lock; no secrets in localStorage (only the non-secret UI preferences) |
| 7 | **Metadata leak** | Encrypt everything except `id`/`updatedAt` |
| 8 | **Plaintext in logs/cache/CDN/trackers** | `Cache-Control: no-store` on the API; structured pino logs with redaction, and Fastify's request/response serializers omit headers and bodies; `logging.test.ts` asserts no secret reaches the output |
| 9 | **TLS/HSTS** | Mandatory; HSTS + preload, no mixed content |
| 10 | **Auth endpoint brute-force** | In-process rate limit on login/register (10 attempts / 15 min per IP); `TRUST_PROXY` stays off unless behind your own proxy. A proxy-level limiter is an optional extra layer |
| 11 | **Timing attacks** | Constant-time comparison, `SubtleCrypto` only |
| 12 | **Form autofill/cache** | `autocomplete="off"` on the password field |
| 13 | **Malicious extensions/keyloggers** | Outside the code: a dedicated browser profile for the vault, minimal extensions |
| 14 | **Password lingering in the clipboard** | Auto-clear the clipboard N seconds after copying |
| 15 | **CSRF** — a malicious site riding the session cookie | Double-submit: a non-HttpOnly `vault_csrf` cookie must be echoed in the `x-csrf-token` header on every POST/PUT/DELETE; `SameSite=Lax` is the second layer |
| 16 | **Open registration / storage abuse** | Registration is off by default; when enabled it is restricted to `ALLOWED_USERS` (an empty list means "no allowlist"). `MAX_USERS` caps total accounts and `MAX_RECORDS` caps records per user, which bounds one account's disk use to `MAX_RECORDS × MAX_BODY_BYTES` instead of "unlimited until the disk fills" |
| 17 | **Breached-password reuse** | Optional HIBP k-anonymity check: only the 5-char SHA-1 prefix leaves the browser; the server caches ranges and stores nothing |

## 5. Release checklist

- [ ] Crypto core KAT vectors pass; encrypt/decrypt round-trip is green
- [ ] Wrong password → AEAD/verification error, no data is returned
- [ ] Flipping a byte in the ciphertext → decryption fails (integrity check)
- [ ] Nonce is unique per operation (test)
- [ ] `npm audit --omit=dev` is clean (production tree); dependencies are pinned
- [ ] CSP/HSTS are served by the static file server (`Caddyfile`) and checked on the real domain
- [ ] HSTS + no-store on every API response
- [ ] DevTools Network tab shows only opaque blobs — no password, key or plaintext
- [ ] Reload requires the master password (cookie lives, key does not); idle-lock fires
- [ ] No secrets are written to localStorage/sessionStorage/indexedDB (only the non-secret UI preferences); the session is an HttpOnly cookie
- [ ] Session cookie: `HttpOnly`, `SameSite`, `Secure` in production
- [ ] Repeated wrong logins → 429 (rate limit works)
- [ ] A state-changing request without `x-csrf-token` → 403 (double-submit CSRF)
- [ ] Registration is off by default; a username outside `ALLOWED_USERS` → 403
- [ ] With `MAX_USERS`/`MAX_RECORDS` set, a registration past the cap and a new record past the cap both return 403; editing an existing record still works
- [ ] In production the session cookie is `__Host-` prefixed and `Secure`
- [ ] The breach check sends only the 5-char SHA-1 prefix (k-anonymity), never the password
- [ ] No request bodies or secrets in server logs (`logging.test.ts`)
- [ ] `autocomplete="off"` on the master-password field (autofill is intentionally allowed for the service password)
- [ ] Encrypted backup export/import round-trips

## 6. Limitations

- **Losing the master password = losing the data.** There is no reset by design.
  The only protection is a regular encrypted backup export kept somewhere else.
- **The backup file is as sensitive as the server database.** An export is a copy
  of the ciphertext plus the KDF parameters — exactly the material an offline
  password guess needs. Do not store it where others can reach it; its password
  is the same master password.
- This is a personal project, not a product with a security team. For critical
  password storage, keep using Vaultwarden/KeePassXC in parallel until this one
  has been independently reviewed.

## 7. Dependency audit

`npm audit` reports **0 vulnerabilities**, and so does `npm audit --omit=dev`.

Action: re-run both commands before a release and triage new advisories by
whether they reach the runtime tree (`--omit=dev`) or only the dev tooling.

## 8. CSP: scripts without 'unsafe-inline'

The client is a Vite SPA. `vite build` emits one external module script for the
entry plus content-hashed chunks for the routes; there are no inline `<script>`
blocks, so the script policy needs neither hashes nor nonces.

The script policy is:

```
script-src 'self' 'wasm-unsafe-eval'
require-trusted-types-for 'script'
```

No `'unsafe-inline'`, no hashes, no nonces. [e2e/csp.spec.ts](./e2e/csp.spec.ts)
asserts the served header, zero `securitypolicyviolation` events, zero inline
scripts, and that a direct string-to-innerHTML assignment throws. The app
creates no Trusted Type policies: React renders text nodes, not HTML, and there
is no `dangerouslySetInnerHTML` anywhere.

`'wasm-unsafe-eval'` is **required** — Argon2id runs as WebAssembly
(`hash-wasm`), and without it the browser blocks instantiation.

Inline **styles** stay allowed (`style-src 'unsafe-inline'`) because the landing
page and notices use React `style` props. That is a separate, lower-impact
surface and does not relax the script policy.

## 9. Audit results

A run through the §5 checklist plus adversarial probes. Below — only what was
actually verified, with the verification method.

### 9.1 Checklist

| Item | Evidence |
|---|---|
| KAT vectors, round-trip | `vectors.test.ts` (HKDF RFC 5869, HMAC RFC 4231), `crypto.test.ts` |
| Wrong password → refusal | `unlockVault` returns `null`; live login probe → 401 |
| Flipped byte → error | "rejects tampered ciphertext", "rejects wrong AAD" |
| Nonce unique | "uses a fresh nonce each time", "produces different ciphertext for the same plaintext" |
| `npm audit --omit=dev` | client 0, server 0 (no exceptions, §7) |
| CSP/Trusted Types | `caddy validate` on the Caddyfile (caddy:2-alpine) → `Valid configuration`; `e2e/csp.spec.ts` against the built bundle in Chromium: `script-src` without `unsafe-inline`, zero `securitypolicyviolation` events, and a string-to-innerHTML probe blocked |
| `no-store` | server tests |
| Only opaque blobs | the server stores the blob byte-for-byte (compared with the raw DB string); ciphertext contains no plaintext |
| Storage clean | the only `localStorage` writes are the non-secret UI preferences; keys/passwords/plaintext never touch storage |
| Cookie HttpOnly/SameSite/Secure | server tests |
| Brute-force → 429 | test and live probe: attempts 1–5 → 401, then **429** |
| No bodies in logs | structured pino logs with redaction; `logging.test.ts` proves a request body/cookie/header never reaches the output |
| `autocomplete="off"` | master password and import; autofill intentionally allowed for the service password |
| Export/import | end-to-end round-trip against a live server |
| Reload → master password | `e2e/vault.spec.ts`: reload lands on `/unlock`, the master password restores the notes |
| Idle-lock | **code review only, no automated test** |

### 9.2 Adversarial probes

Added during the audit:

- swapping ciphertext between records (`payload` and `wrappedKey` separately) → refused;
- the same plaintext with the same id → different nonce and ciphertext;
- `/_meta` goes to the meta endpoint, not to a record with id `_meta`;
- an id like `1' OR '1'='1` → 400 (rejected by the schema, before SQL);
- a body over the global limit → 413;
- a body over the global limit **on a bulk route** → 200 (the route limit works);
- import with a duplicate id → 409 and a full rollback;
- registration with `REGISTRATION_ENABLED=false` → 403;
- another user's id → 404, another user's `DELETE` → 204 with nothing changed;
- a forged cookie → 401; changing the service password kills the old sessions.

### 9.3 Found and fixed

1. **`trustProxy: true` by default.** Fastify trusted `X-Forwarded-For` while the
   server port was published directly: a client could spoof any IP and bypass the
   login rate limit. Now `TRUST_PROXY=false` by default and it is enabled
   explicitly, only behind your own proxy.
2. **The global body limit broke restore.** `MAX_BODY_BYTES=256 KiB` while import
   sends every record in one request — with a few hundred records the backup would
   not restore (413). `/rewrap` and `/import` now have their own 8 MiB limit; they
   are authenticated, which is what makes the larger size acceptable.
3. **Import did not verify the backup's password.** Two vaults cannot be merged
   (different master keys), so import replaces everything — and used to do it
   without confirming the backup's password was known. That bricked the account.
   The password is now verified before the replace.

### 9.4 Not verified (honestly)

- **No external review.** The scheme was inspected only by the author; there was
  no independent crypto review.
- **The Caddyfile was validated syntactically** (`caddy validate`) and, after the
  first real deploy, checked on a live domain with `curl -I`: security headers,
  `Cache-Control` behaviour, `reverse_proxy` and TLS 1.3 delivery all confirmed.
  The automated e2e suite was not rerun against that deploy; those checks were
  manual curl probes plus the server test suite.
- **The Playwright suite was not run in the last review environment** (no Docker
  daemon): the a11y spec was compile-checked with `--list` only. The
  database-backed server suites need `TEST_DATABASE_URL`; without it they are
  skipped, so the CSRF/allowlist success paths rest on unit tests and code review.
- **Idle-lock has no automated test** — code review only.
- **Browser/device compromise** is outside the threat model (§1) — not testable
  by definition.
- **TLS to Postgres** is not configured: in compose the database lives on a
  private Docker network.

### 9.5 Post-review hardening (secure by default)

Changes made after the checklist run, with their evidence:

| Change | Why | Evidence |
|---|---|---|
| Registration off by default | an unauthenticated write path is an abuse vector | `config.test.ts` default `false` |
| `ALLOWED_USERS` allowlist | the vault is for the owner, a friend and a demo account | `auth.test.ts`; `app.test.ts` invite-only → 403 |
| Double-submit CSRF | the session cookie is ambient; writes need a browser-only proof | `vault-api.test.ts`; `app.test.ts` → 403 without `x-csrf-token` |
| `__Host-` cookie prefix when Secure | browsers pin the cookie to the exact origin and path | `config.test.ts` |
| Session secret persisted in the DB | rotating the bootstrap password no longer silently drops every session | `settings.ts`, `settings.integration.test.ts` |
| Keyboard/screen-reader e2e | focus and announcement regressions were invisible | `e2e/a11y.spec.ts` (compile-checked, not executed here) |
| Breach check (HIBP k-anonymity) | stolen-password reuse is the top real-world risk | `hibp.test.ts`, `breach.test.ts` |
| Structured logs + redaction | observability without leaking secrets | `logging.test.ts` |

## 10. Adding dependencies (supply chain)

`npm ci` installs exactly the versions pinned in the committed
`package-lock.json`; it never upgrades. Prefer it everywhere (local, CI, the
server `Dockerfile`). Run `npm install <pkg>` only deliberately, then review the
lockfile diff.

Before adding a package:

- `npm view <pkg> repository maintainers time` — official repo, who maintains
  it, when it was published. A fresh, single-maintainer, no-repo package is a
  red flag.
- `npm view <pkg> scripts` and the lockfile `hasInstallScript` — install scripts
  are the main supply-chain vector.
- `npm audit signatures` (when the registry publishes them) and
  `npm audit --omit=dev` after the change — the production tree matters most.

After any dependency change:

- `npm audit --omit=dev` must be clean for the production tree. Fix a vulnerable
  transitive package with `overrides` (see §7); do not ignore the finding.
- `npm run typecheck && npm test && npm run build` must stay green.
- Review the `package-lock.json` diff; do not commit unexplained lockfile churn.

CI (`.github/workflows/ci.yml`) runs `npm ci`, so the committed tree is what
gets built and tested.
