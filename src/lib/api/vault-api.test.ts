import { afterEach, describe, expect, it, vi } from 'vitest';
import type { VaultRecord } from '../crypto/types';
import { VaultApiError, createVaultApi } from './vault-api';

const record: VaultRecord = {
  id: 'abc',
  v: 1,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  wrappedKey: { nonce: 'n1', ct: 'c1' },
  payload: { nonce: 'n2', ct: 'c2' },
};

/** The request body the client sends is always a JSON string here. */
function requestBody(call: [string | URL | Request, RequestInit?]): unknown {
  const body = call[1]?.body;
  if (typeof body !== 'string') throw new TypeError('expected a string request body');
  return JSON.parse(body);
}

function stubFetch(handler: () => Response) {
  const mock = vi.fn((_url: string | URL | Request, _init?: RequestInit) => handler());
  vi.stubGlobal('fetch', mock);
  return mock;
}

const api = (headers?: Record<string, string>) =>
  createVaultApi({ baseUrl: 'http://api.test/', headers });

describe('vault api client', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sends cookies and no-store, and normalises the base URL', async () => {
    const mock = stubFetch(() => Response.json({ records: [] }, { status: 200 }));
    await expect(api().listRecords()).resolves.toEqual([]);

    const call = mock.mock.calls[0];
    expect(call?.[0]).toBe('http://api.test/api/vault/');
    expect(call?.[1]?.credentials).toBe('include');
    expect(call?.[1]?.cache).toBe('no-store');
  });

  it('passes extra headers on every request', async () => {
    const mock = stubFetch(() => Response.json({ records: [] }, { status: 200 }));
    await api({ cookie: 'vault_session=abc' }).listRecords();
    const headers = mock.mock.calls[0]?.[1]?.headers as Record<string, string>;
    expect(headers.cookie).toBe('vault_session=abc');
  });

  it('echoes the csrf cookie in the x-csrf-token header on writes', async () => {
    const mock = stubFetch(() => Response.json(record, { status: 200 }));
    vi.stubGlobal('document', { cookie: '__Host-vault_csrf=tok-123' });
    await api().putRecord(record);
    const headers = mock.mock.calls[0]?.[1]?.headers as Record<string, string>;
    expect(headers['x-csrf-token']).toBe('tok-123');
  });

  it('does not send the csrf header on reads', async () => {
    const mock = stubFetch(() => Response.json({ records: [] }, { status: 200 }));
    vi.stubGlobal('document', { cookie: 'vault_csrf=tok-123' });
    await api().listRecords();
    const headers = mock.mock.calls[0]?.[1]?.headers as Record<string, string>;
    expect(headers['x-csrf-token']).toBeUndefined();
  });

  it('registers and logs in with a JSON credential body', async () => {
    const mock = stubFetch(() =>
      Response.json({ authenticated: true, username: 'alice' }, { status: 200 }),
    );

    await expect(api().register('alice', 'secret')).resolves.toMatchObject({ username: 'alice' });
    await api().login('alice', 'secret');

    const registerCall = mock.mock.calls[0];
    expect(registerCall?.[0]).toBe('http://api.test/api/auth/register');
    expect(requestBody(registerCall)).toEqual({
      username: 'alice',
      password: 'secret',
    });
    expect(mock.mock.calls[1]?.[0]).toBe('http://api.test/api/auth/login');
  });

  it('surfaces a rejected login as a 401 error', async () => {
    stubFetch(() => new Response('{"error":"invalid credentials"}', { status: 401 }));
    await expect(api().login('alice', 'nope')).rejects.toMatchObject({ status: 401 });
  });

  it('posts both passwords when changing the service password', async () => {
    const mock = stubFetch(() => Response.json({ authenticated: true }, { status: 200 }));
    await api().changeServicePassword('old-secret', 'new-secret');

    const call = mock.mock.calls[0];
    expect(call?.[0]).toBe('http://api.test/api/auth/password');
    expect(requestBody(call)).toEqual({
      currentPassword: 'old-secret',
      newPassword: 'new-secret',
    });
  });

  it('sends a rewrap request and returns the updated count', async () => {
    const mock = stubFetch(() => Response.json({ updated: 2 }, { status: 200 }));
    const kdf = {
      algo: 'argon2id' as const,
      salt: 's',
      memory: 65_536,
      iterations: 3,
      parallelism: 1,
      hashLength: 32,
    };
    const updated = await api().rewrap([{ id: 'abc', wrappedKey: { nonce: 'n', ct: 'c' } }], {
      kdf,
      verifier: 'v',
    });

    expect(updated).toBe(2);
    const call = mock.mock.calls[0];
    expect(call?.[0]).toBe('http://api.test/api/vault/rewrap');
    expect(call?.[1]?.method).toBe('POST');
    expect(requestBody(call)).toEqual({
      records: [{ id: 'abc', wrappedKey: { nonce: 'n', ct: 'c' } }],
      meta: { kdf, verifier: 'v' },
    });
  });

  it('falls back to unauthenticated when the session check returns no body', async () => {
    stubFetch(() => new Response(null, { status: 204 }));
    await expect(api().getSession()).resolves.toEqual({ authenticated: false });
  });

  it('posts a backup import and returns the imported count', async () => {
    const mock = stubFetch(() => Response.json({ imported: 1 }, { status: 200 }));
    const kdf = {
      algo: 'argon2id' as const,
      salt: 's',
      memory: 65_536,
      iterations: 3,
      parallelism: 1,
      hashLength: 32,
    };

    await expect(api().importVault([record], { kdf, verifier: 'v' })).resolves.toBe(1);

    const call = mock.mock.calls[0];
    expect(call?.[0]).toBe('http://api.test/api/vault/import');
    expect(requestBody(call)).toEqual({
      records: [record],
      meta: { kdf, verifier: 'v' },
    });
  });

  it('maps 404 to null', async () => {
    stubFetch(() => new Response('', { status: 404 }));
    await expect(api().getMeta()).resolves.toBeNull();
    await expect(api().getRecord('missing')).resolves.toBeNull();
  });

  it('resolves on 204 delete', async () => {
    stubFetch(() => new Response(null, { status: 204 }));
    await expect(api().deleteRecord('abc')).resolves.toBeUndefined();
  });

  it('throws a VaultApiError carrying the status', async () => {
    stubFetch(() => new Response('{"error":"unauthorized"}', { status: 401 }));
    await expect(api().getMeta()).rejects.toBeInstanceOf(VaultApiError);
    stubFetch(() => new Response('{"error":"unauthorized"}', { status: 401 }));
    await expect(api().getMeta()).rejects.toMatchObject({ status: 401 });
  });

  it('strips the id from the PUT body', async () => {
    const mock = stubFetch(() => Response.json(record, { status: 200 }));
    await api().putRecord(record);

    const call = mock.mock.calls[0];
    expect(call?.[0]).toBe('http://api.test/api/vault/abc');
    expect(call?.[1]?.method).toBe('PUT');
    const body = requestBody(call) as Record<string, unknown>;
    expect(body).not.toHaveProperty('id');
    expect(body.wrappedKey).toEqual({ nonce: 'n1', ct: 'c1' });
  });

  it('asks the breach endpoint for a 5-char prefix', async () => {
    const mock = stubFetch(() => Response.json({ prefix: '5BAA6', entries: [] }, { status: 200 }));
    await expect(api().checkPassword('5BAA6')).resolves.toEqual({
      prefix: '5BAA6',
      entries: [],
    });
    expect(mock.mock.calls[0]?.[0]).toBe('http://api.test/api/check-password?prefix=5BAA6');
  });
});
