import { StrictMode, useRef, useState } from 'react';
import type { ChangeEvent, DragEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { parseBackup } from '@/lib/crypto/backup';
import type { VaultBackup } from '@/lib/crypto/backup';
import type { RecordPlaintext } from '@/lib/crypto/types';
import { openBackup } from '@/lib/vault/offline';
import { copySecret } from '@/lib/vault/clipboard';
import { Field, PasswordInput } from '@/components/ui/Field';
import { Notice } from '@/components/ui/Notice';
import { CopyIcon, FileIcon, LockMark } from '@/components/ui/icons';
import './styles/fonts.css';
import './styles/globals.css';
import './styles/ui.css';
import './styles/recover.css';

// Offline page is self-contained: no server, no i18n provider, no session. The
// language follows the browser; the app's in-product choice is not consulted so
// that nothing has to be read from storage here.
const LANG = typeof navigator !== 'undefined' && /^en\b/i.test(navigator.language) ? 'en' : 'ru';

const COPY = {
  ru: {
    title: 'Открыть бэкап',
    subtitle: 'Расшифруй сохранённый файл Swamp Vault локально, в памяти браузера.',
    pickBody:
      'Файл обрабатывается только на этом устройстве. Ничего не отправляется по сети и не сохраняется.',
    drop: 'Перетащи сюда .json или выбери файл',
    choose: 'Выбрать файл',
    otherFile: 'Другой файл',
    masterLabel: 'Мастер-пароль',
    masterHint: 'Тот самый, которым открывалось хранилище. Не пароль входа.',
    unlock: 'Открыть',
    busy: 'Открываю…',
    wrongPassword: 'Неверный мастер-пароль.',
    genericError: 'Не удалось открыть бэкап.',
    fileError: 'Не удалось прочитать файл.',
    records: (n: number) => `записей: ${n}`,
    exportedAt: (d: string) => `экспортирован: ${d}`,
    copy: (what: string) => `Скопировать ${what}`,
    copied: 'скопировано',
    lock: 'Запереть',
    failed: (n: number) => `${n} записей не открылись — повреждены или из другой версии.`,
    login: 'логин',
    note: 'заметка',
    passwordField: 'пароль',
    url: 'url',
    notes: 'заметка',
    footer: 'Ключ и расшифрованные данные живут только в памяти этой вкладки.',
  },
  en: {
    title: 'Open a backup',
    subtitle: 'Decrypt a saved Swamp Vault file locally, in browser memory.',
    pickBody:
      'The file is processed only on this device. Nothing is sent over the network or persisted.',
    drop: 'Drop a .json here or choose a file',
    choose: 'Choose file',
    otherFile: 'Different file',
    masterLabel: 'Master password',
    masterHint: 'The one that opened the vault — not the sign-in password.',
    unlock: 'Open',
    busy: 'Opening…',
    wrongPassword: 'Wrong master password.',
    genericError: 'Could not open the backup.',
    fileError: 'Could not read the file.',
    records: (n: number) => `records: ${n}`,
    exportedAt: (d: string) => `exported: ${d}`,
    copy: (what: string) => `Copy ${what}`,
    copied: 'copied',
    lock: 'Lock',
    failed: (n: number) => `${n} records failed to open — corrupted or from another version.`,
    login: 'login',
    note: 'note',
    passwordField: 'password',
    url: 'url',
    notes: 'note',
    footer: 'The key and decrypted data live only in this tab’s memory.',
  },
} as const;

const S = COPY[LANG];

function message(cause: unknown): string {
  return cause instanceof Error ? cause.message : '';
}

function CopyButton({ value, label }: Readonly<{ value: string; label: string }>) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await copySecret(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard may be unavailable (permissions, non-secure context).
    }
  };

  return (
    <button
      type="button"
      className="btn-icon"
      aria-label={S.copy(label)}
      title={copied ? S.copied : S.copy(label)}
      onClick={() => void copy()}
    >
      <CopyIcon size={15} />
    </button>
  );
}

function Entry({ entry }: Readonly<{ entry: RecordPlaintext }>) {
  const typeLabel = entry.type === 'password' ? S.login : S.note;

  return (
    <div className="recover-entry">
      <div className="recover-entry-head">
        <span className="recover-entry-name">{entry.name}</span>
        <span className="pill pill-subtle">{typeLabel}</span>
      </div>
      {entry.username ? (
        <div className="recover-row">
          <span className="lbl">{S.login}</span>
          <span className="val">{entry.username}</span>
          <CopyButton value={entry.username} label={S.login} />
        </div>
      ) : null}
      {entry.password ? (
        <div className="recover-row">
          <span className="lbl">{S.passwordField}</span>
          <span className="val mono">{entry.password}</span>
          <CopyButton value={entry.password} label={S.passwordField} />
        </div>
      ) : null}
      {entry.url ? (
        <div className="recover-row">
          <span className="lbl">{S.url}</span>
          <span className="val">{entry.url}</span>
          <CopyButton value={entry.url} label={S.url} />
        </div>
      ) : null}
      {entry.notes ? (
        <div className="recover-row">
          <span className="lbl">{S.notes}</span>
          <span className="val">{entry.notes}</span>
          <CopyButton value={entry.notes} label={S.notes} />
        </div>
      ) : null}
    </div>
  );
}

