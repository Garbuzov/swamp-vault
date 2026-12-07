import { afterEach, describe, expect, it, vi } from 'vitest';

async function baseUrl(value?: string): Promise<string> {
  vi.resetModules();
  vi.unstubAllEnvs();
  if (value !== undefined) vi.stubEnv('VITE_API_URL', value);
  const { API_BASE_URL } = await import('./config');
  return API_BASE_URL;
}

describe('api base url', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('defaults to the local dev server', async () => {
    await expect(baseUrl()).resolves.toBe('http://localhost:4000');
  });

  it('keeps a plain origin and drops a trailing slash', async () => {
    await expect(baseUrl('https://vault.example.com/')).resolves.toBe('https://vault.example.com');
  });

  it('strips a trailing /api so the client never doubles the prefix', async () => {
    await expect(baseUrl('/api')).resolves.toBe('');
    await expect(baseUrl('https://vault.example.com/api')).resolves.toBe(
      'https://vault.example.com',
    );
    await expect(baseUrl('https://vault.example.com/api/')).resolves.toBe(
      'https://vault.example.com',
    );
  });
});
