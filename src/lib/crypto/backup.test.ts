import { describe, expect, it } from 'vitest';
import {
  BACKUP_FORMAT,
  BACKUP_VERSION,
  createBackup,
  parseBackup,
  serializeBackup,
} from './backup';
import type { KdfParams, VaultMeta, VaultRecord } from './types';

const meta: VaultMeta = {
  kdf: {
    algo: 'argon2id',
    salt: 'c2FsdA',
    memory: 65_536,
    iterations: 3,
    parallelism: 1,
    hashLength: 32,
  },
  verifier: 'dmVyaWZpZXI',
};

const record: VaultRecord = {
  id: 'abc',
  v: 1,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  wrappedKey: { nonce: 'bg', ct: 'Y3Q' },
  payload: { nonce: 'bg', ct: 'Y3Q' },
};

describe('vault backup', () => {
  it('round-trips through serialise and parse', async () => {
    const backup = await createBackup(meta, [record], new Date('2026-02-02T00:00:00.000Z'));
    const restored = await parseBackup(serializeBackup(backup));

    expect(restored.format).toBe(BACKUP_FORMAT);
    expect(restored.version).toBe(BACKUP_VERSION);
    expect(restored.exportedAt).toBe('2026-02-02T00:00:00.000Z');
    expect(restored.checksum).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(restored.meta).toEqual(meta);
    expect(restored.records).toEqual([record]);
  });

  it('accepts a backup with no records', async () => {
    const restored = await parseBackup(serializeBackup(await createBackup(meta, [])));
    expect(restored.records).toEqual([]);
  });

  it('is stable across key reordering', async () => {
    const backup = await createBackup(meta, [record]);
    // JSON key order differs, but the canonical form must still verify
    const reordered = JSON.stringify({
      records: backup.records,
      checksum: backup.checksum,
      version: backup.version,
      exportedAt: backup.exportedAt,
      format: backup.format,
      meta: backup.meta,
    });
    await expect(parseBackup(reordered)).resolves.toEqual(backup);
  });

  it('rejects files that are not backups', async () => {
    await expect(parseBackup('not json at all')).rejects.toThrow(/valid JSON/);
    await expect(parseBackup('[]')).rejects.toThrow(/must be an object/);
    await expect(parseBackup(JSON.stringify({ format: 'something-else' }))).rejects.toThrow(
      /not a Swamp Vault backup/,
    );
  });

  it('rejects an unsupported version', async () => {
    const backup = { ...(await createBackup(meta, [])), version: 99 };
    await expect(parseBackup(JSON.stringify(backup))).rejects.toThrow(/unsupported backup version/);

    const futureV2 = { ...(await createBackup(meta, [])), version: 2 };
    await expect(parseBackup(JSON.stringify(futureV2))).rejects.toThrow(
      /unsupported backup version/,
    );
  });

  it('rejects an unknown KDF algorithm', async () => {
    const backup = await createBackup(meta, []);
    const broken = { ...backup, meta: { ...meta, kdf: { ...meta.kdf, algo: 'pbkdf2' } } };
    await expect(parseBackup(JSON.stringify(broken))).rejects.toThrow(/unsupported kdf algorithm/);
  });

  it('rejects malformed meta and records', async () => {
    const backup = await createBackup(meta, []);
    await expect(
      parseBackup(JSON.stringify({ ...backup, meta: { kdf: meta.kdf } })),
    ).rejects.toThrow(/meta\.verifier/);

    const kdfWithoutSalt = {
      ...backup,
      meta: { verifier: meta.verifier, kdf: { ...meta.kdf, salt: '' } },
    };
    await expect(parseBackup(JSON.stringify(kdfWithoutSalt))).rejects.toThrow(/meta\.kdf\.salt/);

    await expect(parseBackup(JSON.stringify({ ...backup, records: 'nope' }))).rejects.toThrow(
      /records must be an array/,
    );

    await expect(
      parseBackup(JSON.stringify({ ...backup, records: [{ ...record, payload: undefined }] })),
    ).rejects.toThrow(/records\[0\]\.payload must be an object/);
  });

  it('bounds KDF parameters from an untrusted file', async () => {
    const backup = await createBackup(meta, []);

    const cases: Array<{ patch: Partial<KdfParams>; match: RegExp }> = [
      { patch: { memory: 0 }, match: /meta\.kdf\.memory/ },
      { patch: { memory: 2_000_001 }, match: /meta\.kdf\.memory/ },
      { patch: { memory: 1.5 }, match: /meta\.kdf\.memory/ },
      { patch: { iterations: 0 }, match: /meta\.kdf\.iterations/ },
      { patch: { iterations: 101 }, match: /meta\.kdf\.iterations/ },
      { patch: { parallelism: 0 }, match: /meta\.kdf\.parallelism/ },
      { patch: { parallelism: 33 }, match: /meta\.kdf\.parallelism/ },
      { patch: { hashLength: 8 }, match: /meta\.kdf\.hashLength/ },
      { patch: { hashLength: 128 }, match: /meta\.kdf\.hashLength/ },
    ];

    for (const { patch, match } of cases) {
      const broken = { ...backup, meta: { ...meta, kdf: { ...meta.kdf, ...patch } } };
      await expect(parseBackup(JSON.stringify(broken))).rejects.toThrow(match);
    }
  });

  it('rejects a modified record through the checksum', async () => {
    const backup = await createBackup(meta, [record]);
    const tampered = {
      ...backup,
      records: [{ ...record, payload: { nonce: record.payload.nonce, ct: 'Zm9vYmFy' } }],
    };
    await expect(parseBackup(JSON.stringify(tampered))).rejects.toThrow(/checksum mismatch/);
  });

  it('rejects a modified meta through the checksum', async () => {
    const backup = await createBackup(meta, [record]);
    const tampered = { ...backup, meta: { ...meta, verifier: 'd29uZyB2ZXJpZmllcg' } };
    await expect(parseBackup(JSON.stringify(tampered))).rejects.toThrow(/checksum mismatch/);
  });

  it('requires a well-formed checksum', async () => {
    const backup = await createBackup(meta, []);

    const withoutChecksum: Record<string, unknown> = { ...backup };
    delete withoutChecksum.checksum;
    await expect(parseBackup(JSON.stringify(withoutChecksum))).rejects.toThrow(/checksum/);

    await expect(
      parseBackup(JSON.stringify({ ...backup, checksum: 'not-a-checksum' })),
    ).rejects.toThrow(/checksum/);

    await expect(
      parseBackup(JSON.stringify({ ...backup, checksum: 'sha256:abcd' })),
    ).rejects.toThrow(/checksum/);
  });
});
