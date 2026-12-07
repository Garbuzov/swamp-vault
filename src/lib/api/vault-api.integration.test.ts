import { describe, expect, it } from 'vitest';
import {
  createBackup,
  createRecord,
  createVaultMeta,
  generateKdfParams,
  openRecord,
  parseBackup,
  serializeBackup,
  unlockVault,
} from '../crypto/index';
import { createVaultApi } from './vault-api';

// Runs the exact client data path (register -> unlock -> create -> PUT -> list -> open
// -> delete) against a live server. Each run registers its own throwaway account, so it
// can never touch somebody else's vault. Point TEST_API_URL at a test instance.
const apiUrl = process.env.TEST_API_URL;

async function signUp(baseUrl: string, username: string, password: string) {
  const response = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  if (!response.ok) throw new Error(`registration failed with ${response.status}`);

  const setCookies = response.headers.getSetCookie?.() ?? [
    response.headers.get('set-cookie') ?? '',
  ];
  const cookieOf = (name: string) =>
    setCookies
      .map((value) => value.split(';', 1)[0] ?? '')
      .find((pair) => pair.startsWith(`${name}=`)) ?? '';

  const sessionPair = cookieOf('vault_session');
  if (!sessionPair) throw new Error('registration returned no session cookie');
  const csrfPair = cookieOf('vault_csrf');
  if (!csrfPair) throw new Error('registration returned no csrf cookie');
  // the browser sends both cookies; the Node test forwards them manually
  return { cookie: `${sessionPair}; ${csrfPair}`, csrf: csrfPair.split('=', 2)[1] ?? '' };
}

describe.skipIf(!apiUrl)('client data path against a live server', () => {
  it('registers, unlocks, stores, decrypts and deletes a record', async () => {
    const base = apiUrl ?? '';
    const username = `it-${Date.now().toString(36)}`;
    const auth = await signUp(base, username, 'integration-service-password');
    const api = createVaultApi({
      baseUrl: base,
      headers: { cookie: auth.cookie, 'x-csrf-token': auth.csrf },
    });

    const password = 'integration-test-password';
    const { meta, masterKey } = await createVaultMeta(password, generateKdfParams(16, 1, 1));
    await api.putMeta({ kdf: meta.kdf, verifier: meta.verifier });

    const fetched = await api.getMeta();
    expect(fetched).not.toBeNull();
    expect(await unlockVault(password, fetched!)).not.toBeNull();
    expect(await unlockVault('wrong-password', fetched!)).toBeNull();

    const record = await createRecord(masterKey, {
      type: 'password',
      name: 'integration',
      password: 's3cret',
    });
    await api.putRecord(record);

    // the server only ever receives ciphertext
    expect(record.wrappedKey.ct).not.toContain('integration');
    expect(record.payload.ct).not.toContain('integration');

    const listed = await api.listRecords();
    const found = listed.find((item) => item.id === record.id);
    expect(found).toBeTruthy();

    const opened = await openRecord(masterKey, found!);
    expect(opened.name).toBe('integration');
    expect(opened.password).toBe('s3cret');

    // backup round-trip: export -> parse -> import must preserve the record
    const recordsBeforeImport = await api.listRecords();
    const created = await createBackup(
      { kdf: fetched!.kdf, verifier: fetched!.verifier },
      recordsBeforeImport,
    );
    const backup = await parseBackup(serializeBackup(created));
    expect(backup.records).toHaveLength(1);

    await api.importVault(backup.records, {
      kdf: backup.meta.kdf,
      verifier: backup.meta.verifier,
    });

    const relisted = await api.listRecords();
    const restored = relisted.find((item) => item.id === record.id);
    expect(restored).toBeTruthy();
    const reopenedRecord = await openRecord(masterKey, restored!);
    expect(reopenedRecord.password).toBe('s3cret');

    await api.deleteRecord(record.id);
    expect(await api.getRecord(record.id)).toBeNull();
  });
});
