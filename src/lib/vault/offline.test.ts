import { describe, expect, it } from 'vitest';
import { createBackup } from '@/lib/crypto/backup';
import { generateKdfParams } from '@/lib/crypto/kdf';
import { createRecord, createVaultMeta } from '@/lib/crypto/record';
import { openBackup } from './offline';

const PASSWORD = 'correct horse battery staple';
// Low-cost KDF so the test stays fast; the DoS bounds live in backup.test.ts.
const kdf = generateKdfParams(1024, 1, 1, 32);

describe('offline backup open', () => {
  it('decrypts every record with the right password', async () => {
    const { meta, masterKey } = await createVaultMeta(PASSWORD, kdf);
    const github = await createRecord(masterKey, {
      type: 'password',
      name: 'GitHub',
      username: 'frog',
      password: 'ribbit',
    });
    const note = await createRecord(masterKey, { type: 'note', name: 'Seed', notes: 'a3f9 9cQ1' });
    const backup = await createBackup(meta, [github, note]);

    const result = await openBackup(backup, PASSWORD);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.failed).toEqual([]);
    expect(result.entries).toHaveLength(2);
    expect(result.entries[0]).toMatchObject({
      type: 'password',
      name: 'GitHub',
      username: 'frog',
      password: 'ribbit',
    });
    expect(result.entries[1]).toMatchObject({ type: 'note', name: 'Seed', notes: 'a3f9 9cQ1' });
  });

  it('reports a wrong password without returning any plaintext', async () => {
    const { meta, masterKey } = await createVaultMeta(PASSWORD, kdf);
    const record = await createRecord(masterKey, { type: 'note', name: 'x' });
    const backup = await createBackup(meta, [record]);

    const result = await openBackup(backup, 'not the password');

    expect(result).toEqual({ ok: false, reason: 'password' });
  });

  it('reports a corrupted record instead of aborting the list', async () => {
    const { meta, masterKey } = await createVaultMeta(PASSWORD, kdf);
    const good = await createRecord(masterKey, { type: 'note', name: 'good' });
    // The wrappedKey is bound to the original id, so a changed id fails the
    // AES-GCM auth during unwrap — the same failure a bitflip would cause.
    const corrupted = { ...good, id: 'corrupted' };
    const backup = await createBackup(meta, [good, corrupted]);

    const result = await openBackup(backup, PASSWORD);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.entries).toHaveLength(1);
    expect(result.entries[0].name).toBe('good');
    expect(result.failed).toEqual(['corrupted']);
  });
});
