import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Pool } from 'pg';
import { createPool, runMigrations } from './db.ts';
import * as repo from './repo.ts';
import { createUser, hashPassword } from './users.ts';

// Requires a reachable postgres: set TEST_DATABASE_URL (see server/README.md).
const databaseUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)('repo against a real postgres', () => {
  let pool: Pool;
  let userId: string;
  const username = `repo-${Date.now().toString(36)}`;
  const id = 'integration-test-record';

  beforeAll(async () => {
    pool = createPool(databaseUrl ?? '');
    await runMigrations(pool);
    const user = await createUser(pool, username, await hashPassword('integration-password'));
    userId = user.id;
  });

  afterAll(async () => {
    // deleting the user cascades to their vault rows
    await pool.query('delete from users where id = $1', [userId]);
    await pool.end();
  });

  it('round-trips an opaque record', async () => {
    const saved = await repo.putRecord(pool, userId, id, {
      v: 1,
      wrappedKey: { nonce: 'nonce-a', ct: 'ct-a' },
      payload: { nonce: 'nonce-b', ct: 'ct-b' },
      updatedAt: new Date().toISOString(),
    });
    expect(saved.wrappedKey.ct).toBe('ct-a');

    const fetched = await repo.getRecord(pool, userId, id);
    expect(fetched?.payload.nonce).toBe('nonce-b');
    expect(fetched?.v).toBe(1);

    const listed = await repo.listRecords(pool, userId);
    expect(listed.some((record) => record.id === id)).toBe(true);

    await repo.deleteRecord(pool, userId, id);
    expect(await repo.getRecord(pool, userId, id)).toBeNull();
  });

  it('counts only the records that belong to one user', async () => {
    await repo.putRecord(pool, userId, 'count-a', {
      v: 1,
      wrappedKey: { nonce: 'n', ct: 'c' },
      payload: { nonce: 'n', ct: 'c' },
    });
    await repo.putRecord(pool, userId, 'count-b', {
      v: 1,
      wrappedKey: { nonce: 'n', ct: 'c' },
      payload: { nonce: 'n', ct: 'c' },
    });
    expect(await repo.countRecords(pool, userId)).toBe(2);

    const other = await createUser(
      pool,
      `repo-other-${Date.now().toString(36)}`,
      await hashPassword('integration-password'),
    );
    try {
      expect(await repo.countRecords(pool, other.id)).toBe(0);
    } finally {
      await pool.query('delete from users where id = $1', [other.id]);
    }
  });

  it('stores and reads vault meta', async () => {
    const saved = await repo.putMeta(pool, userId, {
      kdf: { algo: 'argon2id', salt: 's' },
      verifier: 'v',
    });
    expect(saved.verifier).toBe('v');

    const fetched = await repo.getMeta(pool, userId);
    expect(fetched?.kdf).toEqual({ algo: 'argon2id', salt: 's' });
  });

  it('rewraps every record and the meta in one transaction', async () => {
    // the first test deletes the record it created, so put both back
    await repo.putRecord(pool, userId, id, {
      v: 1,
      wrappedKey: { nonce: 'a', ct: 'a' },
      payload: { nonce: 'p', ct: 'p' },
    });
    await repo.putRecord(pool, userId, 'one', {
      v: 1,
      wrappedKey: { nonce: 'a', ct: 'a' },
      payload: { nonce: 'p', ct: 'p' },
    });

    const updated = await repo.rewrapVault(
      pool,
      userId,
      [
        { id, wrappedKey: { nonce: 'n-new', ct: 'c-new' } },
        { id: 'one', wrappedKey: { nonce: 'n-new-2', ct: 'c-new-2' } },
      ],
      { kdf: { algo: 'argon2id', salt: 'rotated' }, verifier: 'rotated' },
    );

    expect(updated).toBe(2);
    expect((await repo.getRecord(pool, userId, id))?.wrappedKey.ct).toBe('c-new');
    expect((await repo.getRecord(pool, userId, 'one'))?.wrappedKey.ct).toBe('c-new-2');
    expect((await repo.getMeta(pool, userId))?.verifier).toBe('rotated');
  });

  it('rolls the rewrap back when a record is missing', async () => {
    const before = await repo.getRecord(pool, userId, id);

    await expect(
      repo.rewrapVault(
        pool,
        userId,
        [
          { id, wrappedKey: { nonce: 'rolled-back', ct: 'rolled-back' } },
          { id: 'missing-record', wrappedKey: { nonce: 'x', ct: 'y' } },
        ],
        { kdf: { algo: 'argon2id' }, verifier: 'rolled-back' },
      ),
    ).rejects.toThrow(/missing-record/);

    expect((await repo.getRecord(pool, userId, id))?.wrappedKey).toEqual(before?.wrappedKey);
    expect(await getMetaVerifier(pool, userId)).not.toBe('rolled-back');
  });
});

async function getMetaVerifier(pool: Pool, userId: string): Promise<string | undefined> {
  return (await repo.getMeta(pool, userId))?.verifier;
}
