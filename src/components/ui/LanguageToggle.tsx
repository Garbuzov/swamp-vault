import { useTranslation } from '@/lib/i18n/provider';
import { Button } from './Button';
import { GlobeIcon } from './icons';

/**
 * Language switch for the whole app: a globe (neutral in both languages) plus
 * the current locale code. One click flips en <-> ru; the choice persists
 * through the provider, so it survives reloads and every route sees it.
 */
export function LanguageToggle() {
  const { language, setLanguage, t } = useTranslation();
  const next = language === 'en' ? 'ru' : 'en';

  return (
    <Button
      variant="secondary"
      size="sm"
      aria-label={t('nav.language')}
      title={t('nav.language')}
      onClick={() => setLanguage(next)}
      icon={<GlobeIcon size={16} />}
    >
      {language.toUpperCase()}
    </Button>
  );
}
