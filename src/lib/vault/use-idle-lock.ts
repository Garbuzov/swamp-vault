import { useEffect } from 'react';

export const IDLE_TIMEOUT_MS = 5 * 60 * 1000;

const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const;

/**
 * Calls `onIdle` after inactivity, including time spent in a background tab where
 * timers are throttled: elapsed wall-clock is measured on visibility change.
 */
export function useIdleLock(active: boolean, onIdle: () => void): void {
  useEffect(() => {
    if (!active) return;

    let timer: ReturnType<typeof setTimeout> | null = null;
    let hiddenAt: number | null = null;

    const clear = () => {
      if (timer === null) {
        return;
      }

      clearTimeout(timer);
      timer = null;
    };

    const arm = () => {
      clear();
      timer = setTimeout(onIdle, IDLE_TIMEOUT_MS);
    };

    const onActivity = () => arm();

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt = Date.now();
        return;
      }
      const away = hiddenAt === null ? 0 : Date.now() - hiddenAt;
      hiddenAt = null;
      if (away >= IDLE_TIMEOUT_MS) onIdle();
      else arm();
    };

    for (const event of ACTIVITY_EVENTS) {
      globalThis.addEventListener(event, onActivity, { passive: true });
    }
    document.addEventListener('visibilitychange', onVisibilityChange);
    arm();

    return () => {
      clear();
      for (const event of ACTIVITY_EVENTS) {
        globalThis.removeEventListener(event, onActivity);
      }
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [active, onIdle]);
}
