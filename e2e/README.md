# End-to-end tests (Playwright)

Full-stack tests that drive the real SPA against the real API + Postgres. They
cover the key points that regressed before: sign-out/session handling, route
guards, i18n label correctness, the vault CRUD lifecycle and password rotation
(service + master rewrap).

## Layout

- helpers.ts - throwaway-account registration and language pinning.
- auth.spec.ts - sign out, switch account (setup + unlock), delete account,
  wrong service/master password, deep-link guards.
- i18n.spec.ts - default language and the plain/swamp + en/ru label switches.
- vault.spec.ts - note + password entry lifecycle: create, edit, search, delete.
- password.spec.ts - service password rotation and master password rewrap
  (proves records survive and the old credential stops working).
- a11y.spec.ts - dialog focus trap, tabs arrow-key pattern, form-error
  `aria-invalid`/`aria-describedby`/`role="alert"`, keyboard-reachable eye toggle.
- csp.spec.ts - the production CSP / Trusted Types assertions (unchanged).

## Harness

A self-contained Docker stack (e2e/compose.yml) runs Postgres + the API + Caddy.
Caddy serves the built dist/ and proxies /api to the API, all same-origin, with
the production CSP. It binds only 127.0.0.1:8088, so it never collides with a
Postgres/API already listening on 5432/4000.

    npx playwright install chromium   # once
    npm run e2e:build                 # builds dist/ with VITE_API_URL=/api
    npm run e2e:up                    # starts the stack (docker compose)
    npm run test:e2e                  # Playwright against http://127.0.0.1:8088
    npm run e2e:down                  # tears the stack down

Run a single file or test:

    npx playwright test e2e/auth.spec.ts
    npx playwright test e2e/password.spec.ts -g "master password"

Every test registers its own throwaway account, so nothing here touches real data.

The API runs with `HIBP_ENABLED=false` so the suite stays offline. For a manual
look at the breach check, set `HIBP_ENABLED=true` before `npm run e2e:up`
(PowerShell: `$env:HIBP_ENABLED='true'; npm run e2e:up`).

## Coverage

The unit run (`npm run coverage`) never mounts a page, so it reports ~15% for the
client while the UI is in fact exercised here. The e2e suite can feed a real
line-coverage number and merge it with the unit data:

    npm run e2e:build       # builds dist/ with inline sourcemaps (e2e-only)
    npm run coverage        # unit coverage -> coverage/coverage-final.json
    npm run e2e:up          # start the stack
    npm run coverage:e2e    # full suite; one coverage file per worker
    npm run e2e:down
    npm run coverage:merge  # unit + e2e -> coverage/combined/coverage-final.json

`coverage:e2e` sets `E2E_COVERAGE=1` (see `e2e/coverage.ts`) and drives Playwright
through the CDP profiler; a plain `npm run test:e2e` does no profiling. Because
`vite`/`v8-to-istanbul` and vitest instrument differently, the merge projects the
e2e run's covered lines onto vitest's statement map, so unit, e2e-only and
combined share one denominator (1482 executable lines) and are comparable.

Run the unit step before the e2e step: `npm run coverage` cleans `coverage/`,
which would drop the e2e temp files. `npm run coverage:all` chains the three
steps in that order and assumes the stack is already up.
