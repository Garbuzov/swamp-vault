export interface PasswordValues {
  current: string;
  next: string;
  confirm: string;
}

export type FieldErrors<T> = Partial<Record<keyof T, string>>;

export const EMPTY_PASSWORDS: PasswordValues = { current: '', next: '', confirm: '' };

export interface PasswordMessages {
  currentRequired: string;
  nextRequired: string;
  nextMin: string;
  confirmRequired: string;
  mismatch: string;
}

/** Shared client-side validation for both password forms. */
export function validatePasswordForm(
  values: PasswordValues,
  minLength: number,
  messages: PasswordMessages,
): FieldErrors<PasswordValues> {
  const errors: FieldErrors<PasswordValues> = {};
  if (!values.current) errors.current = messages.currentRequired;
  if (!values.next) errors.next = messages.nextRequired;
  else if (values.next.length < minLength) errors.next = messages.nextMin;
  if (!values.confirm) errors.confirm = messages.confirmRequired;
  else if (values.next !== values.confirm) errors.confirm = messages.mismatch;
  return errors;
}
