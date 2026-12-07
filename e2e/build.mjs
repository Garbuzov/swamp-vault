import process from 'node:process';
import { build } from 'vite';

// Build the SPA with a same-origin API path so the e2e Caddy proxy serves it
// (see e2e/compose.yml). Cross-platform: no shell env juggling, no new deps.
process.env.VITE_API_URL = '/api';

// Inline sourcemaps let Playwright's v8 coverage remap the minified bundle back
// to src/*.tsx (see e2e/coverage.ts). Only this e2e build is instrumented; the
// production build (npm run build) stays map-free.
const start = Date.now();
await build({ build: { sourcemap: 'inline' } });
console.log(`built dist with VITE_API_URL=/api in ${Date.now() - start}ms`);
