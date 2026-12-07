import { randomBytes } from 'node:crypto';
import type { Pool } from 'pg';

const SESSION_SECRET_KEY = 'session_secret';

/**
 * Returns a stable session signing secret. The first boot generates one and
 * stores it in the database, so it survives container recreation and does not
 * depend on the bootstrap password (which may be rotated). A SESSION_SECRET env
 * override bypasses this entirely — see config.ts.
 */
export async function getOrCreateSessionSecret(pool: Pool): Promise<string> {
  const { rows } = await pool.query<{ value: string }>(
    'select value from app_settings where key = $1',
    [SESSION_SECRET_KEY],
  );
  const existing = rows[0]?.value;
  if (existing) return existing;

  const generated = randomBytes(32).toString('hex');
  // on conflict do nothing: if two processes race on first boot, only one write
  // wins; the re-read below returns the winner so every caller agrees on one key
  await pool.query(
    'insert into app_settings (key, value) values ($1, $2) on conflict (key) do nothing',
    [SESSION_SECRET_KEY, generated],
  );
  const { rows: stored } = await pool.query<{ value: string }>(
    'select value from app_settings where key = $1',
    [SESSION_SECRET_KEY],
  );
  return stored[0]?.value ?? generated;
}
