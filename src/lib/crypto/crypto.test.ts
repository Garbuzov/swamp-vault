import { describe, expect, it } from 'vitest';
import type { NewRecord } from './types';
import {
  bytesToHex,
  bytesToUtf8,
  createRecord,
  createVaultMeta,
  deriveMasterKey,
  generateKdfParams,
  importAesKey,
  open,
  openRecord,
  randomBytes,
  rewrapKey,
  seal,
  timingSafeEqual,
  unlockVault,
  utf8ToBytes,
  verifyPassword,
} from './index';

const fastKdf = () => generateKdfParams(16, 1, 1);

describe('deriveMasterKey', () => {
  it('derives 32 bytes deterministically with production params', async () => {
    const params = generateKdfParams();
    const a = await deriveMasterKey('correct horse battery staple', params);
    const b = await deriveMasterKey('correct horse battery staple', params);
    expect(a).toHaveLength(32);
    expect(a).toEqual(b);
  });

  it('is sensitive to password and salt', async () => {
    const p1 = fastKdf();
    const p2 = fastKdf();
    const k = await deriveMasterKey('password', p1);
    expect(k).not.toEqual(await deriveMasterKey('passwordx', p1));
    expect(k).not.toEqual(await deriveMasterKey('password', p2));
  });

  it('normalizes unicode before hashing', async () => {
    const params = fastKdf();
    const a = await deriveMasterKey('\u{FC}', params);
    const b = await deriveMasterKey('u\u{308}', params);
    expect(a).toEqual(b);
  });
});

describe('seal/open', () => {
  it('round-trips', async () => {
    const key = await importAesKey(randomBytes(32));
    const aad = utf8ToBytes('ctx');
    const { nonce, ct } = await seal(key, utf8ToBytes('hello'), aad);
    expect(bytesToUtf8(await open(key, nonce, ct, aad))).toBe('hello');
  });

  it('rejects tampered ciphertext', async () => {
    const key = await importAesKey(randomBytes(32));
    const aad = utf8ToBytes('ctx');
    const { nonce, ct } = await seal(key, utf8ToBytes('hello'), aad);
    const bad = new Uint8Array(ct);
    bad[0] ^= 1;
    await expect(open(key, nonce, bad, aad)).rejects.toThrow();
  });

  it('rejects wrong AAD', async () => {
    const key = await importAesKey(randomBytes(32));
    const { nonce, ct } = await seal(key, utf8ToBytes('hello'), utf8ToBytes('a'));
    await expect(open(key, nonce, ct, utf8ToBytes('b'))).rejects.toThrow();
  });

  it('uses a fresh nonce each time', async () => {
    const key = await importAesKey(randomBytes(32));
    const a = await seal(key, utf8ToBytes('x'), utf8ToBytes('ctx'));
    const b = await seal(key, utf8ToBytes('x'), utf8ToBytes('ctx'));
    expect(bytesToHex(a.nonce)).not.toBe(bytesToHex(b.nonce));
  });
});

