import { describe, expect, it } from 'vitest';
import type { Pool } from 'pg';
import { buildApp } from './app.ts';
import type { Config } from './config.ts';
import { SENSITIVE_LOG_PATHS } from './logging.ts';

const secret = 'SECRET-MARKER-9f3a';

const config: Config = {
  port: 0,
  host: '127.0.0.1',
  databaseUrl: '',
  bootstrapUser: 'admin',
  bootstrapPassword: 'bootstrap',
  registrationEnabled: false,
  allowedUsers: [],
  maxUsers: 0,
  maxRecords: 0,
  hibpEnabled: false,
  minPasswordLength: 10,
  sessionSecret: 'test-secret',
  sessionTtlMs: 60_000,
  cookieName: 'vault_session',
  csrfCookieName: 'vault_csrf',
  cookieSecure: false,
  corsOrigin: 'http://example.test',
  maxBodyBytes: 65536,
  trustProxy: false,
  loginAttempts: 1000,
  loginWindowMs: 60_000,
  logLevel: 'info',
};

describe('logging', () => {
  it('never writes request bodies, cookies or secrets to the output', async () => {
    const lines: string[] = [];
    const app = await buildApp(config, {} as Pool, {
      level: 'info',
      redact: { paths: SENSITIVE_LOG_PATHS, censor: '[redacted]' },
      stream: { write: (line: string) => lines.push(line) },
    });
    await app.ready();
    try {
      await app.inject({
        method: 'POST',
        url: '/api/auth/logout',
        cookies: { vault_session: secret },
        headers: { authorization: `Bearer ${secret}`, 'x-csrf-token': secret },
        payload: { password: secret, verifier: secret, ct: secret },
      });

      // an explicit log call with sensitive fields must be redacted too
      app.log.info(
        {
          body: { password: secret },
          cookie: secret,
          authorization: secret,
          password: secret,
          verifier: secret,
        },
        'redaction probe',
      );

      const output = lines.join('\n');
      expect(output).not.toContain(secret);
      expect(output).toContain('[redacted]');
      expect(output).toMatch(/"reqId"/);
    } finally {
      await app.close();
    }
  });
});
