import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { Bytes } from '@/lib/crypto/encoding';
import type { AuthSession, VaultApi, VaultMetaResponse } from '@/lib/api/vault-api';
import { useIdleLock } from './use-idle-lock';

/**
 * checking  — asking the server whether a session cookie is present
 * anonymous — no session: the login form is required
 * locked    — session valid but the master key is gone (fresh load or idle)
 * unlocked  — master key held in memory
 */
export type VaultStatus = 'checking' | 'anonymous' | 'locked' | 'unlocked';

/** Session identity and lifecycle; consumers that only route on status stay on this one. */
export interface AuthContextValue {
  status: VaultStatus;
  username: string | null;
  /** Called after a successful login or registration. */
  authenticate: (username: string | null) => void;
  refreshSession: () => Promise<void>;
  signOut: () => Promise<void>;
}

/** Vault data access plus the in-memory master key. */
export interface VaultDataContextValue {
  api: VaultApi;
  meta: VaultMetaResponse | null;
  masterKey: Bytes | null;
  unlock: (masterKey: Bytes, meta: VaultMetaResponse) => void;
  lock: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const VaultDataContext = createContext<VaultDataContextValue | null>(null);

function resolveStatus(current: VaultStatus, authenticated: boolean): VaultStatus {
  if (!authenticated) return 'anonymous';
  return current === 'unlocked' ? 'unlocked' : 'locked';
}

export function VaultProvider({ api, children }: Readonly<{ api: VaultApi; children: ReactNode }>) {
  const [status, setStatus] = useState<VaultStatus>('checking');
  const [username, setUsername] = useState<string | null>(null);
  const [meta, setMeta] = useState<VaultMetaResponse | null>(null);
  const [masterKey, setMasterKey] = useState<Bytes | null>(null);

  const refreshSession = useCallback(async () => {
    const session = await api.getSession().catch((): AuthSession => ({ authenticated: false }));
    setUsername(session.username ?? null);
    setStatus((current) => resolveStatus(current, session.authenticated));
  }, [api]);

  // Ask once whether a session cookie is already present.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const session = await api.getSession().catch((): AuthSession => ({ authenticated: false }));
      if (cancelled) return;
      setUsername(session.username ?? null);
      setStatus((current) => resolveStatus(current, session.authenticated));
    })();
    return () => {
      cancelled = true;
    };
  }, [api]);

  const authenticate = useCallback((name: string | null) => {
    setUsername(name);
    setStatus((current) => (current === 'unlocked' ? 'unlocked' : 'locked'));
  }, []);

  const unlock = useCallback((key: Bytes, nextMeta: VaultMetaResponse) => {
    setMasterKey(key);
    setMeta(nextMeta);
    setStatus('unlocked');
  }, []);

  const lock = useCallback(() => {
    setMasterKey(null);
    setStatus((current) => (current === 'unlocked' ? 'locked' : current));
  }, []);

  const signOut = useCallback(async () => {
    await api.logout().catch(() => {});
    setMasterKey(null);
    setMeta(null);
    setUsername(null);
    setStatus('anonymous');
  }, [api]);

  // Idle lock: drops the master key but keeps the session cookie.
  useIdleLock(status === 'unlocked', lock);

  const authValue = useMemo<AuthContextValue>(
    () => ({ status, username, authenticate, refreshSession, signOut }),
    [status, username, authenticate, refreshSession, signOut],
  );

  const vaultValue = useMemo<VaultDataContextValue>(
    () => ({ api, meta, masterKey, unlock, lock }),
    [api, meta, masterKey, unlock, lock],
  );

  return (
    <AuthContext.Provider value={authValue}>
      <VaultDataContext.Provider value={vaultValue}>{children}</VaultDataContext.Provider>
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside VaultProvider');
  return context;
}

export function useVaultData(): VaultDataContextValue {
  const context = useContext(VaultDataContext);
  if (!context) throw new Error('useVaultData must be used inside VaultProvider');
  return context;
}
