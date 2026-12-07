import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import type { Pool } from 'pg';

const KEY_LENGTH = 32;
const HASH_ALGO = 'scrypt';

// scrypt cost parameters, encoded in the stored hash so they can be raised later
// without breaking existing rows. N=2^17 with r=8 needs 128 MiB, so maxmem is set
// with headroom.
const SCRYPT_N = 131072;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_MAXMEM = 256 * 1024 * 1024;

interface ScryptParams {
  N: number;
  r: number;
  p: number;
  maxmem: number;
}

function derive(
  password: string,
  salt: Buffer,
  keylen: number,
  params: ScryptParams,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, keylen, params, (error, derivedKey) => {
      if (error) reject(error);
      else resolve(derivedKey);
    });
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const derived = await derive(password.normalize('NFKC'), salt, KEY_LENGTH, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
    maxmem: SCRYPT_MAXMEM,
  });
  return `${HASH_ALGO}$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt.toString('base64url')}$${derived.toString('base64url')}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split('$');
  if (parts.length !== 6 || parts[0] !== HASH_ALGO) return false;

  const N = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  const salt = Buffer.from(parts[4] as string, 'base64url');
  const expected = Buffer.from(parts[5] as string, 'base64url');

  if (!Number.isInteger(N) || !Number.isInteger(r) || !Number.isInteger(p)) return false;
  if (N < 2 || N > 1 << 21 || r < 1 || r > 32 || p < 1 || p > 32) return false;

  const derived = await derive(password.normalize('NFKC'), salt, expected.length, {
    N,
    r,
    p,
    maxmem: SCRYPT_MAXMEM,
  });
  return derived.length === expected.length && timingSafeEqual(derived, expected);
}

export type UserRow = {
  id: string;
  username: string;
  password_hash: string;
  session_epoch: string;
};

export interface PublicUser {
  id: string;
  username: string;
}

export function normalizeUsername(username: string): string {
  return username.trim().toLowerCase();
}

/** Registration is open to everyone when no allowlist is configured. */
export function isUsernameAllowed(username: string, allowedUsers: string[]): boolean {
  return allowedUsers.length === 0 || allowedUsers.includes(normalizeUsername(username));
}

/** Postgres unique_violation (23505), e.g. two registrations racing on one username. */
export function isUniqueViolation(cause: unknown): boolean {
  return (
    typeof cause === 'object' &&
    cause !== null &&
    'code' in cause &&
    (cause as { code?: unknown }).code === '23505'
  );
}

export async function countUsers(pool: Pool): Promise<number> {
  const { rows } = await pool.query<{ count: string }>('select count(*)::text as count from users');
  return Number(rows[0]?.count ?? '0');
}

export async function findUserByUsername(pool: Pool, username: string): Promise<UserRow | null> {
  const { rows } = await pool.query<UserRow>(
    'select id, username, password_hash, session_epoch from users where username = $1',
    [normalizeUsername(username)],
  );
  return rows[0] ?? null;
}

export async function findUserById(pool: Pool, id: string): Promise<UserRow | null> {
  const { rows } = await pool.query<UserRow>(
    'select id, username, password_hash, session_epoch from users where id = $1',
    [id],
  );
  return rows[0] ?? null;
}

export async function createUser(
  pool: Pool,
  username: string,
  passwordHash: string,
): Promise<PublicUser> {
  const id = randomBytes(12).toString('base64url');
  const { rows } = await pool.query<{ id: string; username: string }>(
    'insert into users (id, username, password_hash) values ($1, $2, $3) returning id, username',
    [id, normalizeUsername(username), passwordHash],
  );
  const row = rows[0];
  if (!row) throw new Error('insert returned no user');
  return row;
}

/** Bumps session_epoch, which invalidates every session issued before the change. */
export async function updatePassword(
  pool: Pool,
  userId: string,
  passwordHash: string,
): Promise<void> {
  await pool.query(
    `update users
     set password_hash = $2, session_epoch = (session_epoch::bigint + 1)::text
     where id = $1`,
    [userId, passwordHash],
  );
}

export async function sessionEpoch(pool: Pool, userId: string): Promise<string | null> {
  const { rows } = await pool.query<{ session_epoch: string }>(
    'select session_epoch from users where id = $1',
    [userId],
  );
  return rows[0]?.session_epoch ?? null;
}

/** Deletes the user; vault_meta and vault_records cascade via the FK. */
export async function deleteUser(pool: Pool, userId: string): Promise<void> {
  await pool.query('delete from users where id = $1', [userId]);
}
