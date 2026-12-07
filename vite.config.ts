import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Local preview proxy: the built client talks to the API as a same-origin path.
const API_PROXY_TARGET = process.env.PREVIEW_API_ORIGIN ?? 'http://localhost:4000';

// Same policy as the Caddyfile. Kept in sync by hand; e2e/csp.spec.ts asserts
// the served header has no 'unsafe-inline' for scripts.
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "require-trusted-types-for 'script'",
].join('; ');

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('src', import.meta.url)),
    },
  },
  server: {
    port: 3000,
    strictPort: true,
  },
  preview: {
    port: 3000,
    strictPort: true,
    proxy: {
      '/api': { target: API_PROXY_TARGET },
    },
    headers: {
      'Content-Security-Policy': CONTENT_SECURITY_POLICY,
    },
  },
  build: {
    outDir: 'dist',
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('index.html', import.meta.url)),
        recover: fileURLToPath(new URL('recover.html', import.meta.url)),
      },
    },
  },
});
