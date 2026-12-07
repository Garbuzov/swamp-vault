import type { KdfParams, VaultRecord } from '../crypto/types';
import { stripTrailingSlashes } from './url';

export interface VaultMetaPayload {
  kdf: KdfParams;
  verifier: string;
}

export type VaultMetaResponse = VaultMetaPayload & { updatedAt: string };

export interface AuthSession {
  authenticated: boolean;
  username?: string;
}

export interface HibpRangeEntry {
  suffix: string;
  count: number;
}

export interface HibpRange {
  prefix: string;
  entries: HibpRangeEntry[];
}

/** The narrowest API surface a breach check needs; keeps callers off the whole client. */
export interface BreachChecker {
  checkPassword(prefix: string): Promise<HibpRange>;
}

export interface RewrapEntry {
  id: string;
  wrappedKey: { nonce: string; ct: string };
}

export class VaultApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'VaultApiError';
    this.status = status;
  }
}

export interface VaultApi {
  register(username: string, password: string): Promise<AuthSession>;
  login(username: string, password: string): Promise<AuthSession>;
  logout(): Promise<void>;
  getSession(): Promise<AuthSession>;
  changeServicePassword(currentPassword: string, newPassword: string): Promise<void>;
  /** Permanently deletes the account and every ciphertext blob. */
  deleteAccount(): Promise<void>;
  getMeta(): Promise<VaultMetaResponse | null>;
  putMeta(meta: VaultMetaPayload): Promise<VaultMetaResponse>;
  listRecords(): Promise<VaultRecord[]>;
  getRecord(id: string): Promise<VaultRecord | null>;
  putRecord(record: VaultRecord): Promise<VaultRecord>;
  deleteRecord(id: string): Promise<void>;
  /** Rotates every wrapped key plus the vault meta in one server-side transaction. */
  rewrap(records: RewrapEntry[], meta: VaultMetaPayload): Promise<number>;
  /** Replaces the whole vault with a backup, atomically. */
  importVault(records: VaultRecord[], meta: VaultMetaPayload): Promise<number>;
  /** k-anonymity HIBP lookup: only the 5-hex SHA-1 prefix leaves the browser. */
  checkPassword(prefix: string): Promise<HibpRange>;
}

export interface VaultApiOptions {
  baseUrl: string;
  /** Extra headers sent with every request (reverse proxies, integration tests). */
  headers?: Record<string, string>;
}

/** Double-submit CSRF: the server sets a readable cookie, we echo it in a header. */
function readCsrfToken(): string | undefined {
  if (typeof document === 'undefined') return undefined;
  const match = /(?:^|;\s*)(?:__Host-)?vault_csrf=([^;]*)/.exec(document.cookie);
  return match?.[1] ? decodeURIComponent(match[1]) : undefined;
}

export function createVaultApi({ baseUrl, headers }: VaultApiOptions): VaultApi {
  const root = `${stripTrailingSlashes(baseUrl)}/api`;

  async function request<T>(path: string, init?: RequestInit): Promise<T | null> {
    const method = (init?.method ?? 'GET').toUpperCase();
    const csrfToken = method === 'GET' || method === 'HEAD' ? undefined : readCsrfToken();

    const response = await fetch(`${root}${path}`, {
      ...init,
      // the session cookie must travel on cross-origin requests too
      credentials: 'include',
      headers: {
        ...headers,
        ...(init?.body && { 'content-type': 'application/json' }),
        ...(csrfToken && { 'x-csrf-token': csrfToken }),
        ...init?.headers,
      },
      cache: 'no-store',
    });

    if (response.status === 404 || response.status === 204) return null;
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      throw new VaultApiError(response.status, detail || response.statusText);
    }
    return (await response.json()) as T;
  }

  const credentials = (path: string, username: string, password: string) =>
    request<AuthSession>(path, {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }) as Promise<AuthSession>;

  return {
    register: (username, password) => credentials('/auth/register', username, password),
    login: (username, password) => credentials('/auth/login', username, password),
    logout: async () => {
      await request<AuthSession>('/auth/logout', { method: 'POST' });
    },
    getSession: async () =>
      (await request<AuthSession>('/auth/session')) ?? { authenticated: false },
    changeServicePassword: async (currentPassword, newPassword) => {
      await request<AuthSession>('/auth/password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
    },
    deleteAccount: async () => {
      await request<null>('/auth/account', { method: 'DELETE' });
    },
    getMeta: () => request<VaultMetaResponse>('/vault/_meta'),
    putMeta: (meta) =>
      request<VaultMetaResponse>('/vault/_meta', {
        method: 'PUT',
        body: JSON.stringify(meta),
      }) as Promise<VaultMetaResponse>,
    listRecords: async () => {
      const payload = await request<{ records: VaultRecord[] }>('/vault/');
      return payload?.records ?? [];
    },
    getRecord: (id) => request<VaultRecord>(`/vault/${encodeURIComponent(id)}`),
    putRecord: (record) => {
      // the id travels in the URL; the server rejects unknown body properties
      const { id, ...body } = record;
      return request<VaultRecord>(`/vault/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(body),
      }) as Promise<VaultRecord>;
    },
    deleteRecord: async (id) => {
      await request<null>(`/vault/${encodeURIComponent(id)}`, { method: 'DELETE' });
    },
    rewrap: async (records, meta) => {
      const result = await request<{ updated: number }>('/vault/rewrap', {
        method: 'POST',
        body: JSON.stringify({ records, meta }),
      });
      return result?.updated ?? 0;
    },
    importVault: async (records, meta) => {
      const result = await request<{ imported: number }>('/vault/import', {
        method: 'POST',
        body: JSON.stringify({ records, meta }),
      });
      return result?.imported ?? 0;
    },
    checkPassword: (prefix) =>
      request<HibpRange>(
        `/check-password?prefix=${encodeURIComponent(prefix)}`,
      ) as Promise<HibpRange>,
  };
}
