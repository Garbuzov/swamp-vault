import { useEffect, useState } from 'react';
import { quickScore, scorePassword } from '@/lib/vault/strength';

interface StrengthMeterProps {
  value: string;
  /** Five translated labels, from empty to very strong. */
  labels: readonly string[];
}

export function StrengthMeter({ value, labels }: Readonly<StrengthMeterProps>) {
  const [score, setScore] = useState(() => quickScore(value));

  useEffect(() => {
    setScore(quickScore(value));
    if (!value) return;
    let cancelled = false;
    void scorePassword(value).then((next) => {
      if (!cancelled) setScore(next);
    });
    return () => {
      cancelled = true;
    };
  }, [value]);

  return (
    <>
      <div className="meter" data-score={score} aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </div>
      <span className="meter-label" aria-live="polite">
        {labels[score] ?? labels[0]}
      </span>
    </>
  );
}
