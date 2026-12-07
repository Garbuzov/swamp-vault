import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Pool } from 'pg';
import { createPool, runMigrations } from './db.ts';
import { getOrCreateSessionSecret } from './settings.ts';

// Requires a reachable postgres: set TEST_DATABASE_URL (see server/README.md).
const databaseUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)('session secret against a real postgres', () => {
  let pool: Pool;

  beforeAll(async () => {
    pool = createPool(databaseUrl ?? '');
    await runMigrations(pool);
    await pool.query("delete from app_settings where key = 'session_secret'");
  });

  afterAll(async () => {
    await pool.end();
  });

  it('generates a random key once and then returns the same key', async () => {
    const first = await getOrCreateSessionSecret(pool);
    const second = await getOrCreateSessionSecret(pool);

    expect(first).toMatch(/^[0-9a-f]{64}$/);
    expect(second).toBe(first);

    const { rows } = await pool.query<{ value: string }>(
      "select value from app_settings where key = 'session_secret'",
    );
    expect(rows[0]?.value).toBe(first);
  });
});
