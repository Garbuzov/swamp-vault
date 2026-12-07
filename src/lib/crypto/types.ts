export type KdfAlgo = 'argon2id';

export interface KdfParams {
  algo: KdfAlgo;
  /** base64, 16 bytes */
  salt: string;
  /** KiB */
  memory: number;
  iterations: number;
  parallelism: number;
  /** output bytes */
  hashLength: number;
}

export interface VaultMeta {
  kdf: KdfParams;
  /** base64 of HMAC-SHA256(authKey, "verify") */
  verifier: string;
}

export interface EncryptedBlob {
  /** base64, 12 bytes */
  nonce: string;
  /** base64 of ciphertext || 16-byte GCM tag */
  ct: string;
}

export interface VaultRecord {
  id: string;
  v: number;
  createdAt: string;
  updatedAt: string;
  wrappedKey: EncryptedBlob;
  payload: EncryptedBlob;
}

export type EntryType = 'password' | 'note';

export interface RecordPlaintext {
  v: number;
  type: EntryType;
  name: string;
  username?: string;
  password?: string;
  url?: string;
  notes?: string;
}

export type NewRecord = Omit<RecordPlaintext, 'v'>;
