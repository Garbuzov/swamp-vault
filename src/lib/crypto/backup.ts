import type { EncryptedBlob, KdfParams, VaultMeta, VaultRecord } from './types';
import { bytesToHex, utf8ToBytes } from './encoding';

export const BACKUP_FORMAT = 'swamp-vault';
export const BACKUP_VERSION = 1;

const CHECKSUM_ALGO = 'sha256';
const CHECKSUM_PREFIX = `${CHECKSUM_ALGO}:`;
const HEX_LENGTH = 64;

export interface VaultBackup {
  format: typeof BACKUP_FORMAT;
  version: number;
  exportedAt: string;
  /** `"sha256:<hex>"` over the canonical JSON of `meta` + `records`. */
  checksum: string;
  meta: VaultMeta;
  records: VaultRecord[];
}

// A canonical form makes the checksum independent of JSON key order, so
// re-serialising a parsed backup still hashes to the same value. Code-unit order
// on purpose: `localeCompare` sorts differently by machine locale and would
// change the checksum of the same backup.
function compareKeys(left: string, right: string): number {
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map((item) => canonicalize(item));
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .toSorted(([left], [right]) => compareKeys(left, right))
      .map(([key, child]) => [key, canonicalize(child)]);
    return Object.fromEntries(entries);
  }
  return value;
}

function canonicalJson(value: unknown): string {
  return JSON.stringify(canonicalize(value));
}

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', utf8ToBytes(text));
  return bytesToHex(new Uint8Array(digest));
}

/** SHA-256 over the canonical JSON of the data that will be restored. */
async function checksumOf(meta: VaultMeta, records: VaultRecord[]): Promise<string> {
  return sha256Hex(canonicalJson({ meta, records }));
}

export async function createBackup(
  meta: VaultMeta,
  records: VaultRecord[],
  now: Date = new Date(),
): Promise<VaultBackup> {
  const checksum = await checksumOf(meta, records);
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    checksum: `${CHECKSUM_PREFIX}${checksum}`,
    meta,
    records,
  };
}

export function serializeBackup(backup: VaultBackup): string {
  return JSON.stringify(backup, null, 2);
}

function requireObject(value: unknown, what: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`${what} must be an object`);
  }
  return value as Record<string, unknown>;
}

function requireString(value: unknown, what: string): string {
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error(`${what} must be a non-empty string`);
  }
  return value;
}

function requireNumber(value: unknown, what: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new TypeError(`${what} must be a finite number`);
  }
  return value;
}

/**
 * Bounds for KDF parameters read from an untrusted backup file. A forged value
 * (e.g. memory in the terabytes) is fed straight into hash-wasm's Argon2id and
 * would freeze or OOM the tab before a password is even typed, so it must be
 * rejected while parsing rather than while deriving.
 */
const KDF_LIMITS = {
  memory: { min: 16, max: 2_000_000 }, // KiB: 16 KiB .. 2 GiB
  iterations: { min: 1, max: 100 },
  parallelism: { min: 1, max: 32 },
  hashLength: { min: 16, max: 64 },
} as const;

function requireBoundedInt(value: unknown, what: string, min: number, max: number): number {
  const n = requireNumber(value, what);
  // isSafeInteger, not isInteger: a value beyond 2^53 arrives rounded from JSON.
  if (!Number.isSafeInteger(n) || n < min || n > max) {
    throw new Error(`${what} must be an integer between ${min} and ${max}`);
  }
  return n;
}

function parseBlob(value: unknown, what: string): EncryptedBlob {
  const blob = requireObject(value, what);
  return {
    nonce: requireString(blob.nonce, `${what}.nonce`),
    ct: requireString(blob.ct, `${what}.ct`),
  };
}

function parseKdf(value: unknown): KdfParams {
  const kdf = requireObject(value, 'meta.kdf');
  const algo = requireString(kdf.algo, 'meta.kdf.algo');
  if (algo !== 'argon2id') throw new Error(`unsupported kdf algorithm: ${algo}`);

  return {
    algo,
    salt: requireString(kdf.salt, 'meta.kdf.salt'),
    memory: requireBoundedInt(
      kdf.memory,
      'meta.kdf.memory',
      KDF_LIMITS.memory.min,
      KDF_LIMITS.memory.max,
    ),
    iterations: requireBoundedInt(
      kdf.iterations,
      'meta.kdf.iterations',
      KDF_LIMITS.iterations.min,
      KDF_LIMITS.iterations.max,
    ),
    parallelism: requireBoundedInt(
      kdf.parallelism,
      'meta.kdf.parallelism',
      KDF_LIMITS.parallelism.min,
      KDF_LIMITS.parallelism.max,
    ),
    hashLength: requireBoundedInt(
      kdf.hashLength,
      'meta.kdf.hashLength',
      KDF_LIMITS.hashLength.min,
      KDF_LIMITS.hashLength.max,
    ),
  };
}

function parseRecord(value: unknown, index: number): VaultRecord {
  const where = `records[${index}]`;
  const record = requireObject(value, where);

  return {
    id: requireString(record.id, `${where}.id`),
    v: requireNumber(record.v, `${where}.v`),
    createdAt: requireString(record.createdAt, `${where}.createdAt`),
    updatedAt: requireString(record.updatedAt, `${where}.updatedAt`),
    wrappedKey: parseBlob(record.wrappedKey, `${where}.wrappedKey`),
    payload: parseBlob(record.payload, `${where}.payload`),
  };
}

/**
 * Validates an untrusted backup file and verifies its checksum. Throws a descriptive
 * error on anything unexpected. The checksum is checked before the caller replaces a
 * vault, so a corrupted copy can never silently wipe good data.
 */
export async function parseBackup(text: string): Promise<VaultBackup> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('file is not valid JSON');
  }

  const root = requireObject(parsed, 'backup');
  if (root.format !== BACKUP_FORMAT) {
    throw new Error('file is not a Swamp Vault backup');
  }

  const version = requireNumber(root.version, 'version');
  if (version !== BACKUP_VERSION) {
    throw new Error(`unsupported backup version: ${version}`);
  }

  if (!Array.isArray(root.records)) throw new TypeError('records must be an array');

  const metaObject = requireObject(root.meta, 'meta');
  const meta: VaultMeta = {
    kdf: parseKdf(metaObject.kdf),
    verifier: requireString(metaObject.verifier, 'meta.verifier'),
  };

  const records = root.records.map((record, index) => parseRecord(record, index));

  const checksum = requireString(root.checksum, 'checksum');
  if (
    !checksum.startsWith(CHECKSUM_PREFIX) ||
    checksum.length !== CHECKSUM_PREFIX.length + HEX_LENGTH
  ) {
    throw new Error(`checksum must be "${CHECKSUM_PREFIX}<64 hex characters>"`);
  }
  const actual = await checksumOf(meta, records);
  if (checksum !== `${CHECKSUM_PREFIX}${actual}`) {
    throw new Error('checksum mismatch: the file is corrupted or was modified');
  }

  return {
    format: BACKUP_FORMAT,
    version,
    exportedAt: requireString(root.exportedAt, 'exportedAt'),
    checksum,
    meta,
    records,
  };
}
