import type {
  EncryptedBlob,
  KdfParams,
  NewRecord,
  RecordPlaintext,
  VaultMeta,
  VaultRecord,
} from './types';
import type { Bytes } from './encoding';
import {
  base64ToBytes,
  bytesToBase64,
  bytesToHex,
  bytesToUtf8,
  randomBytes,
  timingSafeEqual,
  utf8ToBytes,
} from './encoding';
import { deriveMasterKey, generateKdfParams } from './kdf';
import { deriveAuthVerifier } from './keys';
import { importAesKey, open, seal } from './aead';

const WRAPPED_AAD = ':wrappedKey';
const PAYLOAD_AAD = ':payload';

export async function createVaultMeta(
  password: string,
  kdf: KdfParams = generateKdfParams(),
): Promise<{ meta: VaultMeta; masterKey: Bytes }> {
  const masterKey = await deriveMasterKey(password, kdf);
  const verifier = await deriveAuthVerifier(masterKey);
  return { meta: { kdf, verifier: bytesToBase64(verifier) }, masterKey };
}

/** Derives the master key once and returns it only when the password matches the verifier. */
export async function unlockVault(password: string, meta: VaultMeta): Promise<Bytes | null> {
  const masterKey = await deriveMasterKey(password, meta.kdf);
  const verifier = await deriveAuthVerifier(masterKey);
  return timingSafeEqual(verifier, base64ToBytes(meta.verifier)) ? masterKey : null;
}

export async function verifyPassword(password: string, meta: VaultMeta): Promise<boolean> {
  return (await unlockVault(password, meta)) !== null;
}

export async function createRecord(
  masterKey: Bytes,
  content: NewRecord,
  options?: { id?: string; now?: Date },
): Promise<VaultRecord> {
  const id = options?.id ?? bytesToHex(randomBytes(16));
  const now = (options?.now ?? new Date()).toISOString();
  const plaintext: RecordPlaintext = { v: 1, ...content };

  const dek = randomBytes(32);
  const masterAes = await importAesKey(masterKey);
  const wrapped = await seal(masterAes, dek, utf8ToBytes(id + WRAPPED_AAD));

  const dekAes = await importAesKey(dek);
  const payload = await seal(
    dekAes,
    utf8ToBytes(JSON.stringify(plaintext)),
    utf8ToBytes(id + PAYLOAD_AAD),
  );

  return {
    id,
    v: 1,
    createdAt: now,
    updatedAt: now,
    wrappedKey: { nonce: bytesToBase64(wrapped.nonce), ct: bytesToBase64(wrapped.ct) },
    payload: { nonce: bytesToBase64(payload.nonce), ct: bytesToBase64(payload.ct) },
  };
}

export async function openRecord(masterKey: Bytes, record: VaultRecord): Promise<RecordPlaintext> {
  const masterAes = await importAesKey(masterKey);
  const dek = await open(
    masterAes,
    base64ToBytes(record.wrappedKey.nonce),
    base64ToBytes(record.wrappedKey.ct),
    utf8ToBytes(record.id + WRAPPED_AAD),
  );
  const dekAes = await importAesKey(dek);
  const pt = await open(
    dekAes,
    base64ToBytes(record.payload.nonce),
    base64ToBytes(record.payload.ct),
    utf8ToBytes(record.id + PAYLOAD_AAD),
  );
  const plaintext = JSON.parse(bytesToUtf8(pt)) as RecordPlaintext;
  if (plaintext.v !== 1) throw new Error(`unsupported record version: ${plaintext.v}`);
  return plaintext;
}

export async function rewrapKey(
  oldMasterKey: Bytes,
  newMasterKey: Bytes,
  record: VaultRecord,
): Promise<EncryptedBlob> {
  const oldAes = await importAesKey(oldMasterKey);
  const dek = await open(
    oldAes,
    base64ToBytes(record.wrappedKey.nonce),
    base64ToBytes(record.wrappedKey.ct),
    utf8ToBytes(record.id + WRAPPED_AAD),
  );
  const newAes = await importAesKey(newMasterKey);
  const wrapped = await seal(newAes, dek, utf8ToBytes(record.id + WRAPPED_AAD));
  return { nonce: bytesToBase64(wrapped.nonce), ct: bytesToBase64(wrapped.ct) };
}
