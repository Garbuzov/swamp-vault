import type { SubmitEvent } from 'react';
import { Button, Disclose, Field, Notice, PasswordInput } from '@/components/ui';
import { useTranslation } from '@/lib/i18n/provider';
import type { FieldErrors, PasswordValues } from './shared';

export interface MasterPasswordSectionProps {
  open: boolean;
  onToggle: () => void;
  values: PasswordValues;
  errors: FieldErrors<PasswordValues>;
  error: string | null;
  busy: boolean;
  breached: number | null;
  onChange: (field: keyof PasswordValues, value: string) => void;
  onSubmit: (event: SubmitEvent<HTMLFormElement>) => void;
}

/** Rotating the master password re-wraps every record key on the server. */
export function MasterPasswordSection({
  open,
  onToggle,
  values,
  errors,
  error,
  busy,
  breached,
  onChange,
  onSubmit,
}: Readonly<MasterPasswordSectionProps>) {
  const { t } = useTranslation();

  return (
    <section className="card-panel stack" style={{ gap: 18 }}>
      <div>
        <h3 className="h3">{t('password.masterCard')}</h3>
        <p className="meta" style={{ marginTop: 4 }}>
          {t('password.masterDesc')}
        </p>
      </div>
      <Disclose label={t('password.masterSubmit')} open={open} onToggle={onToggle}>
        <form className="stack" style={{ gap: 18 }} onSubmit={onSubmit}>
          <Field label={t('password.masterCurrent')} error={errors.current}>
            <PasswordInput
              value={values.current}
              onChange={(event) => onChange('current', event.target.value)}
              autoComplete="off"
            />
          </Field>
          <Field label={t('password.masterNext')} error={errors.next}>
            <PasswordInput
              value={values.next}
              onChange={(event) => onChange('next', event.target.value)}
              autoComplete="off"
            />
          </Field>
          {breached ? (
            <Notice variant="danger">{t('password.breached', { count: breached })}</Notice>
          ) : null}
          <Field label={t('password.masterConfirm')} error={errors.confirm}>
            <PasswordInput
              value={values.confirm}
              onChange={(event) => onChange('confirm', event.target.value)}
              autoComplete="off"
            />
          </Field>
          {error ? <Notice variant="danger">{error}</Notice> : null}
          <div>
            <Button type="submit" loading={busy}>
              {t('password.masterUpdate')}
            </Button>
          </div>
        </form>
      </Disclose>
    </section>
  );
}
