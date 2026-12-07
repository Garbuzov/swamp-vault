import type { HTMLAttributes, ReactNode } from 'react';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  panel?: boolean;
  children: ReactNode;
}

export function Card({ panel = false, className = '', children, ...rest }: Readonly<CardProps>) {
  return (
    <div className={[panel ? 'card-panel' : 'card', className].filter(Boolean).join(' ')} {...rest}>
      {children}
    </div>
  );
}
