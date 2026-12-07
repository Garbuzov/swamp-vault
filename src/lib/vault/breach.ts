import { useEffect, useState } from 'react';
import type { BreachChecker } from '@/lib/api/vault-api';
import { bytesToHex, utf8ToBytes } from '@/lib/crypto/encoding';

/** SHA-1 of the password, split into the 5-char prefix and the 35-char suffix. */
export async function hashForHibp(password: string): Promise<{ prefix: string; suffix: string }> {
  const digest = await crypto.subtle.digest('SHA-1', utf8ToBytes(password));
  const hex = bytesToHex(new Uint8Array(digest)).toUpperCase();
  return { prefix: hex.slice(0, 5), suffix: hex.slice(5) };
}

/** How many times the password appears in known breaches (0 = clean). */
export async function checkPasswordBreach(
  password: string,
  checker: BreachChecker,
): Promise<number> {
  const { prefix, suffix } = await hashForHibp(password);
  const range = await checker.checkPassword(prefix);
  return range.entries.find((entry) => entry.suffix === suffix)?.count ?? 0;
}

/**
 * Debounced breach count for a password being typed. Only the 5-char SHA-1 prefix
 * leaves the browser. Returns null when clean, empty, or the check is unavailable.
 */
export function usePasswordBreach(password: string, checker: BreachChecker): number | null {
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    if (!password) {
      setCount(null);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      void checkPasswordBreach(password, checker)
        .then((hits) => {
          if (!cancelled) setCount(hits > 0 ? hits : null);
        })
        .catch(() => {
          // HIBP unreachable: fail open and show nothing rather than block the user
          if (!cancelled) setCount(null);
        });
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [password, checker]);

  return count;
}
