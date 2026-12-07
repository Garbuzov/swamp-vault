import { useEffect, useState } from 'react';
import type { Dispatch, SubmitEvent, SetStateAction } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  bytesToBase64,
  createBackup,
  deriveAuthVerifier,
  deriveMasterKey,
  generateKdfParams,
  parseBackup,
  rewrapKey,
  serializeBackup,
  unlockVault,
} from '@/lib/crypto/index';
import type { VaultBackup } from '@/lib/crypto/backup';
import { useAuth, useVaultData } from '@/lib/vault/session';
import { usePasswordBreach } from '@/lib/vault/breach';
import { useTranslation } from '@/lib/i18n/provider';
import { describeError } from '@/lib/vault/errors';
import { Button, Dialog, Notice, PasswordInput, useToast } from '@/components/ui';
import { DataSection } from './settings/DataSection';
import { MasterPasswordSection } from './settings/MasterPasswordSection';
import { ServicePasswordSection } from './settings/ServicePasswordSection';
import { PreferencesSection } from './settings/PreferencesSection';
import { DangerZone } from './settings/DangerZone';
import { EMPTY_PASSWORDS, validatePasswordForm } from './settings/shared';
import type { FieldErrors, PasswordValues } from './settings/shared';

function updateValues(setter: Dispatch<SetStateAction<PasswordValues>>) {
  return (field: keyof PasswordValues, value: string) =>
    setter((prev) => ({ ...prev, [field]: value }));
}

