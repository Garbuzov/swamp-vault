import { Switch, Tabs } from '@/components/ui';
import { useTranslation } from '@/lib/i18n/provider';

/** Vocabulary and language are UI preferences, persisted locally only. */
export function PreferencesSection() {
  const { language, setLanguage, flavor, setFlavor, t } = useTranslation();

  return (
    <section className="card-panel stack" style={{ gap: 18 }}>
      <div>
        <h3 className="h3">{t('password.preferencesTitle')}</h3>
        <p className="meta" style={{ marginTop: 4 }}>
          {t('password.preferencesDesc')}
        </p>
      </div>
      <div className="set-row">
        <div>
          <div className="h4">{t('password.swampTitle')}</div>
          <p className="meta" style={{ marginTop: 3 }}>
            {t('password.swampDesc')}
          </p>
        </div>
        <Switch
          checked={flavor === 'swamp'}
          onChange={(checked) => setFlavor(checked ? 'swamp' : 'plain')}
          label={t('password.swampTitle')}
        />
      </div>
      <hr className="hairline" />
      <div className="set-row">
        <div>
          <div className="h4">{t('password.languageTitle')}</div>
          <p className="meta" style={{ marginTop: 3 }}>
            {t('password.languageDesc')}
          </p>
        </div>
        <Tabs
          value={language}
          onChange={setLanguage}
          options={[
            { value: 'en', label: 'English' },
            { value: 'ru', label: 'Русский' },
          ]}
          label={t('password.languageTitle')}
        />
      </div>
    </section>
  );
}
