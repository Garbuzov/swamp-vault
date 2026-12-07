import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type { Pool } from 'pg';
import { buildApp } from './app.ts';
import type { Config } from './config.ts';
import { createPool, runMigrations } from './db.ts';

// Auth is database-backed, so these tests need a real Postgres.
// Point TEST_DATABASE_URL at a THROWAWAY database.
const databaseUrl = process.env.TEST_DATABASE_URL;

const baseConfig: Config = {
  port: 0,
  host: '127.0.0.1',
  databaseUrl: databaseUrl ?? '',
  bootstrapUser: 'admin',
  bootstrapPassword: 'bootstrap-password',
  registrationEnabled: true,
  allowedUsers: [],
  maxUsers: 0,
  maxRecords: 0,
  hibpEnabled: false,
  minPasswordLength: 10,
  sessionSecret: 'test-session-secret',
  sessionTtlMs: 60 * 60 * 1000,
  cookieName: 'vault_session',
  csrfCookieName: 'vault_csrf',
  cookieSecure: false,
  corsOrigin: 'https://vault.example.com',
  trustProxy: false,
  maxBodyBytes: 65536,
  loginAttempts: 1000,
  loginWindowMs: 15 * 60 * 1000,
  logLevel: 'silent',
};

/** inject().json() is any; the caller names the shape it expects. */
function bodyOf<T>(response: { json: () => unknown }): T {
  return response.json() as T;
}

interface RecordBody {
  wrappedKey: { nonce: string; ct: string };
}
interface ListBody {
  records: { id: string }[];
}
interface MetaBody {
  verifier: string;
}

const suffix = Date.now().toString(36);