function App() {
  const [backup, setBackup] = useState<VaultBackup | null>(null);
  const [fileName, setFileName] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [detail, setDetail] = useState('');
  const [entries, setEntries] = useState<RecordPlaintext[] | null>(null);
  const [failed, setFailed] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  const reset = () => {
    setBackup(null);
    setFileName('');
    setPassword('');
    setError('');
    setDetail('');
    setEntries(null);
    setFailed([]);
    if (inputRef.current) inputRef.current.value = '';
  };

  const lock = () => {
    setPassword('');
    setEntries(null);
    setFailed([]);
  };

  const handleFile = async (file: File | undefined | null) => {
    if (!file) return;
    setError('');
    setDetail('');
    setEntries(null);
    setPassword('');
    try {
      const parsed = await parseBackup(await file.text());
      setBackup(parsed);
      setFileName(file.name);
    } catch (error_) {
      setBackup(null);
      setFileName('');
      setError(S.fileError);
      setDetail(message(error_));
    }
  };

  const onChange = (event: ChangeEvent<HTMLInputElement>) => {
    void handleFile(event.target.files?.[0]);
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    void handleFile(event.dataTransfer.files?.[0]);
  };

  const onUnlock = async () => {
    if (!backup || busy) return;
    setBusy(true);
    setError('');
    setDetail('');
    try {
      const result = await openBackup(backup, password);
      if (!result.ok) {
        setError(S.wrongPassword);
        setBusy(false);
        return;
      }
      setEntries(result.entries);
      setFailed(result.failed);
      setPassword('');
    } catch (error_) {
      setError(S.genericError);
      setDetail(message(error_));
    } finally {
      setBusy(false);
    }
  };

  const viewing = entries !== null;
  const previewing = backup !== null && !viewing;
  const locale = LANG === 'en' ? 'en-GB' : 'ru-RU';
  const exportedAt = backup ? new Date(backup.exportedAt).toLocaleString(locale) : '';

  return (
    <div className="recover">
      <div className="recover-card">
        <header className="recover-head">
          <LockMark className="mark-lg" />
          <h1>{S.title}</h1>
          <p className="sub">{S.subtitle}</p>
        </header>

        {backup === null ? (
          <>
            <div
              className="recover-drop"
              onDragOver={(event) => event.preventDefault()}
              onDrop={onDrop}
            >
              <FileIcon size={22} />
              <span>{S.drop}</span>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => inputRef.current?.click()}
              >
                {S.choose}
              </button>
            </div>
            <input
              ref={inputRef}
              type="file"
              accept=".json,application/json"
              hidden
              onChange={onChange}
            />
            <p className="recover-foot">{S.pickBody}</p>
          </>
        ) : null}

        {backup !== null && viewing ? (
          <>
            <div className="recover-list">
              {entries.map((entry, index) => (
                <Entry key={`${index}-${entry.name}`} entry={entry} />
              ))}
            </div>
            {failed.length > 0 ? <Notice variant="warn">{S.failed(failed.length)}</Notice> : null}
            <div className="recover-actions">
              <button type="button" className="btn btn-secondary" onClick={lock}>
                {S.lock}
              </button>
              <button type="button" className="btn btn-ghost" onClick={reset}>
                {S.otherFile}
              </button>
            </div>
          </>
        ) : null}

        {previewing ? (
          <>
            <div className="recover-file">
              <FileIcon size={16} />
              <span className="recover-file-name">{fileName}</span>
              <button type="button" className="link" onClick={reset}>
                {S.otherFile}
              </button>
            </div>
            <p className="recover-meta mono">
              {S.records(backup.records.length)} · {S.exportedAt(exportedAt)}
            </p>
            <Field label={S.masterLabel} hint={S.masterHint}>
              <PasswordInput
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') void onUnlock();
                }}
                autoFocus
                autoComplete="off"
              />
            </Field>
            <button
              type="button"
              className="btn btn-primary btn-block"
              disabled={busy || password.length === 0}
              onClick={() => void onUnlock()}
            >
              {busy ? S.busy : S.unlock}
            </button>
          </>
        ) : null}

        {error ? (
          <Notice variant="danger">
            {error}
            {detail ? (
              <>
                {' '}
                <span className="mono" style={{ opacity: 0.7, fontSize: 12 }}>
                  {detail}
                </span>
              </>
            ) : null}
          </Notice>
        ) : null}

        <p className="recover-foot">{S.footer}</p>
      </div>
    </div>
  );
}

createRoot(document.querySelector('#root') as HTMLElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
