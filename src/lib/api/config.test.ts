import { describe, expect, it } from 'vitest';
import { resolveBaseUrl } from './config';

// The rule is tested as a pure function on purpose: `API_BASE_URL` reads
// import.meta.env at import time, so asserting the fallback through the module
// would depend on whatever VITE_API_URL the shell or CI job happens to export.
describe('api base url', () => {
  it('defaults to the local dev server', () => {
    expect(resolveBaseUrl(undefined)).toBe('http://localhost:4000');
  });

  it('keeps a plain origin and drops a trailing slash', () => {
    expect(resolveBaseUrl('https://vault.example.com/')).toBe('https://vault.example.com');
  });

  it('strips a trailing /api so the client never doubles the prefix', () => {
    expect(resolveBaseUrl('/api')).toBe('');
    expect(resolveBaseUrl('https://vault.example.com/api')).toBe('https://vault.example.com');
    expect(resolveBaseUrl('https://vault.example.com/api/')).toBe('https://vault.example.com');
  });
});
