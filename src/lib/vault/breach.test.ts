import { describe, expect, it, vi } from 'vitest';
import type { VaultApi } from '../api/vault-api';
import { checkPasswordBreach, hashForHibp } from './breach';

describe('hashForHibp', () => {
  it('splits SHA-1 into the 5-char prefix and 35-char suffix', async () => {
    // SHA-1("password") = 5BAA61E4C9B93F3F0682250B6CF8331B7EE68FD8
    expect(await hashForHibp('password')).toEqual({
      prefix: '5BAA6',
      suffix: '1E4C9B93F3F0682250B6CF8331B7EE68FD8',
    });
  });
});

describe('checkPasswordBreach', () => {
  it('matches the suffix locally against the returned range', async () => {
    const checkPassword = vi.fn(() =>
      Promise.resolve({
        prefix: '5BAA6',
        entries: [{ suffix: '1E4C9B93F3F0682250B6CF8331B7EE68FD8', count: 42 }],
      }),
    );
    const api = { checkPassword } as unknown as VaultApi;

    expect(await checkPasswordBreach('password', api)).toBe(42);
    expect(checkPassword).toHaveBeenCalledWith('5BAA6');
  });

  it('returns 0 when the suffix is not in the range', async () => {
    const api = {
      checkPassword: vi.fn(() => Promise.resolve({ prefix: '5BAA6', entries: [] })),
    } as unknown as VaultApi;

    expect(await checkPasswordBreach('password', api)).toBe(0);
  });
});
