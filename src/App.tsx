import { lazy, Suspense, useMemo } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { LanguageToggle, Spinner, ToastProvider } from '@/components/ui';
import { API_BASE_URL } from '@/lib/api/config';
import { createVaultApi } from '@/lib/api/vault-api';
import { TranslationProvider } from '@/lib/i18n/provider';
import { AppChrome } from '@/lib/vault/AppChrome';
import { VaultProvider } from '@/lib/vault/session';

const LandingPage = lazy(() => import('./pages/LandingPage'));
const TechPage = lazy(() => import('./pages/TechPage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const SetupPage = lazy(() => import('./pages/SetupPage'));
const UnlockPage = lazy(() => import('./pages/UnlockPage'));
const NotesPage = lazy(() => import('./pages/NotesPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));

const AUTH_PATHS = new Set(['/login', '/register', '/setup', '/unlock']);

/** Auth screens have no header of their own, so they get a floating switch. */
function AuthLanguageToggle() {
  const { pathname } = useLocation();
  if (!AUTH_PATHS.has(pathname)) return null;
  return (
    <div className="lang-fixed">
      <LanguageToggle />
    </div>
  );
}

export function App() {
  const api = useMemo(() => createVaultApi({ baseUrl: API_BASE_URL }), []);
  return (
    <TranslationProvider>
      <ToastProvider>
        <VaultProvider api={api}>
          <AppChrome>
            <Suspense fallback={<Spinner centered />}>
              <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/tech" element={<TechPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/setup" element={<SetupPage />} />
                <Route path="/unlock" element={<UnlockPage />} />
                <Route path="/notes" element={<NotesPage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </AppChrome>
          <AuthLanguageToggle />
        </VaultProvider>
      </ToastProvider>
    </TranslationProvider>
  );
}
