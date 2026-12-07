import type { VaultBackup } from '@/lib/crypto/backup';
import { openRecord, unlockVault } from '@/lib/crypto/record';
import type { RecordPlaintext } from '@/lib/crypto/types';

export type OpenBackupResult =
  { ok: true; entries: RecordPlaintext[]; failed: string[] } | { ok: false; reason: 'password' };

/**
 * Opens an already-parsed backup entirely in memory. This is the offline path:
 * no network, no storage, no session. `unlockVault` re-derives the master key
 * from the KDF salt carried inside the backup and checks it against the
 * verifier, exactly as the online unlock does — the server is not part of the
 * cryptography. The master key is local to this function and is dropped when
 * it returns; only the decrypted plaintext is handed back.
 */
export async function openBackup(backup: VaultBackup, password: string): Promise<OpenBackupResult> {
  const masterKey = await unlockVault(password, backup.meta);
  if (!masterKey) return { ok: false, reason: 'password' };

  const entries: RecordPlaintext[] = [];
  const failed: string[] = [];

  // A single corrupted record must not abort the whole list: AES-GCM auth will
  // throw for that record, and it is reported instead of taking everything down.
  for (const record of backup.records) {
    try {
      entries.push(await openRecord(masterKey, record));
    } catch {
      failed.push(record.id);
    }
  }

  return { ok: true, entries, failed };
}