describe.skipIf(!databaseUrl)('http api against a real database', () => {
  let pool: Pool;
  let app: FastifyInstance;

  const alice = `alice-${suffix}`;
  const bob = `bob-${suffix}`;
  const alicePassword = 'alice-password-1';
  let aliceCookies: Record<string, string> = {};
  let bobCookies: Record<string, string> = {};

  function cookiesOf(response: { cookies: { name: string; value: string }[] }) {
    const session = response.cookies.find((item) => item.name === 'vault_session');
    const csrf = response.cookies.find((item) => item.name === 'vault_csrf');
    return { vault_session: session?.value ?? '', vault_csrf: csrf?.value ?? '' };
  }

  function authAs(cookies: Record<string, string>) {
    return {
      cookies,
      headers: cookies.vault_csrf ? { 'x-csrf-token': cookies.vault_csrf } : {},
    };
  }

  function register(username: string, password: string) {
    return app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { username, password },
    });
  }

  function login(username: string, password: string) {
    return app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { username, password },
    });
  }

  beforeAll(async () => {
    pool = createPool(databaseUrl ?? '');
    await runMigrations(pool);
    app = await buildApp(baseConfig, pool);
    await app.ready();

    aliceCookies = cookiesOf(await register(alice, alicePassword));
    bobCookies = cookiesOf(await register(bob, 'bob-password-01'));
  });

  afterAll(async () => {
    await pool.query('delete from users where username = any($1)', [[alice, bob]]);
    await app.close();
    await pool.end();
  });

  it('exposes /healthz without auth', async () => {
    const res = await app.inject({ method: 'GET', url: '/healthz' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ ok: true });
  });

  it('sets no-store and security headers', async () => {
    const res = await app.inject({ method: 'GET', url: '/healthz' });
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['strict-transport-security']).toBeDefined();
  });

  it('allows CORS with credentials only from the configured origin', async () => {
    const res = await app.inject({
      method: 'OPTIONS',
      url: '/api/vault',
      headers: { origin: 'https://vault.example.com', 'access-control-request-method': 'GET' },
    });
    expect(res.headers['access-control-allow-origin']).toBe('https://vault.example.com');
    expect(res.headers['access-control-allow-credentials']).toBe('true');
  });

  describe('registration', () => {
    it('creates an account and starts a session', async () => {
      const name = `carol-${suffix}`;
      const res = await register(name, 'carol-password-1');
      expect(res.statusCode).toBe(201);
      expect(res.json()).toEqual({ authenticated: true, username: name });
      expect(res.cookies[0]?.httpOnly).toBe(true);
      expect(res.cookies[0]?.sameSite).toBe('Lax');
      await pool.query('delete from users where username = $1', [name]);
    });

    it('rejects a duplicate username', async () => {
      expect((await register(alice, 'another-password-1')).statusCode).toBe(409);
    });

    it('rejects a too-short password', async () => {
      expect((await register(`short-${suffix}`, 'short')).statusCode).toBe(400);
    });

    it('rejects an invalid username shape', async () => {
      expect((await register('no spaces allowed', 'long-enough-password')).statusCode).toBe(400);
    });

    it('can be closed by configuration', async () => {
      const closed = await buildApp({ ...baseConfig, registrationEnabled: false }, pool);
      await closed.ready();
      try {
        const res = await closed.inject({
          method: 'POST',
          url: '/api/auth/register',
          payload: { username: `dave-${suffix}`, password: 'dave-password-01' },
        });
        expect(res.statusCode).toBe(403);
      } finally {
        await closed.close();
      }
    });

    it('restricts registration to the allowlist when configured', async () => {
      const allowedName = `eve-${suffix}`;
      const limited = await buildApp({ ...baseConfig, allowedUsers: [allowedName] }, pool);
      await limited.ready();
      try {
        const stranger = await limited.inject({
          method: 'POST',
          url: '/api/auth/register',
          payload: { username: `stranger-${suffix}`, password: 'stranger-password-1' },
        });
        expect(stranger.statusCode).toBe(403);

        const allowed = await limited.inject({
          method: 'POST',
          url: '/api/auth/register',
          payload: { username: allowedName, password: 'eve-password-01' },
        });
        expect(allowed.statusCode).toBe(201);
        await pool.query('delete from users where username = $1', [allowedName]);
      } finally {
        await limited.close();
      }
    });
  });

  describe('login', () => {
    it('rejects a wrong password and an unknown user alike', async () => {
      expect((await login(alice, 'nope')).statusCode).toBe(401);
      expect((await login(`ghost-${suffix}`, 'nope')).statusCode).toBe(401);
    });

    it('accepts the right credentials and is case-insensitive on the username', async () => {
      expect((await login(alice, alicePassword)).statusCode).toBe(200);
      expect((await login(alice.toUpperCase(), alicePassword)).statusCode).toBe(200);
    });

    it('reports the session and clears it on logout', async () => {
      const session = await app.inject({
        method: 'GET',
        url: '/api/auth/session',
        ...authAs(aliceCookies),
      });
      expect(session.json()).toEqual({ authenticated: true, username: alice });

      const anonymous = await app.inject({ method: 'GET', url: '/api/auth/session' });
      expect(anonymous.json()).toEqual({ authenticated: false });

      const logout = await app.inject({
        method: 'POST',
        url: '/api/auth/logout',
        ...authAs(aliceCookies),
      });
      expect(logout.cookies[0]?.value).toBe('');
    });

    it('rejects a tampered cookie', async () => {
      const tampered = { vault_session: `${aliceCookies.vault_session}x` };
      const res = await app.inject({ method: 'GET', url: '/api/vault', cookies: tampered });
      expect(res.statusCode).toBe(401);
    });
  });

  describe('vault isolation', () => {
    const record = {
      v: 1,
      wrappedKey: { nonce: 'n1', ct: 'c1' },
      payload: { nonce: 'n2', ct: 'c2' },
    };

    it('rejects requests without a session', async () => {
      expect((await app.inject({ method: 'GET', url: '/api/vault' })).statusCode).toBe(401);
    });

    it('keeps each user to their own records', async () => {
      const stored = await app.inject({
        method: 'PUT',
        url: '/api/vault/shared-id',
        ...authAs(aliceCookies),
        payload: record,
      });
      expect(stored.statusCode).toBe(200);

      const aliceList = await app.inject({
        method: 'GET',
        url: '/api/vault/',
        cookies: aliceCookies,
      });
      expect(bodyOf<ListBody>(aliceList).records).toHaveLength(1);

      const bobList = await app.inject({ method: 'GET', url: '/api/vault/', cookies: bobCookies });
      expect(bodyOf<ListBody>(bobList).records).toHaveLength(0);

      // same id, different owner: bob must not see or overwrite alice's record
      const bobRead = await app.inject({
        method: 'GET',
        url: '/api/vault/shared-id',
        ...authAs(bobCookies),
      });
      expect(bobRead.statusCode).toBe(404);

      const bobDelete = await app.inject({
        method: 'DELETE',
        url: '/api/vault/shared-id',
        ...authAs(bobCookies),
      });
      expect(bobDelete.statusCode).toBe(204);
      const stillThere = await app.inject({
        method: 'GET',
        url: '/api/vault/shared-id',
        ...authAs(aliceCookies),
      });
      expect(stillThere.statusCode).toBe(200);
    });

    it('validates ids and bodies', async () => {
      const badId = await app.inject({
        method: 'GET',
        url: '/api/vault/bad%20id!',
        ...authAs(aliceCookies),
      });
      expect(badId.statusCode).toBe(400);

      const badBody = await app.inject({
        method: 'PUT',
        url: '/api/vault/abc',
        ...authAs(aliceCookies),
        payload: { v: 1, wrappedKey: { nonce: 'n' } },
      });
      expect(badBody.statusCode).toBe(400);
    });

    it('rotates the master key atomically through /rewrap', async () => {
      await app.inject({
        method: 'PUT',
        url: '/api/vault/rewrap-me',
        ...authAs(aliceCookies),
        payload: record,
      });

      const ok = await app.inject({
        method: 'POST',
        url: '/api/vault/rewrap',
        ...authAs(aliceCookies),
        payload: {
          records: [
            { id: 'shared-id', wrappedKey: { nonce: 'new-nonce', ct: 'new-ct' } },
            { id: 'rewrap-me', wrappedKey: { nonce: 'new-nonce-2', ct: 'new-ct-2' } },
          ],
          meta: { kdf: { algo: 'argon2id', salt: 'new-salt' }, verifier: 'new-verifier' },
        },
      });
      expect(ok.statusCode).toBe(200);
      expect(ok.json()).toEqual({ updated: 2 });

      const rotated = await app.inject({
        method: 'GET',
        url: '/api/vault/shared-id',
        ...authAs(aliceCookies),
      });
      expect(bodyOf<RecordBody>(rotated).wrappedKey).toEqual({ nonce: 'new-nonce', ct: 'new-ct' });

      const meta = await app.inject({
        method: 'GET',
        url: '/api/vault/_meta',
        cookies: aliceCookies,
      });
      expect(bodyOf<MetaBody>(meta).verifier).toBe('new-verifier');
    });

    it('rolls the whole rewrap back when one record is missing', async () => {
      const before = await app.inject({
        method: 'GET',
        url: '/api/vault/shared-id',
        ...authAs(aliceCookies),
      });

      const failed = await app.inject({
        method: 'POST',
        url: '/api/vault/rewrap',
        ...authAs(aliceCookies),
        payload: {
          records: [
            { id: 'shared-id', wrappedKey: { nonce: 'rolled-back', ct: 'rolled-back' } },
            { id: 'does-not-exist', wrappedKey: { nonce: 'x', ct: 'y' } },
          ],
          meta: { kdf: { algo: 'argon2id' }, verifier: 'rolled-back' },
        },
      });
      expect(failed.statusCode).toBe(409);
      // a client error, not a leaked database message
      expect(failed.json()).toEqual({ error: 'record not found' });

      const after = await app.inject({
        method: 'GET',
        url: '/api/vault/shared-id',
        ...authAs(aliceCookies),
      });
      expect(bodyOf<RecordBody>(after).wrappedKey).toEqual(bodyOf<RecordBody>(before).wrappedKey);

      const meta = await app.inject({
        method: 'GET',
        url: '/api/vault/_meta',
        cookies: aliceCookies,
      });
      expect(bodyOf<MetaBody>(meta).verifier).not.toBe('rolled-back');
    });

    it('replaces the whole vault from an import', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/vault/import',
        ...authAs(bobCookies),
        payload: {
          meta: { kdf: { algo: 'argon2id', salt: 'imported' }, verifier: 'imported' },
          records: [
            {
              id: 'imported-1',
              v: 1,
              wrappedKey: { nonce: 'n1', ct: 'c1' },
              payload: { nonce: 'n2', ct: 'c2' },
            },
            {
              id: 'imported-2',
              v: 1,
              wrappedKey: { nonce: 'n3', ct: 'c3' },
              payload: { nonce: 'n4', ct: 'c4' },
            },
          ],
        },
      });
      expect(res.statusCode).toBe(200);
      expect(res.json()).toEqual({ imported: 2 });

      const list = await app.inject({ method: 'GET', url: '/api/vault/', cookies: bobCookies });
      const ids = bodyOf<ListBody>(list)
        .records.map((item) => item.id)
        .sort((a, b) => a.localeCompare(b));
      expect(ids).toEqual(['imported-1', 'imported-2']);

      const meta = await app.inject({
        method: 'GET',
        url: '/api/vault/_meta',
        cookies: bobCookies,
      });
      expect(bodyOf<MetaBody>(meta).verifier).toBe('imported');
    });

    it('rolls the import back when a record id repeats', async () => {
      const before = await app.inject({ method: 'GET', url: '/api/vault/', cookies: bobCookies });

      const res = await app.inject({
        method: 'POST',
        url: '/api/vault/import',
        ...authAs(bobCookies),
        payload: {
          meta: { kdf: { algo: 'argon2id' }, verifier: 'should-not-apply' },
          records: [
            {
              id: 'duplicate',
              v: 1,
              wrappedKey: { nonce: 'n', ct: 'c' },
              payload: { nonce: 'n', ct: 'c' },
            },
            {
              id: 'duplicate',
              v: 1,
              wrappedKey: { nonce: 'n', ct: 'c' },
              payload: { nonce: 'n', ct: 'c' },
            },
          ],
        },
      });
      expect(res.statusCode).toBe(409);
      // the unique-violation text must not reach the client
      expect(res.json()).toEqual({ error: 'duplicate record id' });

      const after = await app.inject({ method: 'GET', url: '/api/vault/', cookies: bobCookies });
      expect(bodyOf<ListBody>(after).records).toHaveLength(bodyOf<ListBody>(before).records.length);

      const meta = await app.inject({
        method: 'GET',
        url: '/api/vault/_meta',
        cookies: bobCookies,
      });
      expect(bodyOf<MetaBody>(meta).verifier).not.toBe('should-not-apply');
    });
  });

  describe('service password change', () => {
    it('rotates the password and invalidates the old session', async () => {
      const name = `erin-${suffix}`;
      const registered = await register(name, 'erin-password-01');
      const cookies = cookiesOf(registered);

      const wrongCurrent = await app.inject({
        method: 'POST',
        url: '/api/auth/password',
        ...authAs(cookies),
        payload: { currentPassword: 'nope', newPassword: 'erin-password-02' },
      });
      expect(wrongCurrent.statusCode).toBe(401);

      const changed = await app.inject({
        method: 'POST',
        url: '/api/auth/password',
        ...authAs(cookies),
        payload: { currentPassword: 'erin-password-01', newPassword: 'erin-password-02' },
      });
      expect(changed.statusCode).toBe(200);

      // the response carries a fresh cookie, the old one is dead
      expect((await login(name, 'erin-password-01')).statusCode).toBe(401);
      expect((await login(name, 'erin-password-02')).statusCode).toBe(200);
      expect((await app.inject({ method: 'GET', url: '/api/vault', cookies })).statusCode).toBe(
        401,
      );
      expect(
        (
          await app.inject({
            method: 'GET',
            url: '/api/vault',
            ...authAs(cookiesOf(changed)),
          })
        ).statusCode,
      ).toBe(200);

      await pool.query('delete from users where username = $1', [name]);
    });

    it('requires a session', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/auth/password',
        payload: { currentPassword: 'a', newPassword: 'b' },
      });
      expect(res.statusCode).toBe(401);
    });
  });

  describe('adversarial probes', () => {
    it('routes /_meta to the meta endpoint, not to a record id', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/vault/_meta',
        ...authAs(aliceCookies),
      });
      expect(res.statusCode).toBe(200);
      expect(res.json()).toHaveProperty('verifier');
      expect(res.json()).not.toHaveProperty('id');
    });

    it('rejects ids that are not opaque tokens', async () => {
      const injection = encodeURIComponent("1' OR '1'='1");
      const res = await app.inject({
        method: 'GET',
        url: `/api/vault/${injection}`,
        ...authAs(aliceCookies),
      });
      expect(res.statusCode).toBe(400);
    });

    it('rejects a body larger than the configured limit', async () => {
      const oversized = 'x'.repeat(baseConfig.maxBodyBytes + 1024);
      const res = await app.inject({
        method: 'PUT',
        url: '/api/vault/oversized',
        ...authAs(aliceCookies),
        payload: {
          v: 1,
          wrappedKey: { nonce: 'n', ct: oversized },
          payload: { nonce: 'n', ct: 'c' },
        },
      });
      expect(res.statusCode).toBe(413);
    });

    it('stores exactly the opaque blob it was handed', async () => {
      const body = {
        v: 1,
        wrappedKey: { nonce: 'NONCE-1', ct: 'CT-1' },
        payload: { nonce: 'NONCE-2', ct: 'CT-2' },
      };
      await app.inject({
        method: 'PUT',
        url: '/api/vault/raw-check',
        ...authAs(aliceCookies),
        payload: body,
      });

      const { rows } = await pool.query<{ body: unknown }>(
        `select r.body from vault_records r
         join users u on u.id = r.user_id
         where u.username = $1 and r.id = $2`,
        [alice, 'raw-check'],
      );
      expect(rows[0]?.body).toEqual(body);
    });

    it('accepts a backup larger than the global body limit', async () => {
      // a real restore carries every record at once, so the small global cap must
      // not apply to the bulk routes
      const oversizedForGlobal = 'A'.repeat(baseConfig.maxBodyBytes + 4096);
      const res = await app.inject({
        method: 'POST',
        url: '/api/vault/import',
        ...authAs(bobCookies),
        payload: {
          meta: { kdf: { algo: 'argon2id', salt: 'big' }, verifier: 'big' },
          records: [
            {
              id: 'big-1',
              v: 1,
              wrappedKey: { nonce: 'n', ct: 'c' },
              payload: { nonce: 'n', ct: oversizedForGlobal },
            },
          ],
        },
      });

      expect(res.statusCode).toBe(200);
      expect(res.json()).toEqual({ imported: 1 });
    });

    it('rejects a state-changing request without the csrf header', async () => {
      const res = await app.inject({
        method: 'PUT',
        url: '/api/vault/csrf-probe',
        cookies: aliceCookies,
        payload: {
          v: 1,
          wrappedKey: { nonce: 'n', ct: 'c' },
          payload: { nonce: 'n', ct: 'c' },
        },
      });
      expect(res.statusCode).toBe(403);
    });
  });

  describe('resource caps', () => {
    const record = {
      v: 1,
      wrappedKey: { nonce: 'n', ct: 'c' },
      payload: { nonce: 'n', ct: 'c' },
    };

    function registerBody(username: string) {
      return { username, password: 'cap-password-01' };
    }

    it('stops registering once the account cap is reached', async () => {
      const { rows } = await pool.query<{ count: string }>(
        'select count(*)::text as count from users',
      );
      const current = Number(rows[0]?.count ?? '0');

      const full = await buildApp({ ...baseConfig, maxUsers: current }, pool);
      await full.ready();
      try {
        const res = await full.inject({
          method: 'POST',
          url: '/api/auth/register',
          payload: registerBody(`full-${suffix}`),
        });
        expect(res.statusCode).toBe(403);
        expect(res.json()).toEqual({ error: 'registration is full' });
      } finally {
        await full.close();
      }

      const room = await buildApp({ ...baseConfig, maxUsers: current + 1 }, pool);
      await room.ready();
      const name = `room-${suffix}`;
      try {
        const res = await room.inject({
          method: 'POST',
          url: '/api/auth/register',
          payload: registerBody(name),
        });
        expect(res.statusCode).toBe(201);
      } finally {
        await pool.query('delete from users where username = $1', [name]);
        await room.close();
      }
    });

    it('caps new records but still allows updating an existing one', async () => {
      const capped = await buildApp({ ...baseConfig, maxRecords: 1 }, pool);
      await capped.ready();
      const name = `capped-${suffix}`;
      try {
        const registered = await capped.inject({
          method: 'POST',
          url: '/api/auth/register',
          payload: registerBody(name),
        });
        expect(registered.statusCode).toBe(201);
        const { cookies, headers } = authAs(cookiesOf(registered));

        const first = await capped.inject({
          method: 'PUT',
          url: '/api/vault/first',
          cookies,
          headers,
          payload: record,
        });
        expect(first.statusCode).toBe(200);

        const second = await capped.inject({
          method: 'PUT',
          url: '/api/vault/second',
          cookies,
          headers,
          payload: record,
        });
        expect(second.statusCode).toBe(403);
        expect(second.json()).toEqual({ error: 'record limit reached' });

        // editing an existing record never grows the vault
        const update = await capped.inject({
          method: 'PUT',
          url: '/api/vault/first',
          cookies,
          headers,
          payload: { ...record, payload: { nonce: 'n2', ct: 'c2' } },
        });
        expect(update.statusCode).toBe(200);

        // import replaces the vault, so the incoming list is the whole new total
        const tooBig = await capped.inject({
          method: 'POST',
          url: '/api/vault/import',
          cookies,
          headers,
          payload: {
            meta: { kdf: { algo: 'argon2id' }, verifier: 'x' },
            records: [
              {
                id: 'a',
                v: 1,
                wrappedKey: { nonce: 'n', ct: 'c' },
                payload: { nonce: 'n', ct: 'c' },
              },
              {
                id: 'b',
                v: 1,
                wrappedKey: { nonce: 'n', ct: 'c' },
                payload: { nonce: 'n', ct: 'c' },
              },
            ],
          },
        });
        expect(tooBig.statusCode).toBe(403);
      } finally {
        await pool.query('delete from users where username = $1', [name]);
        await capped.close();
      }
    });
  });
});

