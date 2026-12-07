import type { Bytes } from './encoding';
import { randomBytes } from './encoding';

export async function importAesKey(raw: Bytes): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

export async function seal(
  key: CryptoKey,
  plaintext: Bytes,
  aad: Bytes,
): Promise<{ nonce: Bytes; ct: Bytes }> {
  const nonce = randomBytes(12);
  const ct = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: nonce, additionalData: aad, tagLength: 128 },
    key,
    plaintext,
  );
  return { nonce, ct: new Uint8Array(ct) };
}

export async function open(key: CryptoKey, nonce: Bytes, ct: Bytes, aad: Bytes): Promise<Bytes> {
  const pt = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: nonce, additionalData: aad, tagLength: 128 },
    key,
    ct,
  );
  return new Uint8Array(pt);
}
