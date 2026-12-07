import type { ReactNode } from 'react';

type PillVariant = 'moss' | 'lime' | 'subtle' | 'warn' | 'danger';

const VARIANT: Record<PillVariant, string> = {
  moss: 'pill-moss',
  lime: 'pill-lime',
  subtle: 'pill-subtle',
  warn: 'pill-warn',
  danger: 'pill-danger',
};

interface PillProps {
  variant?: PillVariant;
  dot?: boolean;
  children: ReactNode;
}

export function Pill({ variant = 'subtle', dot = false, children }: Readonly<PillProps>) {
  return (
    <span className={['pill', VARIANT[variant]].join(' ')}>
      {dot ? <span className="pill-dot" /> : null}
      {children}
    </span>
  );
}
