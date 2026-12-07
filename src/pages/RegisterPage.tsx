import { useEffect, useRef, useState } from 'react';
import type { SubmitEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth, useVaultData } from '@/lib/vault/session';
import { useTranslation } from '@/lib/i18n/provider';
import { describeError } from '@/lib/vault/errors';
import { Button, Field, Input, LockMark, Notice, PasswordInput } from '@/components/ui';

interface FieldErrors {
  username?: string;
  password?: string;
  confirm?: string;
}

const USERNAME_RE = /^[A-Za-z0-9._-]{3,32}$/;

export default function RegisterPage() {
  const navigate = useNavigate();
  const { status, authenticate } = useAuth();
  const { api } = useVaultData();
  const { t } = useTranslation();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Once this page submits, the account exists and the redirect must go to
  // /setup, not /notes: the status effect below otherwise races the submit
  // navigation and bounces a brand-new account through /notes -> /unlock.
  const submitted = useRef(false);

  useEffect(() => {
    if (submitted.current) return;
    if (status === 'locked' || status === 'unlocked') void navigate('/notes', { replace: true });
  }, [status, navigate]);

  const handleSubmit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    const nextErrors: FieldErrors = {};
    if (!username.trim()) nextErrors.username = t('register.usernameRequired');
    else if (!USERNAME_RE.test(username.trim()))
      nextErrors.username = t('register.usernamePattern');
    if (!password) nextErrors.password = t('register.passwordRequired');
    else if (password.length < 10) nextErrors.password = t('register.passwordMin');
    if (!confirm) nextErrors.confirm = t('register.repeatRequired');
    else if (password !== confirm) nextErrors.confirm = t('register.mismatch');
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setBusy(true);
    try {
      const session = await api.register(username.trim(), password);
      submitted.current = true;
      authenticate(session.username ?? username.trim());
      void navigate('/setup', { replace: true });
    } catch (error_) {
      setError(describeError(error_, t, 'register.failed'));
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
              {t('register.title')}
            </h1>
            <p className="meta" style={{ marginTop: 4 }}>
              {t('register.description')}
            </p>
          </div>
        </div>

        <div className="stack" style={{ gap: 18 }}>
          <Field label={t('register.username')} htmlFor="reg-user" error={fieldErrors.username}>
            <Input
              id="reg-user"
              mono
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              autoComplete="username"
              spellCheck={false}
            />
          </Field>

          <Field label={t('register.password')} htmlFor="reg-pass" error={fieldErrors.password}>
            <PasswordInput
              id="reg-pass"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
            />
          </Field>

          <Field label={t('register.repeat')} htmlFor="reg-confirm" error={fieldErrors.confirm}>
            <PasswordInput
              id="reg-confirm"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              autoComplete="new-password"
            />
          </Field>
        </div>

        {error ? <Notice variant="danger">{error}</Notice> : null}

        <Button type="submit" block loading={busy}>
          {t('register.submit')}
        </Button>

        <p className="auth-foot">
          {t('register.haveAccount')} <Link to="/login">{t('register.signInLink')}</Link>
        </p>
      </form>
    </div>
  );
}
