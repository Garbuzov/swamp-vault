import type { SubmitEvent } from 'react';
import type { EntryType, VaultRecord } from '@/lib/crypto/types';
import { copySecret } from '@/lib/vault/clipboard';
import { generatePassword } from '@/lib/vault/password';
import { useTranslation } from '@/lib/i18n/provider';
import {
  Button,
  Field,
  Input,
  Modal,
  Notice,
  PasswordInput,
  StrengthMeter,
  Tabs,
  TextArea,
  useToast,
} from '@/components/ui';

export interface EditorValues {
  type: EntryType;
  name: string;
  username: string;
  password: string;
  url: string;
  notes: string;
}

export const EMPTY_EDITOR: EditorValues = {
  type: 'password',
  name: '',
  username: '',
  password: '',
  url: '',
  notes: '',
};

const STRENGTH_KEYS = [
  'strength.empty',
  'strength.weak',
  'strength.fair',
  'strength.strong',
  'strength.veryStrong',
] as const;

export interface NoteEditorProps {
  open: boolean;
  editing: VaultRecord | null;
  values: EditorValues;
  saving: boolean;
  breached: number | null;
  error?: string;
  onChange: <K extends keyof EditorValues>(field: K, value: EditorValues[K]) => void;
  onSave: () => void;
  onClose: () => void;
  onRequestDelete: () => void;
}

/** Create or edit one vault record; all values stay in the parent's state. */
export function NoteEditor({
  open,
  editing,
  values,
  saving,
  breached,
  error,
  onChange,
  onSave,
  onClose,
  onRequestDelete,
}: Readonly<NoteEditorProps>) {
  const { t } = useTranslation();
  const { show } = useToast();

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t(editing ? 'notes.editTitle' : 'notes.newTitle')}
      subtitle={editing ? editing.id : undefined}
      footer={
        <>
          <Button variant="danger" disabled={!editing} onClick={onRequestDelete}>
            {t('notes.delete')}
          </Button>
          <div className="foot-actions">
            <Button variant="secondary" onClick={onClose}>
              {t('notes.cancel')}
            </Button>
            <Button loading={saving} onClick={onSave}>
              {t('notes.save')}
            </Button>
          </div>
        </>
      }
    >
      <form
        className="stack"
        style={{ gap: 18 }}
        onSubmit={(event: SubmitEvent<HTMLFormElement>) => {
          event.preventDefault();
          onSave();
        }}
      >
        <Tabs
          value={values.type}
          onChange={(type) => onChange('type', type)}
          options={[
            { value: 'password', label: t('entry.typePassword') },
            { value: 'note', label: t('entry.typeNote') },
          ]}
          label={t('entry.typeLabel')}
        />

        <Field label={t('notes.name')} error={error}>
          <Input
            value={values.name}
            onChange={(event) => onChange('name', event.target.value)}
            autoComplete="off"
          />
        </Field>

        {values.type === 'password' ? (
          <div className="tab-panel">
            <Field label={t('notes.url')}>
              <Input
                mono
                value={values.url}
                onChange={(event) => onChange('url', event.target.value)}
                autoComplete="off"
                spellCheck={false}
              />
            </Field>
            <Field label={t('notes.username')}>
              <Input
                mono
                value={values.username}
                onChange={(event) => onChange('username', event.target.value)}
                autoComplete="off"
                spellCheck={false}
              />
            </Field>
            <Field label={t('notes.password')}>
              <div className="stack" style={{ gap: 8 }}>
                <PasswordInput
                  value={values.password}
                  onChange={(event) => onChange('password', event.target.value)}
                  autoComplete="off"
                />
                <StrengthMeter
                  value={values.password}
                  labels={STRENGTH_KEYS.map((key) => t(key))}
                />
                {breached ? (
                  <Notice variant="danger">{t('password.breached', { count: breached })}</Notice>
                ) : null}
                <div className="gen-row">
                  <Button
                    variant="secondary"
                    size="sm"
                    type="button"
                    onClick={() => onChange('password', generatePassword({ length: 24 }))}
                  >
                    {t('notes.generate')}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    type="button"
                    disabled={!values.password}
                    onClick={() => {
                      void copySecret(values.password).then(() => show(t('notes.copied')));
                    }}
                  >
                    {t('notes.copyPassword')}
                  </Button>
                </div>
              </div>
            </Field>
          </div>
        ) : (
          <div className="tab-panel">
            <Field label={t('notes.notes')}>
              <TextArea
                rows={7}
                value={values.notes}
                onChange={(event) => onChange('notes', event.target.value)}
                autoComplete="off"
              />
            </Field>
          </div>
        )}

        <Notice variant="accent">{t('entry.sealedNotice')}</Notice>
      </form>
    </Modal>
  );
}
