import { Button } from '@/components/ui';
import { useTranslation } from '@/lib/i18n/provider';

export interface DangerZoneProps {
  onRequestDelete: () => void;
}

/** Account deletion is irreversible: it drops the user and every ciphertext blob. */
export function DangerZone({ onRequestDelete }: Readonly<DangerZoneProps>) {
  const { t } = useTranslation();

  return (
    <section className="card-panel danger-zone stack" style={{ gap: 18 }}>
      <div className="row-between">
        <div>
          <h3 className="h3">{t('password.dangerTitle')}</h3>
          <p className="meta" style={{ marginTop: 4 }}>
            {t('password.dangerDesc')}
          </p>
        </div>
      </div>
      <p className="muted" style={{ fontSize: 14 }}>
        {t('password.dangerBody')}
      </p>
      <div>
        <Button variant="danger" onClick={onRequestDelete}>
          {t('password.deleteAccount')}
        </Button>
      </div>
    </section>
  );
}
