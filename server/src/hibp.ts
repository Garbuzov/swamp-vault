export interface HibpEntry {
  /** 35 uppercase hex characters (the part after the 5-char prefix). */
  suffix: string;
  count: number;
}

const HIBP_URL = 'https://api.pwnedpasswords.com/range/';

/** Parses HIBP's "SUFFIX:COUNT" range response, skipping malformed lines. */
export function parseHibpRange(text: string): HibpEntry[] {
  const entries: HibpEntry[] = [];
  for (const line of text.split(/\r?\n/)) {
    const [suffix, count] = line.split(':');
    if (!suffix || count === undefined) continue;
    const parsed = Number(count);
    if (!Number.isInteger(parsed) || parsed < 0) continue;
    entries.push({ suffix: suffix.trim().toUpperCase(), count: parsed });
  }
  return entries;
}

export interface HibpCache {
  get(prefix: string): HibpEntry[] | undefined;
  set(prefix: string, entries: HibpEntry[]): void;
}

/** In-memory k-anonymity cache with a TTL and a hard size cap. */
export function createHibpCache(
  ttlMs: number,
  maxEntries = 1024,
  now: () => number = Date.now,
): HibpCache {
  const store = new Map<string, { expiresAt: number; entries: HibpEntry[] }>();
  return {
    get(prefix) {
      const hit = store.get(prefix);
      if (!hit) return undefined;
      if (hit.expiresAt <= now()) {
        store.delete(prefix);
        return undefined;
      }
      return hit.entries;
    },
    set(prefix, entries) {
      if (store.size >= maxEntries) {
        const oldest = store.keys().next().value;
        if (oldest !== undefined) store.delete(oldest);
      }
      store.set(prefix, { expiresAt: now() + ttlMs, entries });
    },
  };
}

/** Fetches one HIBP range. Only the 5-char prefix is sent; the password never is. */
export async function fetchHibpRange(
  prefix: string,
  fetchImpl: typeof fetch = fetch,
): Promise<HibpEntry[]> {
  const response = await fetchImpl(`${HIBP_URL}${prefix.toUpperCase()}`, {
    headers: { 'User-Agent': 'swamp-vault' },
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) {
    throw new Error(`HIBP responded with ${response.status}`);
  }
  return parseHibpRange(await response.text());
}
