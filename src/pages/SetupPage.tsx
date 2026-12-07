import { useEffect, useState } from 'react';
import type { SubmitEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { createVaultMeta } from '@/lib/crypto/index';
import { useAuth, useVaultData } from '@/lib/vault/session';
import { useTranslation } from '@/lib/i18n/provider';
import { describeError } from '@/lib/vault/errors';
import {
  Button,
  Field,
  LockMark,
  Notice,
  PasswordInput,
  Pill,
  StrengthMeter,
} from '@/components/ui';
import { usePasswordBreach } from '@/lib/vault/breach';

const STRENGTH_KEYS = [
  'strength.empty',
  'strength.weak',
  'strength.fair',
  'strength.strong',
  'strength.veryStrong',
] as const;

interface FieldErrors {
  password?: string;
  confirm?: string;
}

/** First-time vault setup: create the master password. */
export default function SetupPage() {
  const navigate = useNavigate();
  const { status, username, signOut } = useAuth();
  const { api, unlock } = useVaultData();
  const { t } = useTranslation();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const breached = usePasswordBreach(password, api);

  useEffect(() => {
    if (status === 'anonymous') void navigate('/login', { replace: true });
    else if (status === 'unlocked') void navigate('/notes', { replace: true });
  }, [status, navigate]);

  const handleCreate = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    const errors: FieldErrors = {};
    if (!password) errors.password = t('setup.passwordRequired');
    else if (password.length < 12) errors.password = t('setup.passwordMin');
    if (!confirm) errors.confirm = t('setup.confirmRequired');
    else if (password !== confirm) errors.confirm = t('setup.mismatch');
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setBusy(true);
    try {
      const { meta, masterKey } = await createVaultMeta(password);
      const saved = await api.putMeta({ kdf: meta.kdf, verifier: meta.verifier });
      unlock(masterKey, saved);
      void navigate('/notes', { replace: true });
    } catch (error_) {
      setError(describeError(error_, t, 'setup.createFailed'));
    } finally {
      setBusy(false);
    }
  };

  const handleSwitchAccount = async () => {
    await signOut();
    void navigate('/login', { replace: true });
  };

  return (
    <div className="auth glow">
      <form className="auth-card" onSubmit={(event) => void handleCreate(event)}>
        <div className="auth-head">
          <LockMark className="mark-lg" />
          <div>
            <h1 className="h2" style={{ fontSize: 26 }}>
              {t('setup.title')}
            </h1>
            <p className="meta" style={{ marginTop: 4 }}>
              {t('setup.description')}
            </p>
          </div>
          <Pill variant="warn" dot>
            {t('setup.notCreated')}
          </Pill>
        </div>

        <Field label={t('setup.masterLabel')} error={fieldErrors.password}>
          <div className="stack" style={{ gap: 8 }}>
            <PasswordInput
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
            />
            <StrengthMeter value={password} labels={STRENGTH_KEYS.map((key) => t(key))} />
            {breached ? (
              <Notice variant="danger">{t('password.breached', { count: breached })}</Notice>
            ) : null}
          </div>
        </Field>

        <Field label={t('setup.confirmLabel')} error={fieldErrors.confirm}>
          <PasswordInput
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            autoComplete="new-password"
          />
        </Field>

        <Notice variant="warn">{t('setup.noRecovery')}</Notice>

        {error ? <Notice variant="danger">{error}</Notice> : null}

        <Button type="submit" block loading={busy}>
          {t('setup.submit')}
        </Button>

        {username ? (
          <Notice>
            {t('nav.signedInAs', { username })}{' '}
            <button
              type="button"
              onClick={() => void handleSwitchAccount()}
              style={{ color: 'var(--moss-hover)', background: 'none', border: 'none', padding: 0 }}
            >
              {t('setup.useOther')}
            </button>
          </Notice>
        ) : null}

        <p className="auth-foot">
          {t('setup.alreadyHave')} <Link to="/unlock">{t('setup.unlockLink')}</Link>
        </p>
      </form>
    </div>
  );
}
