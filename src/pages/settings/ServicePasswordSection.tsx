import type { SubmitEvent } from 'react';
import { Button, Disclose, Field, Notice, PasswordInput } from '@/components/ui';
import { useTranslation } from '@/lib/i18n/provider';
import type { FieldErrors, PasswordValues } from './shared';

export interface ServicePasswordSectionProps {
  open: boolean;
  onToggle: () => void;
  values: PasswordValues;
  errors: FieldErrors<PasswordValues>;
  error: string | null;
  busy: boolean;
  onChange: (field: keyof PasswordValues, value: string) => void;
  onSubmit: (event: SubmitEvent<HTMLFormElement>) => void;
}

/** The service password guards the account, not the vault contents. */
export function ServicePasswordSection({
  open,
  onToggle,
  values,
  errors,
  error,
  busy,
  onChange,
  onSubmit,
}: Readonly<ServicePasswordSectionProps>) {
  const { t } = useTranslation();

  return (
    <section className="card-panel stack" style={{ gap: 18 }}>
      <div>
        <h3 className="h3">{t('password.serviceCard')}</h3>
        <p className="meta" style={{ marginTop: 4 }}>
          {t('password.serviceDesc')}
        </p>
      </div>
      <Disclose label={t('password.serviceSubmit')} open={open} onToggle={onToggle}>
        <form className="stack" style={{ gap: 18 }} onSubmit={onSubmit}>
          <Field label={t('password.serviceCurrent')} error={errors.current}>
            <PasswordInput
              value={values.current}
              onChange={(event) => onChange('current', event.target.value)}
              autoComplete="current-password"
            />
          </Field>
          <Field label={t('password.serviceNext')} error={errors.next}>
            <PasswordInput
              value={values.next}
              onChange={(event) => onChange('next', event.target.value)}
              autoComplete="new-password"
            />
          </Field>
          <Field label={t('password.serviceConfirm')} error={errors.confirm}>
            <PasswordInput
              value={values.confirm}
              onChange={(event) => onChange('confirm', event.target.value)}
              autoComplete="new-password"
            />
          </Field>
          {error ? <Notice variant="danger">{error}</Notice> : null}
          <div>
            <Button type="submit" loading={busy}>
              {t('password.serviceUpdate')}
            </Button>
          </div>
        </form>
      </Disclose>
    </section>
  );
}
