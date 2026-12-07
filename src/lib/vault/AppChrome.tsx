import type { ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from './session';
import { useTranslation } from '@/lib/i18n/provider';
import { APP_NAME } from '@/lib/i18n/strings';
import { Button } from '@/components/ui';
import { LanguageToggle, LockMark, SettingsIcon, VaultIcon } from '@/components/ui';

const LINKS = [
  { href: '/notes', key: 'nav.vault' as const, icon: VaultIcon },
  { href: '/settings', key: 'nav.settings' as const, icon: SettingsIcon },
];

const PRODUCT_PATHS = ['/notes', '/settings'];

export function AppChrome({ children }: Readonly<{ children: ReactNode }>) {
  const { status, signOut } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const signedIn = status === 'locked' || status === 'unlocked';
  const showShell =
    signedIn && PRODUCT_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));

  if (!showShell) {
    return <>{children}</>;
  }

  const handleSignOut = async () => {
    await signOut();
    void navigate('/login', { replace: true });
  };

  return (
    <div className="app">
      <header className="appbar">
        <div className="appbar-inner">
          <Link className="brand" to="/" aria-label={APP_NAME}>
            <LockMark className="mark" />
            <span className="brand-name">
              Swamp<b>Vault</b>
            </span>
          </Link>

          <nav className="nav" aria-label={APP_NAME}>
            {LINKS.map((link) => {
              const Icon = link.icon;
              const active = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  to={link.href}
                  className={active ? 'active' : ''}
                  aria-current={active ? 'page' : undefined}
                >
                  <Icon className="nav-ico" />
                  <span className="nav-label">{t(link.key)}</span>
                </Link>
              );
            })}
          </nav>

          <div className="spacer" />

          <LanguageToggle />

          <Button variant="secondary" size="sm" onClick={() => void handleSignOut()}>
            {t('nav.signOut')}
          </Button>
        </div>
      </header>

      {children}
    </div>
  );
}
