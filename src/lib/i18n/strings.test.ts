import { describe, expect, it } from 'vitest';
import { DICTIONARY, format } from './strings';
import type { Language, TermKey } from './strings';

const LANGUAGES = Object.keys(DICTIONARY) as Language[];
const FLAVORS = ['plain', 'swamp'] as const;

describe('translation dictionaries', () => {
  it('defines every key in every language and flavor', () => {
    const keys = Object.keys(DICTIONARY.en.plain) as TermKey[];
    for (const language of LANGUAGES) {
      for (const flavor of FLAVORS) {
        for (const key of keys) {
          expect(DICTIONARY[language][flavor][key], `${language}.${flavor}.${key}`).toBeTypeOf(
            'string',
          );
        }
      }
    }
  });

  it('keeps every dictionary key set identical to en.plain', () => {
    const reference = new Set(Object.keys(DICTIONARY.en.plain));
    for (const language of LANGUAGES) {
      for (const flavor of FLAVORS) {
        const keys = Object.keys(DICTIONARY[language][flavor]);
        expect(keys).toHaveLength(reference.size);
        for (const key of keys) expect(reference.has(key)).toBe(true);
      }
    }
  });

  it('translates on the language axis', () => {
    expect(DICTIONARY.en.plain['nav.vault']).toBe('Vault');
    expect(DICTIONARY.ru.plain['nav.vault']).toBe('Хранилище');
    expect(DICTIONARY.en.plain['notes.save']).not.toBe(DICTIONARY.ru.plain['notes.save']);
  });

  it('flavorizes independently of the language', () => {
    expect(DICTIONARY.en.swamp['notes.save']).toBe('Submerge');
    expect(DICTIONARY.ru.swamp['notes.save']).toBe('Притопить');
    expect(DICTIONARY.ru.swamp['notes.delete']).toBe('Утопить');
  });

  it('leaves security-relevant labels plain in every flavor', () => {
    for (const language of LANGUAGES) {
      expect(DICTIONARY[language].swamp['unlock.masterLabel']).toBe(
        DICTIONARY[language].plain['unlock.masterLabel'],
      );
      expect(DICTIONARY[language].swamp['notes.importDesc']).toBe(
        DICTIONARY[language].plain['notes.importDesc'],
      );
    }
  });
});

describe('format', () => {
  it('interpolates named placeholders', () => {
    expect(format('Signed in as {username}', { username: 'alice' })).toBe('Signed in as alice');
  });

  it('interpolates placeholders in Russian', () => {
    expect(format('Вы вошли как {username}', { username: 'алёша' })).toBe('Вы вошли как алёша');
  });

  it('returns the template untouched without vars', () => {
    expect(format('Vault')).toBe('Vault');
  });

  it('replaces unknown placeholders with an empty string', () => {
    expect(format('Hi {name}', {})).toBe('Hi ');
  });
});
