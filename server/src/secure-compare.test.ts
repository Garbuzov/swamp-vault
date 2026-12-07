import { describe, expect, it } from 'vitest';
import { safeEqual } from './secure-compare.ts';

describe('safeEqual', () => {
  it('matches identical strings', () => {
    expect(safeEqual('token-abc', 'token-abc')).toBe(true);
  });

  it('rejects different values and different lengths', () => {
    expect(safeEqual('token-abc', 'token-abd')).toBe(false);
    expect(safeEqual('token-abc', 'token-abc-longer')).toBe(false);
    expect(safeEqual('', 'x')).toBe(false);
  });
});
