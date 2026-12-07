import { createContext, useContext, useId, useState } from 'react';
import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react';
import { EyeIcon, EyeOffIcon } from './icons';

// A Field generates an id and shares it with any Input/PasswordInput/TextArea
// inside, so the label's `for` always matches without threading ids by hand.
// It also shares the message id and validity, so the control is programmatically
// linked to its error/hint (`aria-describedby` / `aria-invalid`).
interface FieldContextValue {
  id: string;
  /** id of the hint or error element, when one is rendered. */
  messageId?: string;
  invalid: boolean;
}

const FieldIdContext = createContext<FieldContextValue | undefined>(undefined);

interface FieldProps {
  label: string;
  htmlFor?: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}

/** Error wins over hint: a field never shows both, and the id stays stable. */
function FieldMessage({
  error,
  hint,
  id,
}: Readonly<{ error?: string; hint?: string; id: string }>) {
  if (error) {
    return (
      <span className="error" id={id} role="alert">
        {error}
      </span>
    );
  }
  if (hint) {
    return (
      <span className="hint" id={id}>
        {hint}
      </span>
    );
  }
  return null;
}

export function Field({ label, htmlFor, hint, error, children }: Readonly<FieldProps>) {
  const generated = useId();
  const id = htmlFor ?? generated;
  const messageId = `${generated}-message`;
  const hasMessage = Boolean(error || hint);

  const context: FieldContextValue = {
    id,
    messageId: hasMessage ? messageId : undefined,
    invalid: Boolean(error),
  };

  return (
    <FieldIdContext.Provider value={context}>
      <div className="field">
        <label htmlFor={id}>{label}</label>
        {children}
        <FieldMessage error={error} hint={hint} id={messageId} />
      </div>
    </FieldIdContext.Provider>
  );
}

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  mono?: boolean;
}

export function Input({ mono = false, className = '', id, ...rest }: Readonly<InputProps>) {
  const field = useContext(FieldIdContext);
  return (
    <input
      id={id ?? field?.id}
      className={['input', mono ? 'mono' : '', className].filter(Boolean).join(' ')}
      {...rest}
      aria-describedby={rest['aria-describedby'] ?? field?.messageId}
      aria-invalid={rest['aria-invalid'] ?? (field?.invalid || undefined)}
    />
  );
}

interface PasswordInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  mono?: boolean;
}

export function PasswordInput({ mono = true, ...rest }: Readonly<PasswordInputProps>) {
  const [show, setShow] = useState(false);
  const label = show ? 'Hide password' : 'Show password';

  return (
    <div className="input-wrap">
      <Input type={show ? 'text' : 'password'} mono={mono} spellCheck={false} {...rest} />
      <button
        type="button"
        className="eye"
        onClick={() => setShow((value) => !value)}
        aria-label={label}
        aria-pressed={show}
      >
        {show ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
      </button>
    </div>
  );
}

interface TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  mono?: boolean;
}

export function TextArea({ mono = false, className = '', id, ...rest }: Readonly<TextAreaProps>) {
  const field = useContext(FieldIdContext);
  return (
    <textarea
      id={id ?? field?.id}
      className={['textarea', mono ? 'mono' : '', className].filter(Boolean).join(' ')}
      {...rest}
      aria-describedby={rest['aria-describedby'] ?? field?.messageId}
      aria-invalid={rest['aria-invalid'] ?? (field?.invalid || undefined)}
    />
  );
}
