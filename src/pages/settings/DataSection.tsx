import { useRef } from 'react';
import { Button, ExportIcon, ImportIcon } from '@/components/ui';
import { useTranslation } from '@/lib/i18n/provider';

export interface DataSectionProps {
  recordCount: number;
  onExport: () => void;
  onImport: (file: File) => void;
}

/** Encrypted backup download and restore. */
export function DataSection({ recordCount, onExport, onImport }: Readonly<DataSectionProps>) {
  const { t } = useTranslation();
  const fileInput = useRef<HTMLInputElement | null>(null);

  return (
    <section className="card-panel stack" style={{ gap: 18 }}>
      <div className="row-between">
        <div>
          <h3 className="h3">{t('password.dataTitle')}</h3>
          <p className="meta" style={{ marginTop: 4 }}>
            {t('password.dataDesc')}
          </p>
        </div>
      </div>
      <p className="muted" style={{ fontSize: 14 }}>
        {t('password.dataBody')}
      </p>
      <div className="row-between" style={{ flexWrap: 'wrap', gap: 14 }}>
        <span className="cipher">{t('password.dataCount', { count: recordCount })}</span>
        <div className="row" style={{ gap: 10 }}>
          <Button variant="secondary" icon={<ExportIcon size={16} />} onClick={onExport}>
            {t('notes.export')}
          </Button>
          <Button
            variant="secondary"
            icon={<ImportIcon size={16} />}
            onClick={() => fileInput.current?.click()}
          >
            {t('notes.import')}
          </Button>
        </div>
      </div>
      <input
        ref={fileInput}
        type="file"
        accept="application/json,.json"
        style={{ display: 'none' }}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) onImport(file);
        }}
      />
    </section>
  );
}
