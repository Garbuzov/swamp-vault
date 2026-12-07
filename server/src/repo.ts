import type { Pool } from 'pg';

export interface EncryptedBlob {
  nonce: string;
  ct: string;
}

export interface RecordBody {
  v: number;
  wrappedKey: EncryptedBlob;
  payload: EncryptedBlob;
  createdAt?: string;
  updatedAt?: string;
}

export interface StoredRecord {
  id: string;
  v: number;
  wrappedKey: EncryptedBlob;
  payload: EncryptedBlob;
  createdAt: string;
  updatedAt: string;
}

export interface MetaBody {
  kdf: Record<string, unknown>;
  verifier: string;
}

export interface StoredMeta extends MetaBody {
  updatedAt: string;
}

/** A rewrap referenced a record that does not exist; a client error, not a server one. */
export class RecordNotFoundError extends Error {
  constructor(recordId: string) {
    super(`record ${recordId} not found`);
    this.name = 'RecordNotFoundError';
  }
}

// `type` (not `interface`) so the shapes satisfy pg's QueryResultRow index signature.
type RecordRow = {
  id: string;
  body: RecordBody;
  created_at: Date;
  updated_at: Date;
};

type MetaRow = {
  body: MetaBody;
  updated_at: Date;
};

function toStoredRecord(row: RecordRow): StoredRecord {
  return {
    id: row.id,
    v: row.body.v,
    wrappedKey: row.body.wrappedKey,
    payload: row.body.payload,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

export async function listRecords(pool: Pool, userId: string): Promise<StoredRecord[]> {
  const { rows } = await pool.query<RecordRow>(
    `select id, body, created_at, updated_at from vault_records
     where user_id = $1 order by updated_at desc`,
    [userId],
  );
  return rows.map(toStoredRecord);
}

export async function getRecord(
  pool: Pool,
  userId: string,
  id: string,
): Promise<StoredRecord | null> {
  const { rows } = await pool.query<RecordRow>(
    'select id, body, created_at, updated_at from vault_records where user_id = $1 and id = $2',
    [userId, id],
  );
  const row = rows[0];
  return row ? toStoredRecord(row) : null;
}

export async function countRecords(pool: Pool, userId: string): Promise<number> {
  const { rows } = await pool.query<{ count: string }>(
    'select count(*)::text as count from vault_records where user_id = $1',
    [userId],
  );
  return Number(rows[0]?.count ?? '0');
}

export async function putRecord(
  pool: Pool,
  userId: string,
  id: string,
  body: RecordBody,
): Promise<StoredRecord> {
  // timestamps live in columns, never inside the opaque body. The client's clock is
  // the sole authority on edit time (last-write-wins), so the server does not guard
  // against a device writing an older timestamp.
  const opaque = { v: body.v, wrappedKey: body.wrappedKey, payload: body.payload };
  const { rows } = await pool.query<RecordRow>(
    `insert into vault_records (user_id, id, body, created_at, updated_at)
     values ($1, $2, $3::jsonb, coalesce($4::timestamptz, now()), coalesce($5::timestamptz, now()))
     on conflict (user_id, id) do update
       set body = excluded.body,
           updated_at = excluded.updated_at
     returning id, body, created_at, updated_at`,
    [userId, id, JSON.stringify(opaque), body.createdAt ?? null, body.updatedAt ?? null],
  );
  const row = rows[0];
  if (!row) throw new Error('upsert returned no row');
  return toStoredRecord(row);
}

export async function deleteRecord(pool: Pool, userId: string, id: string): Promise<void> {
  await pool.query('delete from vault_records where user_id = $1 and id = $2', [userId, id]);
}

export async function getMeta(pool: Pool, userId: string): Promise<StoredMeta | null> {
  const { rows } = await pool.query<MetaRow>(
    'select body, updated_at from vault_meta where user_id = $1',
    [userId],
  );
  const row = rows[0];
  if (!row) return null;
  return {
    kdf: row.body.kdf,
    verifier: row.body.verifier,
    updatedAt: row.updated_at.toISOString(),
  };
}

export async function putMeta(pool: Pool, userId: string, body: MetaBody): Promise<StoredMeta> {
  const { rows } = await pool.query<MetaRow>(
    `insert into vault_meta (user_id, body, updated_at)
     values ($1, $2::jsonb, now())
     on conflict (user_id) do update
       set body = excluded.body,
           updated_at = excluded.updated_at
     returning body, updated_at`,
    [userId, JSON.stringify(body)],
  );
  const row = rows[0];
  if (!row) throw new Error('upsert returned no row');
  return {
    kdf: row.body.kdf,
    verifier: row.body.verifier,
    updatedAt: row.updated_at.toISOString(),
  };
}

/**
 * Master-password rotation: every record gets a new wrapped DEK and the vault meta
 * gets the new KDF parameters. Both happen in one transaction, because a partial
 * apply would leave records that no password can open.
 */
export async function rewrapVault(
  pool: Pool,
  userId: string,
  records: { id: string; wrappedKey: EncryptedBlob }[],
  meta: MetaBody,
): Promise<number> {
  const client = await pool.connect();
  try {
    await client.query('begin');

    for (const record of records) {
      const result = await client.query(
        `update vault_records
         set body = jsonb_set(body, '{wrappedKey}', $3::jsonb), updated_at = now()
         where user_id = $1 and id = $2`,
        [userId, record.id, JSON.stringify(record.wrappedKey)],
      );
      if (result.rowCount === 0) {
        throw new RecordNotFoundError(record.id);
      }
    }

    await client.query(
      `insert into vault_meta (user_id, body, updated_at)
       values ($1, $2::jsonb, now())
       on conflict (user_id) do update
         set body = excluded.body,
             updated_at = excluded.updated_at`,
      [userId, JSON.stringify(meta)],
    );

    await client.query('commit');
    return records.length;
  } catch (cause) {
    await client.query('rollback');
    throw cause;
  } finally {
    client.release();
  }
}

/**
 * Restores a backup: replaces the user's whole vault in one transaction. Merging two
 * vaults is impossible because they use different master keys, so it is all or nothing.
 */
export async function importVault(
  pool: Pool,
  userId: string,
  records: StoredRecord[],
  meta: MetaBody,
): Promise<number> {
  const client = await pool.connect();
  try {
    await client.query('begin');
    await client.query('delete from vault_records where user_id = $1', [userId]);

    for (const record of records) {
      await client.query(
        `insert into vault_records (user_id, id, body, created_at, updated_at)
         values ($1, $2, $3::jsonb, coalesce($4::timestamptz, now()), coalesce($5::timestamptz, now()))`,
        [
          userId,
          record.id,
          JSON.stringify({ v: record.v, wrappedKey: record.wrappedKey, payload: record.payload }),
          record.createdAt ?? null,
          record.updatedAt ?? null,
        ],
      );
    }

    await client.query(
      `insert into vault_meta (user_id, body, updated_at)
       values ($1, $2::jsonb, now())
       on conflict (user_id) do update
         set body = excluded.body,
             updated_at = excluded.updated_at`,
      [userId, JSON.stringify(meta)],
    );

    await client.query('commit');
    return records.length;
  } catch (cause) {
    await client.query('rollback');
    throw cause;
  } finally {
    client.release();
  }
}
