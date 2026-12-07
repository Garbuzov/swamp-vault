import { describe, expect, it } from 'vitest';
import { createSessionSigner } from './auth.ts';
import {
  hashPassword,
  isUniqueViolation,
  isUsernameAllowed,
  normalizeUsername,
  verifyPassword,
} from './users.ts';

describe('password hashing', () => {
  it('verifies the right password and rejects a wrong one', async () => {
    const hash = await hashPassword('correct horse battery staple');
    expect(await verifyPassword('correct horse battery staple', hash)).toBe(true);
    expect(await verifyPassword('wrong', hash)).toBe(false);
  });

  it('salts every hash and rejects malformed stored values', async () => {
    const first = await hashPassword('secret');
    const second = await hashPassword('secret');
    expect(first).not.toBe(second);
    expect(await verifyPassword('secret', 'not-a-hash')).toBe(false);
    expect(await verifyPassword('secret', 'scrypt$only-two-parts')).toBe(false);
  });

  it('normalises unicode the same way the crypto core does', async () => {
    const hash = await hashPassword('\u00fc');
    expect(await verifyPassword('u\u0308', hash)).toBe(true);
  });

  it('normalises usernames for lookup and storage', () => {
    expect(normalizeUsername('  Admin ')).toBe('admin');
  });
});

describe('registration allowlist', () => {
  it('is open when no allowlist is configured', () => {
    expect(isUsernameAllowed('anyone', [])).toBe(true);
  });

  it('matches case-insensitively and trims whitespace', () => {
    expect(isUsernameAllowed('  Alice ', ['alice'])).toBe(true);
    expect(isUsernameAllowed('bob', ['alice'])).toBe(false);
  });
});

describe('unique violation detection', () => {
  it('recognises only the Postgres 23505 code', () => {
    expect(isUniqueViolation({ code: '23505' })).toBe(true);
    expect(isUniqueViolation({ code: '23503' })).toBe(false);
    expect(isUniqueViolation(null)).toBe(false);
    expect(isUniqueViolation(new Error('x'))).toBe(false);
  });
});

describe('session signer', () => {
  it('round-trips the user id and epoch', () => {
    const sessions = createSessionSigner('secret', 60_000);
    expect(sessions.verify(sessions.issue('user-1', '3'))).toEqual({
      userId: 'user-1',
      epoch: '3',
    });
  });

  it('rejects tampered, malformed and expired tokens', () => {
    const sessions = createSessionSigner('secret', 60_000);
    const token = sessions.issue('user-1', '1');
    expect(sessions.verify(`${token}x`)).toBeNull();
    expect(sessions.verify(token.split('.').slice(0, 3).join('.'))).toBeNull();
    expect(sessions.verify('')).toBeNull();
    expect(sessions.verify(undefined)).toBeNull();

    const expired = createSessionSigner('secret', -1000);
    expect(expired.verify(expired.issue('user-1', '1'))).toBeNull();
  });

  it('rejects a token signed with another secret', () => {
    const mine = createSessionSigner('secret', 60_000);
    const other = createSessionSigner('other-secret', 60_000);
    expect(mine.verify(other.issue('user-1', '1'))).toBeNull();
  });
});
