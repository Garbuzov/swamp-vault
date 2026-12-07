import { useEffect, useState } from 'react';
import type { SubmitEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth, useVaultData } from '@/lib/vault/session';
import { useTranslation } from '@/lib/i18n/provider';
import { describeError } from '@/lib/vault/errors';
import { Button, Field, Input, LockMark, Notice, PasswordInput } from '@/components/ui';

interface FieldErrors {
  username?: string;
  password?: string;
}

export default function LoginPage() {
  const navigate = useNavigate();
  const { status, authenticate } = useAuth();
  const { api } = useVaultData();
  const { t } = useTranslation();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // a live cookie means this step is already done
    if (status === 'locked' || status === 'unlocked') void navigate('/unlock', { replace: true });
  }, [status, navigate]);

  const handleSubmit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    const nextErrors: FieldErrors = {};
    if (!username.trim()) nextErrors.username = t('login.usernameRequired');
    if (!password) nextErrors.password = t('login.passwordRequired');
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setBusy(true);
    try {
      const trimmed = username.trim();
      const session = await api.login(trimmed, password);
      if (!session.authenticated) {
        setError(t('login.wrongCredentials'));
        return;
      }
      authenticate(session.username ?? trimmed);
      void navigate('/unlock', { replace: true });
    } catch (error_) {
      setError(describeError(error_, t, 'login.failed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth glow">
      <form className="auth-card" onSubmit={(event) => void handleSubmit(event)}>
        <div className="auth-head">
          <LockMark className="mark-lg" />
          <div>
            <h1 className="h2" style={{ fontSize: 26 }}>
              {t('login.title')}
            </h1>
            <p className="meta" style={{ marginTop: 4 }}>
              {t('login.description')}
            </p>
          </div>
        </div>

        <div className="stack" style={{ gap: 18 }}>
          <Field label={t('login.username')} htmlFor="login-user" error={fieldErrors.username}>
            <Input
              id="login-user"
              mono
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              autoComplete="username"
              spellCheck={false}
            />
          </Field>

          <Field label={t('login.password')} htmlFor="login-pass" error={fieldErrors.password}>
            <PasswordInput
              id="login-pass"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
            />
          </Field>
        </div>

        {error ? <Notice variant="danger">{error}</Notice> : null}

        <Button type="submit" block loading={busy}>
          {t('login.submit')}
        </Button>

        <p className="auth-foot">
          {t('login.noAccount')} <Link to="/register">{t('login.createLink')}</Link>
        </p>
      </form>
    </div>
  );
}
