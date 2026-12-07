import type { ReactNode } from 'react';
import { InfoIcon, WarningIcon } from './icons';

type NoticeVariant = 'info' | 'warn' | 'danger' | 'lime' | 'accent';

const VARIANT: Record<NoticeVariant, string> = {
  info: '',
  warn: 'notice-warn',
  danger: 'notice-danger',
  lime: 'notice-lime',
  accent: 'notice-accent',
};

function iconFor(variant: NoticeVariant) {
  return variant === 'warn' ? <WarningIcon size={16} /> : <InfoIcon size={16} />;
}

interface NoticeProps {
  variant?: NoticeVariant;
  className?: string;
  children: ReactNode;
}

export function Notice({ variant = 'info', className = '', children }: Readonly<NoticeProps>) {
  return (
    <div
      className={['notice', VARIANT[variant], className].filter(Boolean).join(' ')}
      // errors are rendered dynamically after a failed action; announce them
      role={variant === 'danger' ? 'alert' : undefined}
    >
      {iconFor(variant)}
      <span>{children}</span>
    </div>
  );
}