describe('guards that need no database', () => {
  async function appWith(config: Config) {
    const app = await buildApp(config, {} as Pool);
    await app.ready();
    return app;
  }

  it('rejects a write without the x-csrf-token header', async () => {
    const app = await appWith(baseConfig);
    try {
      const res = await app.inject({
        method: 'PUT',
        url: '/api/vault/anything',
        cookies: { vault_session: 'x', vault_csrf: 'tok' },
        payload: {
          v: 1,
          wrappedKey: { nonce: 'n', ct: 'c' },
          payload: { nonce: 'n', ct: 'c' },
        },
      });
      expect(res.statusCode).toBe(403);
    } finally {
      await app.close();
    }
  });

  it('passes the csrf guard and falls through to session auth', async () => {
    const app = await appWith(baseConfig);
    try {
      const res = await app.inject({
        method: 'PUT',
        url: '/api/vault/anything',
        cookies: { vault_session: 'x', vault_csrf: 'tok' },
        headers: { 'x-csrf-token': 'tok' },
        payload: {
          v: 1,
          wrappedKey: { nonce: 'n', ct: 'c' },
          payload: { nonce: 'n', ct: 'c' },
        },
      });
      expect(res.statusCode).toBe(401);
    } finally {
      await app.close();
    }
  });

  it('rejects a username outside the allowlist before touching the database', async () => {
    const app = await appWith({ ...baseConfig, allowedUsers: ['alice'] });
    try {
      const res = await app.inject({
        method: 'POST',
        url: '/api/auth/register',
        payload: { username: 'stranger', password: 'long-enough-password' },
      });
      expect(res.statusCode).toBe(403);
      expect(res.json()).toEqual({ error: 'registration is invite-only' });
    } finally {
      await app.close();
    }
  });

  it('requires a session for the breach check', async () => {
    const app = await appWith(baseConfig);
    try {
      const res = await app.inject({ method: 'GET', url: '/api/check-password?prefix=ABCDE' });
      expect(res.statusCode).toBe(401);
    } finally {
      await app.close();
    }
  });
});
