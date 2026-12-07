import { argon2id } from 'hash-wasm';
import type { KdfParams } from './types';
import type { Bytes } from './encoding';
import { base64ToBytes, bytesToBase64, randomBytes } from './encoding';

export const DEFAULT_KDF_PARAMS: Omit<KdfParams, 'salt'> = {
  algo: 'argon2id',
  memory: 65_536,
  iterations: 3,
  parallelism: 1,
  hashLength: 32,
};

export function generateKdfParams(
  memory = DEFAULT_KDF_PARAMS.memory,
  iterations = DEFAULT_KDF_PARAMS.iterations,
  parallelism = DEFAULT_KDF_PARAMS.parallelism,
  hashLength = DEFAULT_KDF_PARAMS.hashLength,
): KdfParams {
  return {
    algo: 'argon2id',
    salt: bytesToBase64(randomBytes(16)),
    memory,
    iterations,
    parallelism,
    hashLength,
  };
}

export async function deriveMasterKey(password: string, params: KdfParams): Promise<Bytes> {
  const key = await argon2id({
    // NFKC so visually identical unicode (ü vs u+combining diaeresis) derives the same key
    password: password.normalize('NFKC'),
    salt: base64ToBytes(params.salt),
    parallelism: params.parallelism,
    iterations: params.iterations,
    memorySize: params.memory,
    hashLength: params.hashLength,
    outputType: 'binary',
  });
  // copy out of the WASM heap into an owned ArrayBuffer-backed view
  return new Uint8Array(key);
}
