import { describe, expect, it, vi } from 'vitest';
import { createHibpCache, fetchHibpRange, parseHibpRange } from './hibp.ts';

describe('parseHibpRange', () => {
  it('parses SUFFIX:COUNT lines and skips garbage', () => {
    const text =
      '003D68EB55068C33ACE09247EE4C639306B:3\r\n' +
      '1E4C9B93F3F0682250B6CF8331B7EE68FD8:42\r\n' +
      'not-a-line';
    expect(parseHibpRange(text)).toEqual([
      { suffix: '003D68EB55068C33ACE09247EE4C639306B', count: 3 },
      { suffix: '1E4C9B93F3F0682250B6CF8331B7EE68FD8', count: 42 },
    ]);
  });
});

describe('createHibpCache', () => {
  it('expires entries after the TTL and evicts the oldest at the cap', () => {
    let now = 0;
    const cache = createHibpCache(1000, 2, () => now);

    cache.set('AAAAA', [{ suffix: 'A', count: 1 }]);
    expect(cache.get('AAAAA')).toHaveLength(1);

    now = 1001;
    expect(cache.get('AAAAA')).toBeUndefined();

    cache.set('BBBBB', []);
    cache.set('CCCCC', []);
    cache.set('DDDDD', []);
    expect(cache.get('BBBBB')).toBeUndefined();
    expect(cache.get('CCCCC')).toHaveLength(0);
    expect(cache.get('DDDDD')).toHaveLength(0);
  });
});

describe('fetchHibpRange', () => {
  it('queries the range endpoint with a user agent and parses the body', async () => {
    const fetchImpl = vi.fn(() => Promise.resolve(new Response('AAAA:7\r\n', { status: 200 })));
    const entries = await fetchHibpRange('abcde', fetchImpl);

    // expect.any() is typed any; name the field so the assertion object stays typed.
    const anyAbortSignal = expect.any(AbortSignal) as AbortSignal;
    expect(fetchImpl).toHaveBeenCalledWith('https://api.pwnedpasswords.com/range/ABCDE', {
      headers: { 'User-Agent': 'swamp-vault' },
      signal: anyAbortSignal,
    });
    expect(entries).toEqual([{ suffix: 'AAAA', count: 7 }]);
  });

  it('throws on a non-2xx response', async () => {
    const fetchImpl = vi.fn(() => Promise.resolve(new Response('', { status: 503 })));
    await expect(fetchHibpRange('ABCDE', fetchImpl as unknown as typeof fetch)).rejects.toThrow(
      /503/,
    );
  });
});
