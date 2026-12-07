import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
} from 'react';
import type { ReactNode } from 'react';
import { DICTIONARY, format } from './strings';
import type { Flavor, Language, TermKey } from './strings';

// Non-secret UI preferences; the only things this app persists. Keys, passwords
// and plaintext never touch storage — see SECURITY.md.
const FLAVOR_KEY = 'swamp-vault:flavor';
const LANGUAGE_KEY = 'swamp-vault:language';

/** Russian is the default; an explicit choice already in localStorage wins. */
const DEFAULT_LANGUAGE: Language = 'ru';

export type Translator = (key: TermKey, vars?: Record<string, string | number>) => string;

export interface TranslationValue {
  language: Language;
  setLanguage: (next: Language) => void;
  flavor: Flavor;
  setFlavor: (next: Flavor) => void;
  t: Translator;
}

const TranslationContext = createContext<TranslationValue | null>(null);

// Preferences live outside React (localStorage), so they are read through
// useSyncExternalStore: the store is the source of truth and notifies every
// subscriber after a write. The server snapshots are unused in this client-only
// build but keep the hook safe if it ever renders on a server again.
const listeners = new Set<() => void>();

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
  };
}

function read(key: string, fallback: string): string {
  if (typeof window === 'undefined') return fallback;
  try {
    return globalThis.localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: string): void {
  if (typeof window !== 'undefined') {
    try {
      globalThis.localStorage.setItem(key, value);
    } catch {
      // ignore storage failures (private mode etc.)
    }
  }
  for (const listener of listeners) listener();
}

const languageSnapshot = (): Language =>
  read(LANGUAGE_KEY, DEFAULT_LANGUAGE) === 'ru' ? 'ru' : 'en';
const flavorSnapshot = (): Flavor => (read(FLAVOR_KEY, 'plain') === 'swamp' ? 'swamp' : 'plain');
const serverLanguage = (): Language => DEFAULT_LANGUAGE;
const serverFlavor = (): Flavor => 'plain';

export function TranslationProvider({ children }: Readonly<{ children: ReactNode }>) {
  const language = useSyncExternalStore(subscribe, languageSnapshot, serverLanguage);
  const flavor = useSyncExternalStore(subscribe, flavorSnapshot, serverFlavor);

  // Keep the document language and title in sync; the title is the only
  // browser chrome the SPA controls, so it follows the selected language too.
  useEffect(() => {
    document.documentElement.lang = language;
    document.title = format(DICTIONARY[language].plain['meta.title']);
  }, [language]);

  const setLanguage = useCallback((next: Language) => write(LANGUAGE_KEY, next), []);
  const setFlavor = useCallback((next: Flavor) => write(FLAVOR_KEY, next), []);

  const t = useCallback<Translator>(
    (key, vars) => format(DICTIONARY[language][flavor][key], vars),
    [language, flavor],
  );

  const value = useMemo<TranslationValue>(
    () => ({ language, setLanguage, flavor, setFlavor, t }),
    [language, setLanguage, flavor, setFlavor, t],
  );

  return <TranslationContext.Provider value={value}>{children}</TranslationContext.Provider>;
}

export function useTranslation(): TranslationValue {
  const context = useContext(TranslationContext);
  if (!context) throw new Error('useTranslation must be used inside TranslationProvider');
  return context;
}
