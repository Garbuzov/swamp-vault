import { useId } from 'react';
import type { ReactNode } from 'react';
import { ChevronDownIcon } from './icons';

interface DiscloseProps {
  label: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}

export function Disclose({ label, open, onToggle, children }: Readonly<DiscloseProps>) {
  const id = useId();

  return (
    <div>
      <button
        type="button"
        className={['disclose', open ? 'is-open' : ''].filter(Boolean).join(' ')}
        aria-expanded={open}
        aria-controls={id}
        onClick={onToggle}
      >
        <span>{label}</span>
        <ChevronDownIcon className="disclose-ico" />
      </button>
      <div className="disclose-body stack" id={id} hidden={!open} style={{ gap: 18 }}>
        {children}
      </div>
    </div>
  );
}