export default function SettingsPage() {
  type DeleteStep = 'none' | 'confirm' | 'final';
  type PendingChange = 'master' | 'service' | null;
  const navigate = useNavigate();
  const { status, signOut } = useAuth();
  const { api, meta, unlock } = useVaultData();
  const { t } = useTranslation();
  const { show } = useToast();

  const [master, setMaster] = useState<PasswordValues>(EMPTY_PASSWORDS);
  const [service, setService] = useState<PasswordValues>(EMPTY_PASSWORDS);
  const [masterErrors, setMasterErrors] = useState<FieldErrors<PasswordValues>>({});
  const [serviceErrors, setServiceErrors] = useState<FieldErrors<PasswordValues>>({});
  const [masterBusy, setMasterBusy] = useState(false);
  const [serviceBusy, setServiceBusy] = useState(false);
  const [masterError, setMasterError] = useState<string | null>(null);
  const [serviceError, setServiceError] = useState<string | null>(null);
  const [masterOpen, setMasterOpen] = useState(false);
  const [serviceOpen, setServiceOpen] = useState(false);
  const [pendingChange, setPendingChange] = useState<PendingChange>(null);
  const [pendingMaster, setPendingMaster] = useState<PasswordValues | null>(null);
  const [pendingService, setPendingService] = useState<PasswordValues | null>(null);

  const [pendingImport, setPendingImport] = useState<VaultBackup | null>(null);
  const [importPassword, setImportPassword] = useState('');
  const [importing, setImporting] = useState(false);

  const [deleteStep, setDeleteStep] = useState<DeleteStep>('none');
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [recordCount, setRecordCount] = useState(0);
  const masterBreach = usePasswordBreach(masterOpen ? master.next : '', api);

  const updateMaster = updateValues(setMaster);
  const updateService = updateValues(setService);

  useEffect(() => {
    if (status === 'anonymous') void navigate('/login', { replace: true });
    else if (status === 'locked') void navigate('/unlock', { replace: true });
  }, [status, navigate]);

  useEffect(() => {
    if (status !== 'unlocked') return;
    let cancelled = false;
    void (async () => {
      try {
        const records = await api.listRecords();
        if (!cancelled) setRecordCount(records.length);
      } catch {
        // count is cosmetic; leave it at 0 on failure
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [status, api]);

  // After every hook, before every handler: nothing below runs on an assumption.
  if (status !== 'unlocked') {
    return null;
  }

  const masterMessages = {
    currentRequired: t('password.masterCurrentRequired'),
    nextRequired: t('password.masterNextRequired'),
    nextMin: t('password.masterNextMin'),
    confirmRequired: t('password.confirmRequired'),
    mismatch: t('password.mismatch'),
  };

  const submitMaster = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMasterError(null);
    const errors = validatePasswordForm(master, 12, masterMessages);
    setMasterErrors(errors);
    if (Object.keys(errors).length > 0) return;
    setPendingMaster(master);
    setPendingChange('master');
  };

  const submitService = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setServiceError(null);
    const errors = validatePasswordForm(service, 10, {
      currentRequired: t('password.serviceCurrentRequired'),
      nextRequired: t('password.serviceNextRequired'),
      nextMin: t('password.serviceNextMin'),
      confirmRequired: t('password.confirmRequired'),
      mismatch: t('password.mismatch'),
    });
    setServiceErrors(errors);
    if (Object.keys(errors).length > 0) return;
    setPendingService(service);
    setPendingChange('service');
  };

  const confirmMaster = async () => {
    if (!meta || !pendingMaster) return;
    setMasterBusy(true);
    setMasterError(null);
    try {
      const currentKey = await unlockVault(pendingMaster.current, meta);
      if (!currentKey) {
        setMasterError(t('password.masterWrong'));
        setPendingChange(null);
        return;
      }

      const records = await api.listRecords();
      const kdf = generateKdfParams();
      const nextKey = await deriveMasterKey(pendingMaster.next, kdf);
      const verifier = bytesToBase64(await deriveAuthVerifier(nextKey));

      const rewrapped = await Promise.all(
        records.map(async (record) => ({
          id: record.id,
          wrappedKey: await rewrapKey(currentKey, nextKey, record),
        })),
      );

      await api.rewrap(rewrapped, { kdf, verifier });
      unlock(nextKey, { kdf, verifier, updatedAt: new Date().toISOString() });
      setMaster(EMPTY_PASSWORDS);
      setMasterOpen(false);
      setPendingChange(null);
      setPendingMaster(null);
      show(t('password.masterDone'));
    } catch (error) {
      setMasterError(describeError(error, t, 'password.masterFailed'));
    } finally {
      setMasterBusy(false);
    }
  };

  const confirmService = async () => {
    if (!pendingService) return;
    setServiceBusy(true);
    setServiceError(null);
    try {
      await api.changeServicePassword(pendingService.current, pendingService.next);
      setService(EMPTY_PASSWORDS);
      setServiceOpen(false);
      setPendingChange(null);
      setPendingService(null);
      show(t('password.serviceDone'));
    } catch (error) {
      setServiceError(describeError(error, t, 'password.serviceFailed'));
    } finally {
      setServiceBusy(false);
    }
  };

  const handleExport = async () => {
    if (!meta) return;
    try {
      const records = await api.listRecords();
      const backup = await createBackup({ kdf: meta.kdf, verifier: meta.verifier }, records);
      const url = URL.createObjectURL(
        new Blob([serializeBackup(backup)], { type: 'application/json' }),
      );
      const link = document.createElement('a');
      link.href = url;
      link.download = `swamp-vault-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
      show(t('notes.copied'));
    } catch (error) {
      setDeleteError(describeError(error, t, 'notes.exportFailed'));
    }
  };

  const handleFile = async (file: File) => {
    try {
      setPendingImport(await parseBackup(await file.text()));
    } catch (error) {
      setDeleteError(describeError(error, t, 'notes.importFileBad'));
    }
  };

  const confirmImport = async () => {
    if (!pendingImport) return;
    setImporting(true);
    try {
      const key = await unlockVault(importPassword, pendingImport.meta);
      if (!key) {
        setDeleteError(t('notes.importWrongMaster'));
        return;
      }
      await api.importVault(pendingImport.records, {
        kdf: pendingImport.meta.kdf,
        verifier: pendingImport.meta.verifier,
      });
      setPendingImport(null);
      setImportPassword('');
      unlock(key, { ...pendingImport.meta, updatedAt: new Date().toISOString() });
    } catch (error) {
      setDeleteError(describeError(error, t, 'notes.importFailed'));
    } finally {
      setImporting(false);
    }
  };

  const confirmDelete = async () => {
    setDeleteBusy(true);
    setDeleteError(null);
    try {
      await api.deleteAccount();
      // Navigate before clearing the session: signOut flips the status to
      // anonymous, and the guard above would otherwise bounce to /login and
      // skip the landing page.
      void navigate('/', { replace: true });
      await signOut();
    } catch (error) {
      setDeleteError(describeError(error, t, 'password.deleteFailed'));
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <>
      <main className="page" style={{ maxWidth: 760 }}>
        <div className="page-head">
          <div>
            <h2 className="h2">{t('settings.title')}</h2>
          </div>
        </div>

        <div style={{ marginBottom: 24 }}>
          <Notice>{t('password.notice')}</Notice>
        </div>

        {deleteError ? (
          <div style={{ marginBottom: 24 }}>
            <Notice variant="danger">{deleteError}</Notice>
          </div>
        ) : null}

        <div className="stack" style={{ gap: 24 }}>
          <DataSection
            recordCount={recordCount}
            onExport={() => void handleExport()}
            onImport={(file) => void handleFile(file)}
          />

          <MasterPasswordSection
            open={masterOpen}
            onToggle={() => setMasterOpen((value) => !value)}
            values={master}
            errors={masterErrors}
            error={masterError}
            busy={masterBusy}
            breached={masterBreach}
            onChange={updateMaster}
            onSubmit={submitMaster}
          />

          <ServicePasswordSection
            open={serviceOpen}
            onToggle={() => setServiceOpen((value) => !value)}
            values={service}
            errors={serviceErrors}
            error={serviceError}
            busy={serviceBusy}
            onChange={updateService}
            onSubmit={submitService}
          />

          <PreferencesSection />

          <DangerZone onRequestDelete={() => setDeleteStep('confirm')} />
        </div>
      </main>

      <Dialog
        open={pendingChange !== null}
        onClose={() => setPendingChange(null)}
        title={t(
          pendingChange === 'master'
            ? 'password.masterConfirmTitle'
            : 'password.serviceConfirmTitle',
        )}
        actions={
          <>
            <Button variant="secondary" onClick={() => setPendingChange(null)}>
              {t('notes.cancel')}
            </Button>
            <Button
              loading={pendingChange === 'master' ? masterBusy : serviceBusy}
              onClick={() => {
                if (pendingChange === 'master') void confirmMaster();
                else if (pendingChange === 'service') void confirmService();
              }}
            >
              {t('password.confirmUpdate')}
            </Button>
          </>
        }
      >
        <p className="muted" style={{ fontSize: 14 }}>
          {t(
            pendingChange === 'master'
              ? 'password.masterConfirmBody'
              : 'password.serviceConfirmBody',
          )}
        </p>
      </Dialog>

      <Dialog
        open={pendingImport !== null}
        onClose={() => {
          setPendingImport(null);
          setImportPassword('');
        }}
        title={t('notes.importTitle')}
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setPendingImport(null);
                setImportPassword('');
              }}
            >
              {t('notes.cancel')}
            </Button>
            <Button
              loading={importing}
              disabled={!importPassword}
              onClick={() => void confirmImport()}
            >
              {t('notes.importOk')}
            </Button>
          </>
        }
      >
        <div className="stack" style={{ gap: 12 }}>
          <p className="muted" style={{ fontSize: 14 }}>
            {t('notes.importBody', { count: pendingImport?.records.length ?? 0 })}
          </p>
          <p className="meta">{t('notes.importDesc')}</p>
          <PasswordInput
            value={importPassword}
            onChange={(event) => setImportPassword(event.target.value)}
            placeholder={t('notes.importPlaceholder')}
            autoComplete="off"
          />
        </div>
      </Dialog>

      <Dialog
        open={deleteStep === 'confirm'}
        onClose={() => setDeleteStep('none')}
        title={t('password.deleteConfirmTitle')}
        actions={
          <>
            <Button variant="secondary" onClick={() => setDeleteStep('none')}>
              {t('notes.cancel')}
            </Button>
            <Button variant="danger" onClick={() => setDeleteStep('final')}>
              {t('password.continue')}
            </Button>
          </>
        }
      >
        <p className="muted" style={{ fontSize: 14 }}>
          {t('password.deleteConfirmBody')}
        </p>
      </Dialog>

      <Dialog
        open={deleteStep === 'final'}
        onClose={() => setDeleteStep('none')}
        title={t('password.deleteFinalTitle')}
        actions={
          <>
            <Button variant="secondary" onClick={() => setDeleteStep('none')}>
              {t('notes.cancel')}
            </Button>
            <Button variant="secondary" onClick={() => void handleExport()}>
              {t('password.downloadBackup')}
            </Button>
            <Button variant="danger" loading={deleteBusy} onClick={() => void confirmDelete()}>
              {t('password.deletePermanently')}
            </Button>
          </>
        }
      >
        <p className="muted" style={{ fontSize: 14 }}>
          {t('password.deleteFinalBody')}
        </p>
      </Dialog>
    </>
  );
}
