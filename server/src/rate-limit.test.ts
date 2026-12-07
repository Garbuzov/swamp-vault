import { describe, expect, it } from 'vitest';
import { createRateLimiter } from './rate-limit.ts';

describe('createRateLimiter', () => {
  it('allows up to the limit then blocks', () => {
    const limiter = createRateLimiter(3, 60_000);
    expect(limiter.check('ip')).toBe(true);
    expect(limiter.check('ip')).toBe(true);
    expect(limiter.check('ip')).toBe(true);
    expect(limiter.check('ip')).toBe(false);
  });

  it('tracks keys independently', () => {
    const limiter = createRateLimiter(1, 60_000);
    expect(limiter.check('a')).toBe(true);
    expect(limiter.check('b')).toBe(true);
    expect(limiter.check('a')).toBe(false);
  });

  it('forgets attempts that fall outside the window', () => {
    const limiter = createRateLimiter(1, 0);
    expect(limiter.check('a')).toBe(true);
    expect(limiter.check('a')).toBe(true);
  });
});