describe('record lifecycle', () => {
  const content = {
    type: 'password' as const,
    name: 'Gmail',
    username: 'me@example.com',
    password: 's3cret',
    url: 'https://mail.google.com',
    notes: 'recovery codes here',
  };

  it('create → open round-trips', async () => {
    const { meta, masterKey } = await createVaultMeta('master-password', fastKdf());
    expect(await verifyPassword('master-password', meta)).toBe(true);

    const rec = await createRecord(masterKey, content);
    const opened = await openRecord(masterKey, rec);
    expect(opened.v).toBe(1);
    expect(opened.name).toBe(content.name);
    expect(opened.username).toBe(content.username);
    expect(opened.password).toBe(content.password);
    expect(opened.url).toBe(content.url);
    expect(opened.notes).toBe(content.notes);
  });

  describe('lossless encryption of user content', () => {
    const hostile = {
      img: '<img src=x onerror="alert(1)">',
      script: '<script>alert(document.cookie)</script>',
      jsUrl: 'javascript:alert(1)',
      unicode: 'Привет 😀 café <b>жирный</b>',
    };

    const cases: Array<{ label: string; content: NewRecord }> = [
      {
        label: 'marks up XSS payloads as plain data',
        content: {
          type: 'password',
          name: hostile.img,
          username: hostile.script,
          password: hostile.script,
          url: hostile.jsUrl,
          notes: `${hostile.img} ${hostile.script}`,
        },
      },
      {
        label: 'keeps unicode and emoji intact',
        content: {
          type: 'note',
          name: hostile.unicode,
          notes: hostile.unicode,
        },
      },
      {
        label: 'keeps empty optional fields as empty strings',
        content: {
          type: 'password',
          name: 'empty optional fields',
          username: '',
          password: '',
          url: '',
          notes: '',
        },
      },
      {
        label: 'keeps omitted optional fields absent',
        content: {
          type: 'password',
          name: 'omitted optional fields',
        },
      },
    ];

    it.each(cases)('$label', async ({ content }) => {
      const { masterKey } = await createVaultMeta('master-password', fastKdf());
      const opened = await openRecord(masterKey, await createRecord(masterKey, content));

      const same = (actual: string | undefined, expected: string | undefined) => {
        expect(actual).toBe(expected);
        if (expected !== undefined && actual !== undefined) {
          expect(bytesToHex(utf8ToBytes(actual))).toBe(bytesToHex(utf8ToBytes(expected)));
        }
      };

      expect(opened.v).toBe(1);
      expect(opened.type).toBe(content.type);
      same(opened.name, content.name);
      same(opened.username, content.username);
      same(opened.password, content.password);
      same(opened.url, content.url);
      same(opened.notes, content.notes);

      for (const key of ['username', 'password', 'url', 'notes'] as const) {
        if (!Object.hasOwn(content, key)) expect(Object.hasOwn(opened, key)).toBe(false);
      }
    });
  });

  it('fails to open with a different master key', async () => {
    const { masterKey } = await createVaultMeta('master-password', fastKdf());
    const { masterKey: other } = await createVaultMeta('another-password', fastKdf());
    const rec = await createRecord(masterKey, content);
    await expect(openRecord(other, rec)).rejects.toThrow();
  });

  it('rewraps DEK to a new master key without touching payload', async () => {
    const { masterKey: mk1 } = await createVaultMeta('old-password', fastKdf());
    const { masterKey: mk2 } = await createVaultMeta('new-password', fastKdf());
    const rec = await createRecord(mk1, content);
    const wrapped = await rewrapKey(mk1, mk2, rec);
    const rewrapped = { ...rec, wrappedKey: wrapped };

    const reopened = await openRecord(mk2, rewrapped);
    expect(reopened.name).toBe(content.name);
    await expect(openRecord(mk1, rewrapped)).rejects.toThrow();
  });

  it('rejects ciphertext moved to another record', async () => {
    const { masterKey } = await createVaultMeta('master-password', fastKdf());
    const first = await createRecord(masterKey, {
      type: 'password',
      name: 'first',
      password: 'secret-a',
    });
    const second = await createRecord(masterKey, {
      type: 'password',
      name: 'second',
      password: 'secret-b',
    });

    // the AAD binds each blob to its record id, so a splice must not open
    await expect(openRecord(masterKey, { ...second, payload: first.payload })).rejects.toThrow();
    await expect(
      openRecord(masterKey, { ...second, wrappedKey: first.wrappedKey }),
    ).rejects.toThrow();
    await expect(
      openRecord(masterKey, { ...second, payload: first.payload, wrappedKey: first.wrappedKey }),
    ).rejects.toThrow();
  });

  it('produces different ciphertext for the same plaintext', async () => {
    const { masterKey } = await createVaultMeta('master-password', fastKdf());
    const content = { type: 'password' as const, name: 'same', password: 'same' };
    const a = await createRecord(masterKey, content, { id: 'fixed-id' });
    const b = await createRecord(masterKey, content, { id: 'fixed-id' });

    expect(a.payload.nonce).not.toBe(b.payload.nonce);
    expect(a.payload.ct).not.toBe(b.payload.ct);
    expect(a.wrappedKey.ct).not.toBe(b.wrappedKey.ct);
  });
});

describe('password verification', () => {
  it('accepts correct and rejects wrong password', async () => {
    const { meta } = await createVaultMeta('correct horse battery staple', fastKdf());
    expect(await verifyPassword('correct horse battery staple', meta)).toBe(true);
    expect(await verifyPassword('wrong', meta)).toBe(false);
  });

  it('unlockVault returns the master key only for the right password', async () => {
    const { meta, masterKey } = await createVaultMeta('correct horse battery staple', fastKdf());
    expect(await unlockVault('correct horse battery staple', meta)).toEqual(masterKey);
    expect(await unlockVault('wrong', meta)).toBeNull();
  });
});

describe('encoding', () => {
  it('timingSafeEqual distinguishes equal and differing buffers', () => {
    expect(timingSafeEqual(new Uint8Array([1, 2, 3]), new Uint8Array([1, 2, 3]))).toBe(true);
    expect(timingSafeEqual(new Uint8Array([1, 2, 3]), new Uint8Array([1, 2, 4]))).toBe(false);
    expect(timingSafeEqual(new Uint8Array([1, 2]), new Uint8Array([1, 2, 3]))).toBe(false);
  });
});
