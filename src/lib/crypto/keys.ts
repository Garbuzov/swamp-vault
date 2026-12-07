import type { Bytes } from './encoding';
import { utf8ToBytes } from './encoding';

export async function hkdfSha256(
  ikm: Bytes,
  info: Bytes,
  salt: Bytes = new Uint8Array(0),
  length = 32,
): Promise<Bytes> {
  const key = await crypto.subtle.importKey('raw', ikm, { name: 'HKDF' }, false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'HKDF', hash: 'SHA-256', salt, info },
    key,
    length * 8,
  );
  return new Uint8Array(bits);
}

export async function hmacSha256(keyBytes: Bytes, message: Bytes): Promise<Bytes> {
  const key = await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign({ name: 'HMAC' }, key, message);
  return new Uint8Array(sig);
}

export async function deriveAuthVerifier(masterKey: Bytes): Promise<Bytes> {
  const authKey = await hkdfSha256(masterKey, utf8ToBytes('auth'));
  return hmacSha256(authKey, utf8ToBytes('verify'));
}
