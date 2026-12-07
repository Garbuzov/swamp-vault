import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createRecord, openRecord } from '@/lib/crypto/index';
import type { RecordPlaintext, VaultRecord } from '@/lib/crypto/types';
import { copySecret } from '@/lib/vault/clipboard';
import { useAuth, useVaultData } from '@/lib/vault/session';
import { usePasswordBreach } from '@/lib/vault/breach';
import { useTranslation } from '@/lib/i18n/provider';
import { describeError } from '@/lib/vault/errors';
import {
  Button,
  CopyIcon,
  Dialog,
  FileIcon,
  IconButton,
  Input,
  KeyIcon,
  Notice,
  PlusIcon,
  SearchIcon,
  Spinner,
  TrashIcon,
  useToast,
} from '@/components/ui';
import { EMPTY_EDITOR, NoteEditor } from './notes/NoteEditor';
import type { EditorValues } from './notes/NoteEditor';

interface VaultEntry {
  record: VaultRecord;
  plain: RecordPlaintext;
}

/** Passwords copy the password field, notes copy the note body. */
function copyableText(plain: RecordPlaintext): string {
  return plain.type === 'password' ? (plain.password ?? '') : (plain.notes ?? '');
}

export default function NotesPage() {
  const navigate = useNavigate();
  const { status } = useAuth();
  const { api, masterKey } = useVaultData();
  const { t } = useTranslation();
  const { show } = useToast();
  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  }, [t]);

  const [entries, setEntries] = useState<VaultEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [brokenCount, setBrokenCount] = useState(0);
  const [reloadToken, setReloadToken] = useState(0);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<VaultRecord | null>(null);
  const [editor, setEditor] = useState<EditorValues>(EMPTY_EDITOR);
  const [editorError, setEditorError] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<VaultRecord | null>(null);
  const [query, setQuery] = useState('');
  const breached = usePasswordBreach(editorOpen ? editor.password : '', api);

  useEffect(() => {
    if (status === 'anonymous') void navigate('/login', { replace: true });
    else if (status === 'locked') void navigate('/unlock', { replace: true });
  }, [status, navigate]);

  const reload = useCallback(() => {
    setLoading(true);
    setReloadToken((token) => token + 1);
  }, []);

  useEffect(() => {
    if (status !== 'unlocked' || !masterKey) return;
    const key = masterKey;
    let cancelled = false;

    void (async () => {
      try {
        const records = await api.listRecords();
        const settled = await Promise.allSettled(
          records.map(async (record) => ({ record, plain: await openRecord(key, record) })),
        );
        if (cancelled) return;
        const decrypted = settled.flatMap((item) =>
          item.status === 'fulfilled' ? [item.value] : [],
        );
        decrypted.sort((a, b) => a.plain.name.localeCompare(b.plain.name));
        setEntries(decrypted);
        setBrokenCount(settled.length - decrypted.length);
        setError(null);
      } catch (error_) {
        if (!cancelled) setError(describeError(error_, tRef.current, 'notes.loadFailed'));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [status, masterKey, api, reloadToken]);

  const visibleEntries = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return needle
      ? entries.filter((entry) =>
          [entry.plain.name, entry.plain.username, entry.plain.url, entry.plain.notes]
            .filter((value): value is string => typeof value === 'string')
            .some((value) => value.toLowerCase().includes(needle)),
        )
      : entries;
  }, [entries, query]);

  // The guard sits after every hook and before the handlers: nothing below runs
  // without an unlocked vault, and no declaration is left before an early exit.
  if (status !== 'unlocked') {
    return (
      <div className="page">
        <Spinner centered />
      </div>
    );
  }

  const updateEditor = <K extends keyof EditorValues>(field: K, value: EditorValues[K]) =>
    setEditor((prev) => ({ ...prev, [field]: value }));

  const openEditor = (entry?: VaultEntry) => {
    setEditing(entry?.record ?? null);
    setEditor(
      entry
        ? {
            type: entry.plain.type,
            name: entry.plain.name,
            username: entry.plain.username ?? '',
            password: entry.plain.password ?? '',
            url: entry.plain.url ?? '',
            notes: entry.plain.notes ?? '',
          }
        : EMPTY_EDITOR,
    );
    setEditorError(undefined);
    setEditorOpen(true);
  };

  const handleSave = async () => {
    if (!masterKey) return;
    if (!editor.name.trim()) {
      setEditorError(t('notes.nameRequired'));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const content =
        editor.type === 'password'
          ? {
              type: 'password' as const,
              name: editor.name.trim(),
              username: editor.username.trim() || undefined,
              password: editor.password || undefined,
              url: editor.url.trim() || undefined,
            }
          : {
              type: 'note' as const,
              name: editor.name.trim(),
              notes: editor.notes || undefined,
            };
      const built = await createRecord(masterKey, content, { id: editing?.id, now: new Date() });
      // editing must not reset the original creation time
      const record = editing ? { ...built, createdAt: editing.createdAt } : built;
      await api.putRecord(record);
      setEditorOpen(false);
      setEditing(null);
      reload();
    } catch (error_) {
      setError(describeError(error_, t, 'notes.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setError(null);
    try {
      await api.deleteRecord(id);
      setDeleting(null);
      reload();
    } catch (error_) {
      setError(describeError(error_, t, 'notes.deleteFailed'));
    }
  };

  const handleCopy = async (entry: VaultEntry) => {
    const value = copyableText(entry.plain);
    if (!value) return;
    try {
      await copySecret(value);
      show(t('notes.copied'));
    } catch {
      setError(t('notes.clipboardDenied'));
    }
  };

  return (
    <>
      <main className="page">
        <div className="page-head">
          <div>
            <h1 className="h2">{t('notes.title')}</h1>
            <p className="meta" style={{ marginTop: 6 }}>
              {t('notes.count', { count: entries.length })}
            </p>
          </div>
          <div className="head-actions">
            <Button variant="ghost" size="sm" onClick={reload} loading={loading}>
              {t('notes.refresh')}
            </Button>
            <Button size="sm" icon={<PlusIcon size={16} />} onClick={() => openEditor()}>
              {t('notes.new')}
            </Button>
          </div>
        </div>

        <div className="search">
          <SearchIcon size={16} />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('notes.search')}
            aria-label={t('notes.search')}
          />
        </div>

        {error ? (
          <div style={{ marginBottom: 20 }}>
            <Notice variant="danger">{error}</Notice>
          </div>
        ) : null}
        {brokenCount > 0 ? (
          <div style={{ marginBottom: 20 }}>
            <Notice variant="warn">{t('notes.broken', { count: brokenCount })}</Notice>
          </div>
        ) : null}

        {loading && entries.length === 0 ? <Spinner centered /> : null}

        {!loading && visibleEntries.length === 0 ? (
          <div className="secret-empty">
            <SearchIcon size={24} />
            <p className="muted">
              {t(entries.length === 0 ? 'notes.empty' : 'notes.nothingFound')}
            </p>
          </div>
        ) : null}

        {visibleEntries.length > 0 ? (
          <div className="secret-list">
            {visibleEntries.map((entry) => (
              <article className="secret" key={entry.record.id}>
                <button type="button" className="secret-main" onClick={() => openEditor(entry)}>
                  <span className="secret-ico" aria-hidden="true">
                    {entry.plain.type === 'note' ? <FileIcon size={19} /> : <KeyIcon size={19} />}
                  </span>
                  <span className="secret-title">{entry.plain.name}</span>
                </button>
                <div className="secret-actions">
                  {copyableText(entry.plain) ? (
                    <IconButton
                      label={t('notes.copyPassword')}
                      onClick={() => void handleCopy(entry)}
                    >
                      <CopyIcon size={16} />
                    </IconButton>
                  ) : null}
                  <IconButton
                    label={t('notes.delete')}
                    danger
                    onClick={() => setDeleting(entry.record)}
                  >
                    <TrashIcon size={16} />
                  </IconButton>
                </div>
              </article>
            ))}
          </div>
        ) : null}
      </main>

      <NoteEditor
        open={editorOpen}
        editing={editing}
        values={editor}
        saving={saving}
        breached={breached}
        error={editorError}
        onChange={updateEditor}
        onSave={() => void handleSave()}
        onClose={() => setEditorOpen(false)}
        onRequestDelete={() => {
          if (!editing) {
            return;
          }

          setDeleting(editing);
          setEditorOpen(false);
        }}
      />

      <Dialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title={t('notes.deleteConfirm')}
        actions={
          <>
            <Button variant="secondary" onClick={() => setDeleting(null)}>
              {t('notes.cancel')}
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                if (deleting) void handleDelete(deleting.id);
              }}
            >
              {t('notes.deleteOk')}
            </Button>
          </>
        }
      >
        <p className="muted" style={{ fontSize: 14 }}>
          {t('notes.deleteConfirm')}
        </p>
      </Dialog>
    </>
  );
}
