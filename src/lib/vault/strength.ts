import type { ZxcvbnFactory } from '@zxcvbn-ts/core';

let enginePromise: Promise<ZxcvbnFactory> | null = null;

async function loadEngine(): Promise<ZxcvbnFactory> {
  if (!enginePromise) {
    enginePromise = (async () => {
      // Only the common dictionaries ship: language-en alone is ~600 kB gzip.
      // score is all we render, so the default plain-key translations are fine.
      const [core, common] = await Promise.all([
        import('@zxcvbn-ts/core'),
        import('@zxcvbn-ts/language-common'),
      ]);
      return new core.ZxcvbnFactory({
        dictionary: common.dictionary,
        graphs: common.adjacencyGraphs,
      });
    })();
  }
  return enginePromise;
}

/** Cheap placeholder shown until the zxcvbn dictionaries finish loading. */
export function quickScore(value: string): number {
  if (!value) return 0;
  let score = 0;
  if (value.length >= 8) score += 1;
  if (value.length >= 12) score += 1;
  if (/[A-Z]/.test(value) && /[a-z]/.test(value)) score += 1;
  if (/\d/.test(value) && /[^A-Za-z0-9]/.test(value)) score += 1;
  return Math.min(score, 4);
}

/** 0..4 from zxcvbn; loaded lazily so the dictionaries stay out of the main bundle. */
export async function scorePassword(password: string): Promise<number> {
  if (!password) return 0;
  const engine = await loadEngine();
  return engine.check(password).score;
}
