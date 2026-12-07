import { useEffect, useState } from 'react';
import type { SubmitEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { unlockVault } from '@/lib/crypto/index';
import { useAuth, useVaultData } from '@/lib/vault/session';
import { useTranslation } from '@/lib/i18n/provider';
import { describeError } from '@/lib/vault/errors';
import { Button, Field, LockMark, Notice, PasswordInput, Pill } from '@/components/ui';

/** Second gate: the master password never leaves the browser. */
export default function UnlockPage() {
  const navigate = useNavigate();
  const { status, username, signOut } = useAuth();
  const { api, unlock } = useVaultData();
  const { t } = useTranslation();
  const [password, setPassword] = useState('');
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (status === 'anonymous') void navigate('/login', { replace: true });
    else if (status === 'unlocked') void navigate('/notes', { replace: true });
  }, [status, navigate]);

  const handleUnlock = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!password) {
      setFieldError(t('unlock.masterRequired'));
      return;
    }
    setBusy(true);
    setError(null);
    setFieldError(undefined);
    try {
      const meta = await api.getMeta();
      if (!meta) {
        // first-time account: the master password has not been created yet
        void navigate('/setup', { replace: true });
        return;
      }
      const masterKey = await unlockVault(password, meta);
      if (!masterKey) {
        setError(t('unlock.wrongMaster'));
        return;
      }
      unlock(masterKey, meta);
      void navigate('/notes', { replace: true });
    } catch (error_) {
      setError(describeError(error_, t, 'unlock.loadFailed'));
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
      <form className="auth-card" onSubmit={(event) => void handleUnlock(event)}>
        <div className="auth-head">
          <LockMark className="mark-lg" />
          <div>
            <h1 className="h2" style={{ fontSize: 26 }}>
              {t('unlock.title')}
            </h1>
            <p className="meta" style={{ marginTop: 4 }}>
              {t('unlock.description')}
            </p>
          </div>
          <Pill variant="moss" dot>
            {t('nav.locked')}
          </Pill>
        </div>

        <Field label={t('unlock.masterLabel')} error={fieldError}>
          <PasswordInput
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="off"
          />
        </Field>

        {error ? <Notice variant="danger">{error}</Notice> : null}

        <Button type="submit" block loading={busy}>
          {t('unlock.submit')}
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
      </form>
    </div>
  );
}
