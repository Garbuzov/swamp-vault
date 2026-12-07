import { useEffect, useRef } from 'react';
import type { ReactNode, RefObject } from 'react';
import { IconButton } from './Button';
import { CloseIcon } from './icons';

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

function useOpenEffects(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);
}

/**
 * Traps Tab inside the dialog while it is open and restores focus to the trigger
 * on close, so keyboard users cannot tab behind the overlay.
 */
function useDialogFocus(open: boolean, container: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;

    const getFocusable = () =>
      [...(container.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])].filter(
        (element) => element.getClientRects().length > 0,
      );

    getFocusable()[0]?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const focusable = getFocusable();
      if (focusable.length === 0) {
        event.preventDefault();
        return;
      }
      const [first] = focusable;
      const last = focusable.at(-1);
      const active = document.activeElement;
      const escaped = !container.current?.contains(active);

      if (event.shiftKey) {
        if (active === first || escaped) {
          event.preventDefault();
          last?.focus();
        }
      } else if (escaped || (last !== undefined && active === last)) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      previouslyFocused?.focus();
    };
  }, [open, container]);
}

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  footer?: ReactNode;
  children: ReactNode;
}

export function Modal({ open, onClose, title, subtitle, footer, children }: Readonly<ModalProps>) {
  const container = useRef<HTMLDivElement>(null);
  useOpenEffects(open, onClose);
  useDialogFocus(open, container);
  if (!open) return null;

  return (
    <>
      <div className="scrim" onClick={onClose} />
      <div ref={container} className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <div>
            <h2 className="h3">{title}</h2>
            {subtitle ? (
              <p className="meta" style={{ marginTop: 3 }}>
                {subtitle}
              </p>
            ) : null}
          </div>
          <IconButton label="Close" onClick={onClose}>
            <CloseIcon size={16} />
          </IconButton>
        </div>
        <div className="modal-body">{children}</div>
        {footer ? <div className="modal-foot">{footer}</div> : null}
      </div>
    </>
  );
}

/** Back-compat alias while screens migrate off the old drawer. */
export const Drawer = Modal;

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  actions?: ReactNode;
}

export function Dialog({ open, onClose, title, children, actions }: Readonly<DialogProps>) {
  const container = useRef<HTMLDivElement>(null);
  useOpenEffects(open, onClose);
  useDialogFocus(open, container);
  if (!open) return null;

  return (
    <>
      <div className="scrim" onClick={onClose} />
      <div ref={container} className="dialog" role="dialog" aria-modal="true" aria-label={title}>
        <h2 className="h3">{title}</h2>
        {children}
        {actions ? <div className="dialog-actions">{actions}</div> : null}
      </div>
    </>
  );
}
