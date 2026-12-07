import { describe, expect, it } from 'vitest';
import { generatePassword } from './password';

describe('generatePassword', () => {
  it('honours the requested length', () => {
    for (const length of [8, 12, 20, 40, 128]) {
      expect(generatePassword({ length })).toHaveLength(length);
    }
  });

  it('clamps out-of-range lengths', () => {
    expect(generatePassword({ length: 3 })).toHaveLength(8);
    expect(generatePassword({ length: 500 })).toHaveLength(128);
  });

  it('always contains an uppercase, lowercase and digit character', () => {
    for (let i = 0; i < 50; i++) {
      const value = generatePassword({ length: 12 });
      expect(value).toMatch(/[A-Z]/);
      expect(value).toMatch(/[a-z]/);
      expect(value).toMatch(/\d/);
    }
  });

  it('includes a symbol by default and can omit symbols', () => {
    for (let i = 0; i < 30; i++) {
      expect(generatePassword({ length: 24 })).toMatch(/[^A-Za-z0-9]/);
      expect(generatePassword({ length: 24, symbols: false })).toMatch(/^[A-Za-z0-9]+$/);
    }
  });

  it('does not repeat values', () => {
    const values = new Set(Array.from({ length: 100 }, () => generatePassword({ length: 24 })));
    expect(values.size).toBe(100);
  });
});
