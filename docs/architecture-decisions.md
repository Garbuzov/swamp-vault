# Architecture decisions and gotchas

The non-obvious choices in this codebase and the bug each one prevents. Written
so the same reasoning can be transplanted to another project.

Each entry: **Decision** — why — what it costs or what it prevents.

## Trust boundary

**1. The server is a dumb blob store.** It stores, lists and deletes opaque
ciphertext and imports no crypto code. Consequence: a database dump is useless
without the master password, and "does the server see secrets" has exactly one
answer. Cost: no server-side search or field validation.

**2. The threat model is scoped, not aspirational.** Web crypto cannot defend a
compromised browser or a server that serves malicious JS. [SECURITY.md](../SECURITY.md)
§1 says so instead of implying full protection, so review focuses on what is
testable. Reuse: state the residual risk explicitly — a security doc that claims
everything is safe is not read as credible.

## Crypto

**3. Two passwords, two primitives.** Service password -> scrypt on the server
(authentication). Master password -> Argon2id in the browser (encryption). Keeping
them separate means a leaked service hash does not help decrypt records, and a
stolen session still cannot read a locked vault. Cost: two screens, two models.

**4. Envelope encryption per record.** Every record gets a random DEK; the master
key wraps the DEK; the DEK encrypts the payload. A master-password change rewraps
only the DEK, not the content, and `/rewrap` does it all-or-nothing in one
transaction.

**5. AAD binds ciphertext to its record and role.** `recordId + purpose`
(`payload` / `wrappedKey`) is the GCM additional data, so a blob cannot be
swapped between records or roles. Cost: renumbering ids invalidates ciphertext,
which is intended.

**6. A stored verifier instead of a canary record.** The server holds
`HMAC(authKey, "verify")` and uses it only to check the password, constant-time.
A canary decrypt would work too; the verifier is simpler and faster. Caveat: it is
a brute-force target in its own right — strength still rests on Argon2id and the
password.

**7. Version every record (`v`), keep KDF parameters next to the data.** Lets
Argon2id parameters change later without losing records.

**8. No hand-rolled crypto.** Only a composition of proven primitives (hash-wasm
Argon2id, WebCrypto HKDF/AES-GCM/HMAC). Reuse: if a change needs RSA, ECDH, ECDSA
or Ed25519, that is a review stop — see the post-quantum section in
[SECURITY.md](../SECURITY.md) §3.

## Sessions and auth

**9. Stateless HMAC session, with a per-user `session_epoch`.** The cookie is
`userId.epoch.expiresAt.hmac`; bumping `session_epoch` on a password change
kills every session without a server-side session store. Horizontal scaling needs
no sticky sessions.

**10. The session secret lives in the database (`app_settings`), not memory.**
Restarting or rotating the bootstrap password no longer silently logs everyone out.
`SESSION_SECRET` is a manual override; rotating it is a deliberate mass logout.

**11. Double-submit CSRF plus `SameSite=Lax`.** A non-HttpOnly `vault_csrf`
cookie must be echoed in `x-csrf-token` on every write. Login, register and
logout are exempt because they establish or clear the session. Reuse: cheap and
framework-free, but it requires the client to read the cookie — do not make the
CSRF cookie HttpOnly.

**12. `__Host-` prefix when `Secure`.** Pins the cookie to the exact origin and
path; browsers refuse a cookie with a domain attribute under that prefix.

## Transport and limits

**13. `TRUST_PROXY` is off by default.** It was `true` once, and because the
API port was published directly, any client could forge `X-Forwarded-For` and
dodge the login rate limit. Turn it on only behind a proxy you control. Reuse: a
trust-proxy flag is a security switch, not a compatibility switch.

**14. Small global body limit; bulk routes get their own larger one.**
`MAX_BODY_BYTES=256 KiB` broke `/import` once a few hundred records existed.
`/rewrap` and `/import` now have an 8 MiB limit — acceptable because they are
authenticated. Reuse: set the global limit for the common case and override per
route, with a comment on why the bigger one is safe.

**15. Rate limiting is in-memory and per process.** Fine for one server; it resets
on restart and is not shared across instances. First thing to move to Redis when
scaling out.

**16. Structured logs with redaction, and a test that asserts it.**
Request/response serializers omit headers and bodies; `logging.test.ts` proves a
secret never reaches the output. Reuse: test the redaction — a redaction config
that is never exercised is a wish.

## Edge (Caddy)

**17. Static files must 404, not fall back to the SPA.** A stale `index.html`
that points at a deleted bundle otherwise gets HTML served with status 200 where a
script belongs. A static-file handle fixes it.

**18. Unhashed HTML must revalidate.** `Cache-Control: no-cache` on the SPA
handle; hashed `/assets/*` and `/fonts/*` get `immutable`. A cached
`index.html` points at bundle hashes the next deploy deletes.

**19. CSP without `unsafe-inline`; `wasm-unsafe-eval` is required.** The SPA
emits only external module scripts, so scripts need neither hashes nor nonces — but
Argon2id runs as WASM and will not instantiate without `wasm-unsafe-eval`. Inline
styles stay allowed (React style props), a separate and lower-impact surface.

**20. Healthchecks do not depend on the database.** `/healthz` answers without
touching Postgres, so a slow database does not flap the API to unhealthy; the
database has its own `pg_isready`. Reuse: split liveness (process up) from
readiness (dependencies up).

## Operations

**21. A backup is not a backup until it restores.** The restore test loads the
newest dump into a throwaway container and compares row counts and content
checksums with the live database. A dump that was never restored is a hypothesis.

**22. TLS 1.3 only, and the post-quantum stance is written down.** The edge
prefers `X25519MLKEM768` but does not require it (that would cut off 2024-era
clients). [SECURITY.md](../SECURITY.md) §3 records why no asymmetric crypto exists
yet and what to use the moment key agreement is needed: hybrid X25519 + ML-KEM-768,
and ML-DSA-65 for signatures — never plain ECDH.
