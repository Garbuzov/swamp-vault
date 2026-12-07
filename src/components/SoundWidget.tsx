import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from '@/lib/i18n/provider';
import { MAX_DEPTH_METERS, subscribeDepth } from '@/lib/landing/depth';
import { createSoundEngine } from '@/lib/landing/sound';
import type { SoundEngine } from '@/lib/landing/sound';

/**
 * Fixed sound widget in the corner. The label is written imperatively: it
 * follows the scroll depth on every frame, and routing that through React
 * state would re-render the whole page while scrolling.
 */
export function SoundWidget() {
  const { t } = useTranslation();
  const [enabled, setEnabled] = useState(false);
  const [loaded, setLoaded] = useState(0);
  const engineRef = useRef<SoundEngine | null>(null);
  const progressRef = useRef(0);
  const stateRef = useRef<HTMLSpanElement>(null);

  const ensureEngine = useCallback((): SoundEngine => {
    if (engineRef.current) return engineRef.current;
    const engine = createSoundEngine({ onField: setLoaded });
    engine.setDepth(progressRef.current);
    engineRef.current = engine;
    return engine;
  }, []);

  const label = useCallback((): string => {
    if (!enabled) return t('landing.soundOff');
    if (loaded === 0) return t('landing.soundNoFiles');
    return t('landing.soundDepth', { meters: (progressRef.current * MAX_DEPTH_METERS).toFixed(1) });
  }, [enabled, loaded, t]);

  useEffect(() => {
    if (stateRef.current) stateRef.current.textContent = label();
  }, [label]);

  useEffect(
    () =>
      subscribeDepth((progress) => {
        progressRef.current = progress;
        engineRef.current?.setDepth(progress);
        if (stateRef.current) stateRef.current.textContent = label();
      }),
    [label],
  );

  useEffect(
    () => () => {
      engineRef.current?.dispose();
      engineRef.current = null;
    },
    [],
  );

  const onToggle = () => {
    const engine = ensureEngine();
    engine.setDepth(progressRef.current);
    setEnabled(engine.toggle());
  };

  const onVolume = (value: number) => {
    ensureEngine().setVolume(value / 100);
  };

  return (
    <aside className={enabled ? 'sound is-on' : 'sound'} aria-label={t('landing.soundAria')}>
      <button
        className="sound-toggle"
        type="button"
        aria-pressed={enabled}
        aria-label={t(enabled ? 'landing.soundToggleOn' : 'landing.soundToggleOff')}
        onClick={onToggle}
      >
        <svg
          className="ico-off"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M4 9v6h4l5 4V5L8 9H4Z" />
          <path d="M17 9l4 6M21 9l-4 6" />
        </svg>
        <svg
          className="ico-on"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M4 9v6h4l5 4V5L8 9H4Z" />
          <path d="M17 8.5a5 5 0 0 1 0 7" />
          <path d="M19.5 6a8 8 0 0 1 0 12" />
        </svg>
      </button>
      <input
        className="sound-vol"
        type="range"
        min="0"
        max="100"
        defaultValue={60}
        aria-label={t('landing.soundVolume')}
        onChange={(event) => onVolume(event.currentTarget.valueAsNumber)}
      />
      <span ref={stateRef} className="sound-state mono" />
    </aside>
  );
}
