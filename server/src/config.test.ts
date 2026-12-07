import { describe, expect, it } from 'vitest';
import { loadConfig } from './config.ts';

describe('loadConfig', () => {
  it('requires DATABASE_URL and VAULT_PASSWORD', () => {
    expect(() => loadConfig({})).toThrow(/DATABASE_URL/);
    expect(() => loadConfig({ DATABASE_URL: 'postgres://x' })).toThrow(/VAULT_PASSWORD/);
  });

  it('applies defaults and reads overrides', () => {
    const config = loadConfig({
      DATABASE_URL: 'postgres://x',
      VAULT_PASSWORD: 'secret',
      PORT: '5000',
      CORS_ORIGIN: 'https://vault.example.com',
    });
    expect(config.port).toBe(5000);
    expect(config.host).toBe('0.0.0.0');
    expect(config.bootstrapUser).toBe('admin');
    expect(config.registrationEnabled).toBe(false);
    expect(config.allowedUsers).toEqual([]);
    expect(config.minPasswordLength).toBe(10);
    expect(config.cookieSecure).toBe(false);
    expect(config.cookieName).toBe('vault_session');
    expect(config.csrfCookieName).toBe('vault_csrf');
    expect(config.sessionTtlMs).toBe(12 * 60 * 60 * 1000);
    expect(config.maxBodyBytes).toBe(262144);
    expect(config.loginAttempts).toBe(10);
    expect(config.logLevel).toBe('info');
  });

  it('opens registration only when explicitly enabled', () => {
    const base = { DATABASE_URL: 'postgres://x', VAULT_PASSWORD: 'secret' };
    expect(loadConfig({ ...base, REGISTRATION_ENABLED: 'true' }).registrationEnabled).toBe(true);
    expect(loadConfig({ ...base, REGISTRATION_ENABLED: 'false' }).registrationEnabled).toBe(false);
    // anything other than the literal "true" stays closed
    expect(loadConfig({ ...base, REGISTRATION_ENABLED: '1' }).registrationEnabled).toBe(false);
  });

  it('parses the registration allowlist case-insensitively', () => {
    const base = { DATABASE_URL: 'postgres://x', VAULT_PASSWORD: 'secret' };
    expect(loadConfig(base).allowedUsers).toEqual([]);
    expect(loadConfig({ ...base, ALLOWED_USERS: ' Alice, bob ,, demo ' }).allowedUsers).toEqual([
      'alice',
      'bob',
      'demo',
    ]);
  });

  it('reads the account and per-user record caps, where 0 means no cap', () => {
    const base = { DATABASE_URL: 'postgres://x', VAULT_PASSWORD: 'secret' };
    const capped = loadConfig({ ...base, MAX_USERS: '100', MAX_RECORDS: '1000' });
    expect(capped.maxUsers).toBe(100);
    expect(capped.maxRecords).toBe(1000);

    expect(loadConfig(base).maxUsers).toBe(0);
    expect(loadConfig(base).maxRecords).toBe(0);
    // invalid or non-positive values fall back to "no cap" rather than failing to boot
    expect(loadConfig({ ...base, MAX_USERS: '-5' }).maxUsers).toBe(0);
    expect(loadConfig({ ...base, MAX_RECORDS: 'nope' }).maxRecords).toBe(0);
  });

  it('can tune the minimum password length', () => {
    const config = loadConfig({
      DATABASE_URL: 'postgres://x',
      VAULT_PASSWORD: 'secret',
      MIN_PASSWORD_LENGTH: '16',
    });
    expect(config.minPasswordLength).toBe(16);
  });

  it('keeps the breach check on unless disabled', () => {
    const base = { DATABASE_URL: 'postgres://x', VAULT_PASSWORD: 'secret' };
    expect(loadConfig(base).hibpEnabled).toBe(true);
    expect(loadConfig({ ...base, HIBP_ENABLED: 'false' }).hibpEnabled).toBe(false);
  });

  it('reads the log level', () => {
    const base = { DATABASE_URL: 'postgres://x', VAULT_PASSWORD: 'secret' };
    expect(loadConfig({ ...base, LOG_LEVEL: 'debug' }).logLevel).toBe('debug');
  });

  it('does not trust proxy headers by default', () => {
    const base = { DATABASE_URL: 'postgres://x', VAULT_PASSWORD: 'secret' };
    // trusting X-Forwarded-For on a directly reachable port would let a client
    // spoof its IP and evade login throttling
    expect(loadConfig(base).trustProxy).toBe(false);
    expect(loadConfig({ ...base, TRUST_PROXY: 'true' }).trustProxy).toBe(true);
  });

  it('leaves the session secret unset unless SESSION_SECRET is given', () => {
    const base = { DATABASE_URL: 'postgres://x', VAULT_PASSWORD: 'secret' };
    expect(loadConfig(base).sessionSecret).toBeUndefined();
    // a blank value must not become the key
    expect(loadConfig({ ...base, SESSION_SECRET: '' }).sessionSecret).toBeUndefined();
  });

  it('honours explicit session and cookie overrides', () => {
    const config = loadConfig({
      DATABASE_URL: 'postgres://x',
      VAULT_PASSWORD: 'secret',
      COOKIE_SECURE: 'true',
      SESSION_SECRET: 'explicit',
    });
    expect(config.cookieSecure).toBe(true);
    // the Secure cookie gets the __Host- prefix, which browsers enforce
    expect(config.cookieName).toBe('__Host-vault_session');
    expect(config.csrfCookieName).toBe('__Host-vault_csrf');
    expect(config.sessionSecret).toBe('explicit');
  });
});
