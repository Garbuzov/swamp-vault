export interface RateLimiter {
  /** Returns true when the attempt is allowed, false when the key is over budget. */
  check(key: string): boolean;
}

/**
 * In-memory, fixed-window limiter. State is per process and resets on restart, so it
 * only suits a single-instance deployment; run multiple replicas behind a load
 * balancer only with a shared store. Entries accumulate per distinct IP and are only
 * dropped once that IP is seen again after the window.
 */
export function createRateLimiter(limit: number, windowMs: number): RateLimiter {
  const hits = new Map<string, number[]>();

  return {
    check(key: string): boolean {
      const now = Date.now();
      const recent = (hits.get(key) ?? []).filter((time) => now - time < windowMs);

      if (recent.length >= limit) {
        hits.set(key, recent);
        return false;
      }

      recent.push(now);
      hits.set(key, recent);
      return true;
    },
  };
}
