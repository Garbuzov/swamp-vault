/**
 * User-facing strings for the vault.
 *
 * Two independent axes:
 *   language — 'en' | 'ru'
 *   flavor   — 'plain' | 'swamp'
 * so `t()` addresses `DICTIONARY[language][flavor][key]`. The flavor is a
 * vocabulary, not a locale, which is why it sits next to the language instead of
 * replacing it. Each flavor dictionary inherits its language's plain terms and
 * overrides only where the metaphor lands.
 *
 * `TermKey` is a union, so a typo in `t('...')` is a compile-time error, and the
 * contract test proves every (language, flavor) pair defines every key.
 */

export const APP_NAME = 'Swamp Vault';

export type Language = 'en' | 'ru';
export type Flavor = 'plain' | 'swamp';

export type TermKey =
  | 'nav.vault'
  | 'nav.settings'
  | 'nav.lock'
  | 'nav.signOut'
  | 'nav.signedInAs'
  | 'nav.swampMode'
  | 'nav.language'
  | 'nav.unlocked'
  | 'nav.locked'
  | 'landing.open'
  | 'start.openVault'
  | 'start.unlock'
  | 'start.signIn'
  | 'start.description'
  | 'start.createAccount'
  | 'login.title'
  | 'login.description'
  | 'login.username'
  | 'login.password'
  | 'login.usernameRequired'
  | 'login.passwordRequired'
  | 'login.submit'
  | 'login.noAccount'
  | 'login.createLink'
  | 'login.wrongCredentials'
  | 'login.failed'
  | 'register.title'
  | 'register.description'
  | 'register.username'
  | 'register.password'
  | 'register.repeat'
  | 'register.usernameRequired'
  | 'register.usernamePattern'
  | 'register.passwordRequired'
  | 'register.passwordMin'
  | 'register.repeatRequired'
  | 'register.mismatch'
  | 'register.submit'
  | 'register.haveAccount'
  | 'register.signInLink'
  | 'register.failed'
  | 'unlock.title'
  | 'unlock.description'
  | 'unlock.masterLabel'
  | 'unlock.masterRequired'
  | 'unlock.notCreated'
  | 'unlock.notCreatedDesc'
  | 'unlock.create'
  | 'unlock.submit'
  | 'unlock.wrongMaster'
  | 'unlock.loadFailed'
  | 'unlock.shortMaster'
  | 'unlock.createFailed'
  | 'settings.title'
  | 'password.masterCard'
  | 'password.masterDesc'
  | 'password.serviceCard'
  | 'password.serviceDesc'
  | 'password.masterCurrent'
  | 'password.masterCurrentRequired'
  | 'password.masterNext'
  | 'password.masterNextRequired'
  | 'password.masterNextMin'
  | 'password.masterConfirm'
  | 'password.serviceCurrent'
  | 'password.serviceCurrentRequired'
  | 'password.serviceNext'
  | 'password.serviceNextRequired'
  | 'password.serviceNextMin'
  | 'password.serviceConfirm'
  | 'password.masterSubmit'
  | 'password.serviceSubmit'
  | 'password.masterWrong'
  | 'password.masterFailed'
  | 'password.masterDone'
  | 'password.serviceFailed'
  | 'password.serviceDone'
  | 'password.confirmRequired'
  | 'password.mismatch'
  | 'notes.title'
  | 'notes.count'
  | 'notes.new'
  | 'notes.refresh'
  | 'notes.export'
  | 'notes.import'
  | 'notes.search'
  | 'notes.empty'
  | 'notes.nothingFound'
  | 'notes.open'
  | 'notes.copied'
  | 'notes.copyPassword'
  | 'notes.deleteConfirm'
  | 'notes.deleteOk'
  | 'notes.cancel'
  | 'notes.delete'
  | 'notes.importTitle'
  | 'notes.importOk'
  | 'notes.importBody'
  | 'notes.importDesc'
  | 'notes.importPlaceholder'
  | 'notes.editTitle'
  | 'notes.newTitle'
  | 'notes.name'
  | 'notes.nameRequired'
  | 'notes.username'
  | 'notes.password'
  | 'notes.generate'
  | 'notes.url'
  | 'notes.notes'
  | 'notes.save'
  | 'notes.loadFailed'
  | 'notes.saveFailed'
  | 'notes.deleteFailed'
  | 'notes.clipboardDenied'
  | 'notes.exportFailed'
  | 'notes.importFileBad'
  | 'notes.importWrongMaster'
  | 'notes.importFailed'
  | 'notes.broken'
  | 'entry.typeLabel'
  | 'entry.typePassword'
  | 'entry.typeNote'
  | 'entry.sealedNotice'
  | 'strength.empty'
  | 'strength.weak'
  | 'strength.fair'
  | 'strength.strong'
  | 'strength.veryStrong'
  | 'password.breached'
  | 'password.notice'
  | 'password.dataTitle'
  | 'password.dataDesc'
  | 'password.dataBody'
  | 'password.dataCount'
  | 'password.masterUpdate'
  | 'password.serviceUpdate'
  | 'password.masterConfirmTitle'
  | 'password.masterConfirmBody'
  | 'password.serviceConfirmTitle'
  | 'password.serviceConfirmBody'
  | 'password.confirmUpdate'
  | 'password.preferencesTitle'
  | 'password.preferencesDesc'
  | 'password.swampTitle'
  | 'password.swampDesc'
  | 'password.languageTitle'
  | 'password.languageDesc'
  | 'password.dangerTitle'
  | 'password.dangerDesc'
  | 'password.dangerBody'
  | 'password.deleteAccount'
  | 'password.deleteConfirmTitle'
  | 'password.deleteConfirmBody'
  | 'password.deleteFinalTitle'
  | 'password.deleteFinalBody'
  | 'password.downloadBackup'
  | 'password.deletePermanently'
  | 'password.continue'
  | 'password.deleteFailed'
  | 'setup.title'
  | 'setup.description'
  | 'setup.notCreated'
  | 'setup.masterLabel'
  | 'setup.passwordRequired'
  | 'setup.passwordMin'
  | 'setup.confirmLabel'
  | 'setup.confirmRequired'
  | 'setup.mismatch'
  | 'setup.noRecovery'
  | 'setup.submit'
  | 'setup.alreadyHave'
  | 'setup.unlockLink'
  | 'setup.useOther'
  | 'setup.createFailed'
  | 'error.400'
  | 'error.401'
  | 'error.403'
  | 'error.409'
  | 'error.429'
  | 'error.other'
  | 'meta.title'
  | 'landing.navHow'
  | 'landing.navPeat'
  | 'landing.signIn'
  | 'landing.overline'
  | 'landing.heroLine1'
  | 'landing.heroLine2'
  | 'landing.heroLead'
  | 'landing.seeHow'
  | 'landing.pillE2E'
  | 'landing.pillZero'
  | 'landing.pillClient'
  | 'landing.cantSeeOverline'
  | 'landing.cantSeeTitle'
  | 'landing.cantSeeLead'
  | 'landing.cantSee1'
  | 'landing.cantSee2'
  | 'landing.cantSee3'
  | 'landing.howOverline'
  | 'landing.howTitle'
  | 'landing.howTitle2'
  | 'landing.step1Title'
  | 'landing.step1Body'
  | 'landing.step2Title'
  | 'landing.step2Body'
  | 'landing.step3Title'
  | 'landing.step3Body'
  | 'landing.step4Title'
  | 'landing.step4Body'
  | 'landing.cryptoOverline'
  | 'landing.cryptoTitle'
  | 'landing.cryptoLead'
  | 'landing.cryptoKeyDerivation'
  | 'landing.cryptoSealing'
  | 'landing.cryptoVisibility'
  | 'landing.cryptoMaster'
  | 'landing.neverSent'
  | 'landing.peatOverline'
  | 'landing.readyTitle'
  | 'landing.readyTitle2'
  | 'landing.readyLead'
  | 'landing.copyright'
  | 'landing.ciphertextOnly'
  | 'landing.skip'
  | 'landing.waterline'
  | 'landing.waterlineNote'
  | 'landing.fogCount'
  | 'landing.fogEmpty'
  | 'landing.fogKeys'
  | 'landing.fogAria'
  | 'landing.recoverOpen'
  | 'landing.diagramsOverline'
  | 'landing.diagramsTitle'
  | 'landing.diagramsLead'
  | 'landing.diagramsTabsAria'
  | 'landing.diagramTab1'
  | 'landing.diagramTab2'
  | 'landing.diagramTab3'
  | 'landing.diagramTab4'
  | 'landing.diagram1Title'
  | 'landing.diagram1Body'
  | 'landing.diagram2Title'
  | 'landing.diagram2Body'
  | 'landing.diagram3Title'
  | 'landing.diagram3Body'
  | 'landing.diagram4Title'
  | 'landing.diagram4Body'
  | 'landing.gaugeSurface'
  | 'landing.gaugeWater'
  | 'landing.gaugeSilt'
  | 'landing.gaugeBottom'
  | 'landing.gaugeAria'
  | 'landing.gaugeRead'
  | 'landing.soundAria'
  | 'landing.soundToggleOn'
  | 'landing.soundToggleOff'
  | 'landing.soundOff'
  | 'landing.soundDepth'
  | 'landing.soundNoFiles'
  | 'landing.soundVolume'
  | 'landing.footerNote'
  | 'tech.overline'
  | 'tech.title'
  | 'tech.lead'
  | 'tech.back'
  | 'tech.verifierTitle'
  | 'tech.verifierBody'
  | 'tech.zoneServer'
  | 'tech.zoneStack'
  | 'tech.zoneDiagrams'
  | 'tech.zoneVerifier';

export type TermStrings = Record<TermKey, string>;

/** Replaces `{name}` placeholders with the given values. */
export function format(template: string, vars?: Record<string, string | number>): string {
  return vars
    ? template.replaceAll(/\{(\w+)\}/g, (_match, name: string) => String(vars[name] ?? ''))
    : template;
}

// ---------------------------------------------------------------- English ----

const enPlain = {
  'nav.vault': 'Vault',
  'nav.settings': 'Settings',
  'nav.lock': 'Lock',
  'nav.signOut': 'Sign out',
  'nav.signedInAs': 'Signed in as {username}',
  'nav.swampMode': 'Swamp mode',
  'nav.language': 'Language',
  'nav.unlocked': 'Unlocked',
  'nav.locked': 'Locked',
  'landing.open': 'Open the vault',
  'start.openVault': 'Open vault',
  'start.unlock': 'Unlock',
  'start.signIn': 'Sign in',
  'start.description':
    'Notes and passwords are stored on the server only in encrypted form. The decryption key lives in your browser and is never sent to the server.',
  'start.createAccount': 'Create account',
  'login.title': 'Sign in',
  'login.description':
    'The username and password open the service. You will be asked for the master password on the next step.',
  'login.username': 'Username',
  'login.password': 'Password',
  'login.usernameRequired': 'Enter your username',
  'login.passwordRequired': 'Enter your password',
  'login.submit': 'Sign in',
  'login.noAccount': 'No account?',
  'login.createLink': 'Create one',
  'login.wrongCredentials': 'Wrong username or password.',
  'login.failed': 'Could not sign in.',
  'register.title': 'New account',
  'register.description':
    'The username and password open the service. You will set the master password for decryption on the next step — it is never sent to the server.',
  'register.username': 'Username',
  'register.password': 'Password',
  'register.repeat': 'Repeat password',
  'register.usernameRequired': 'Enter your username',
  'register.usernamePattern': '3–32 characters: letters, digits, . _ -',
  'register.passwordRequired': 'Enter your password',
  'register.passwordMin': 'At least 10 characters',
  'register.repeatRequired': 'Repeat your password',
  'register.mismatch': 'Passwords do not match',
  'register.submit': 'Create account',
  'register.haveAccount': 'Already have an account?',
  'register.signInLink': 'Sign in',
  'register.failed': 'Could not create the account.',
  'unlock.title': 'Unlock',
  'unlock.description':
    'The master password decrypts your entries right in the browser. It never reaches the server and is never stored.',
  'unlock.masterLabel': 'Master password',
  'unlock.masterRequired': 'Enter your master password',
  'unlock.notCreated': 'The vault has not been created yet',
  'unlock.notCreatedDesc':
    'Recovering the master password will be impossible. Use 16+ characters or a long passphrase.',
  'unlock.create': 'Create',
  'unlock.submit': 'Unlock',
  'unlock.wrongMaster': 'Wrong master password.',
  'unlock.loadFailed': 'Could not load the vault parameters.',
  'unlock.shortMaster': 'A new vault needs a master password of at least 12 characters.',
  'unlock.createFailed': 'Could not create the vault.',
  'settings.title': 'Settings',
  'password.masterCard': 'Master password',
  'password.masterDesc':
    'Changes the key that wraps the per-record keys. The content is not re-encrypted, and the change is applied on the server in a single transaction — data cannot be lost.',
  'password.serviceCard': 'Service password',
  'password.serviceDesc':
    'The password for the service itself. After the change, all other sessions stop working.',
  'password.masterCurrent': 'Current master password',
  'password.masterCurrentRequired': 'Enter the current master password',
  'password.masterNext': 'New master password',
  'password.masterNextRequired': 'Enter a new master password',
  'password.masterNextMin': 'At least 12 characters',
  'password.masterConfirm': 'Repeat the new one',
  'password.serviceCurrent': 'Current password',
  'password.serviceCurrentRequired': 'Enter the current password',
  'password.serviceNext': 'New password',
  'password.serviceNextRequired': 'Enter a new password',
  'password.serviceNextMin': 'At least 10 characters',
  'password.serviceConfirm': 'Repeat the new one',
  'password.masterSubmit': 'Change master password',
  'password.serviceSubmit': 'Change service password',
  'password.masterWrong': 'The current master password is wrong.',
  'password.masterFailed': 'Could not change the master password.',
  'password.masterDone': 'Master password changed',
  'password.serviceFailed': 'Could not change the service password.',
  'password.serviceDone': 'Service password changed',
  'password.confirmRequired': 'Repeat the new password',
  'password.mismatch': 'Passwords do not match',
  'notes.title': 'Vault',
  'notes.count': '{count} records · encrypted with AES-256-GCM',
  'notes.new': 'New entry',
  'notes.refresh': 'Refresh',
  'notes.export': 'Export',
  'notes.import': 'Import',
  'notes.search': 'Search by name, username, URL and notes',
  'notes.empty': 'Nothing here yet. Create your first entry.',
  'notes.nothingFound': 'Nothing found.',
  'notes.open': 'Open',
  'notes.copied': 'Copied',
  'notes.copyPassword': 'Copy password',
  'notes.deleteConfirm': 'Delete this entry?',
  'notes.deleteOk': 'Delete',
  'notes.cancel': 'Cancel',
  'notes.delete': 'Delete',
  'notes.importTitle': 'Restore from backup?',
  'notes.importOk': 'Import',
  'notes.importBody': 'Entries in the file: {count}. The current vault will be fully replaced.',
  'notes.importDesc':
    'Enter the master password for this backup. It is verified before the replace, so you cannot import a vault you will not be able to open.',
  'notes.importPlaceholder': 'Backup master password',
  'notes.editTitle': 'Edit entry',
  'notes.newTitle': 'New entry',
  'notes.name': 'Name',
  'notes.nameRequired': 'Enter a name',
  'notes.username': 'Username',
  'notes.password': 'Password',
  'notes.generate': 'Generate',
  'notes.url': 'URL',
  'notes.notes': 'Notes',
  'notes.save': 'Save',
  'notes.loadFailed': 'Could not load the entries.',
  'notes.saveFailed': 'Could not save the entry.',
  'notes.deleteFailed': 'Could not delete the entry.',
  'notes.clipboardDenied': 'The browser denied access to the clipboard.',
  'notes.exportFailed': 'Could not export the backup.',
  'notes.importFileBad': 'This file does not look like a Swamp Vault backup.',
  'notes.importWrongMaster': 'The master password does not match this backup — import cancelled.',
  'notes.importFailed': 'Could not restore the backup.',
  'notes.broken': '{count} entry/entries could not be decrypted — possibly corrupted.',
  'entry.typeLabel': 'Entry type',
  'entry.typePassword': 'Password',
  'entry.typeNote': 'Note',
  'entry.sealedNotice':
    "Sealed with AES-256-GCM on save. The id above is bound to this record's key.",
  'strength.empty': '—',
  'strength.weak': 'Weak',
  'strength.fair': 'Fair',
  'strength.strong': 'Strong',
  'strength.veryStrong': 'Very strong',
  'password.breached':
    'This password appears in known data breaches ({count} hits) — choose a different one.',
  'password.notice':
    'Service password signs you in (hashed on the server). Master password derives your encryption key and never leaves the browser. Changing one never changes the other.',
  'password.dataTitle': 'Data management',
  'password.dataDesc': 'Encrypted in, encrypted out',
  'password.dataBody':
    'Export writes the whole vault to a single encrypted .svault file. Import replaces the vault — both stay sealed under your master password.',
  'password.dataCount': '{count} records · AES-256-GCM',
  'password.masterUpdate': 'Update master password',
  'password.serviceUpdate': 'Update service password',
  'password.masterConfirmTitle': 'Update master password?',
  'password.masterConfirmBody':
    'Every record is re-wrapped with the new key, and the old password stops working at once. If you forget the new one, the vault stays sealed for good.',
  'password.serviceConfirmTitle': 'Update service password?',
  'password.serviceConfirmBody':
    'This changes how you sign in. Your encryption key and every record stay untouched.',
  'password.confirmUpdate': 'Update password',
  'password.preferencesTitle': 'Preferences',
  'password.preferencesDesc':
    'The only non-secret settings, kept in localStorage. They change words, never the cryptography.',
  'password.swampTitle': 'Swamp vocabulary',
  'password.swampDesc': '“Save” → “Submerge”, “Delete” → “Drown”',
  'password.languageTitle': 'Language',
  'password.languageDesc': 'Interface language · independent of vocabulary',
  'password.dangerTitle': 'Danger zone',
  'password.dangerDesc': 'Irreversible · the confirmation stays plain',
  'password.dangerBody':
    'Deleting the account removes every ciphertext blob on the server. Nothing is recoverable — there is no backup and no reset.',
  'password.deleteAccount': 'Delete account',
  'password.deleteConfirmTitle': 'Delete this vault?',
  'password.deleteConfirmBody':
    'Every record and its key will be permanently removed. There is no way back.',
  'password.deleteFinalTitle': 'This is permanent',
  'password.deleteFinalBody':
    'Last chance. Your vault and account will be erased — nothing is recoverable.',
  'password.downloadBackup': 'Download backup',
  'password.deletePermanently': 'Delete permanently',
  'password.continue': 'Continue',
  'password.deleteFailed': 'Could not delete the account.',
  'setup.title': 'Create the vault',
  'setup.description': 'First-time setup · this step is permanent',
  'setup.notCreated': 'Not created',
  'setup.masterLabel': 'Create a master password',
  'setup.passwordRequired': 'Enter a master password',
  'setup.passwordMin': 'At least 12 characters',
  'setup.confirmLabel': 'Confirm master password',
  'setup.confirmRequired': 'Repeat the master password',
  'setup.mismatch': 'Passwords do not match',
  'setup.noRecovery':
    'There is no recovery. If you lose this password, the vault and everything in it stays sealed — permanently.',
  'setup.submit': 'Create the vault',
  'setup.alreadyHave': 'Already have a vault?',
  'setup.unlockLink': 'Unlock it →',
  'setup.useOther': 'Use another account',
  'setup.createFailed': 'Could not create the vault.',
  'error.400': 'The server rejected the request. Check the input.',
  'error.401': 'Wrong username or password.',
  'error.403': 'Registration is closed.',
  'error.409': 'This username is already taken.',
  'error.429': 'Too many attempts. Wait a moment.',
  'error.other': 'The server responded with {status}.',
  'meta.title': 'Swamp Vault — zero-knowledge encrypted vault',
  'landing.navHow': 'How it works',
  'landing.navPeat': 'Where it lies',
  'landing.signIn': 'Sign in',
  'landing.overline': 'End-to-end encryption · zero-knowledge',
  'landing.heroLine1': 'Your secrets',
  'landing.heroLine2': 'lie at the bottom.',
  'landing.heroLead':
    'You know where. The browser seals every record before it is sent — the server keeps only opaque ciphertext.',
  'landing.seeHow': 'See how it works',
  'landing.pillE2E': 'End-to-end encryption',
  'landing.pillZero': 'Zero-knowledge',
  'landing.pillClient': 'Browser only',
  'landing.cantSeeOverline': 'What the server sees',
  'landing.cantSeeTitle': 'The server is a dumb box that holds fog.',
  'landing.cantSeeLead':
    'It can list, store and delete blobs. It cannot read a single title, username or password — the keys never leave your device.',
  'landing.cantSee1': 'Encryption happens before upload, in the browser.',
  'landing.cantSee2': 'Each record gets its own random key, wrapped by yours.',
  'landing.cantSee3': 'A lost master password means lost data — no reset exists.',
  'landing.howOverline': 'How a secret travels',
  'landing.howTitle': 'From the keystroke',
  'landing.howTitle2': 'to the chest — in four steps.',
  'landing.step1Title': 'Sign in',
  'landing.step1Body':
    'The sign-in password is checked on the server and returns an HttpOnly session cookie.',
  'landing.step2Title': 'Derive the key',
  'landing.step2Body':
    'Your master password is stretched with Argon2id into the encryption key — locally, in the browser.',
  'landing.step3Title': 'Wrap each record',
  'landing.step3Body':
    'Every record gets a random data key, wrapped by the master key and bound to its id.',
  'landing.step4Title': 'Sink it in the peat',
  'landing.step4Body':
    'The server stores, lists and deletes opaque blobs — and can never read them.',
  'landing.cryptoOverline': 'The cryptography',
  'landing.cryptoTitle': 'Nothing exotic. Nothing hidden.',
  'landing.cryptoLead':
    'The stack is composed from hash-wasm and the native WebCrypto API — auditable primitives, named plainly.',
  'landing.cryptoKeyDerivation': 'Key derivation',
  'landing.cryptoSealing': 'Record sealing',
  'landing.cryptoVisibility': 'Server visibility',
  'landing.cryptoMaster': 'Master password',
  'landing.neverSent': 'never sent',
  'landing.peatOverline': 'bottom',
  'landing.readyTitle': 'Bury it once.',
  'landing.readyTitle2': 'Carry it forever.',
  'landing.readyLead':
    'Create a service password to sign in, then set a master password to open the vault. No email, no recovery, no one watching.',
  'landing.copyright': '© {year} Swamp Vault',
  'landing.ciphertextOnly': 'ciphertext only',
  'landing.skip': 'Skip to content',
  'landing.waterline': 'water level',
  'landing.waterlineNote': 'below — only ciphertext',
  'landing.fogCount': '{n} blobs',
  'landing.fogEmpty': 'no titles, usernames or passwords here',
  'landing.fogKeys': 'keys never leave the browser',
  'landing.fogAria': 'What the server stores: opaque blobs with no titles or logins',
  'landing.recoverOpen': 'Open a backup offline →',
  'landing.diagramsOverline': 'Under water',
  'landing.diagramsTitle': 'How it actually works.',
  'landing.diagramsLead':
    'Four diagrams with no marketing: the secret path, the keys, CSRF and CORS.',
  'landing.diagramsTabsAria': 'Project diagrams',
  'landing.diagramTab1': 'secret path',
  'landing.diagramTab2': 'keys',
  'landing.diagramTab3': 'csrf',
  'landing.diagramTab4': 'cors',
  'landing.diagram1Title': 'Secret path.',
  'landing.diagram1Body': 'From password to ciphertext, and what the server never sees.',
  'landing.diagram2Title': 'Key hierarchy.',
  'landing.diagram2Body': 'Why the verifier proves the password without revealing the key.',
  'landing.diagram3Title': 'CSRF: double-submit token.',
  'landing.diagram3Body': 'The check that stops a cross-site request.',
  'landing.diagram4Title': 'Same origin and CORS.',
  'landing.diagram4Body':
    'Why the cookie travels without CORS and why a foreign origin is blocked.',
  'landing.gaugeSurface': 'surface',
  'landing.gaugeWater': 'water',
  'landing.gaugeSilt': 'silt',
  'landing.gaugeBottom': 'bottom',
  'landing.gaugeAria': 'Page depth',
  'landing.gaugeRead': '−{meters} m',
  'landing.soundAria': 'Sound controls',
  'landing.soundToggleOn': 'Turn off sound',
  'landing.soundToggleOff': 'Turn on swamp sound',
  'landing.soundOff': 'sound off',
  'landing.soundDepth': 'sound · −{meters} m',
  'landing.soundNoFiles': 'sound · no files',
  'landing.soundVolume': 'Volume',
  'landing.footerNote': 'no password recovery',
  'tech.overline': 'Technical details',
  'tech.title': 'How it works.',
  'tech.lead':
    'No marketing: what the server sees, which primitives are used, and why the verifier proves the password.',
  'tech.back': 'Back home',
  'tech.verifierTitle': 'Why the verifier proves the password',
  'tech.verifierBody':
    'An auth key is derived from the master key, and the verifier from that. The server keeps only the verifier: it can check the password, but it cannot recover the key or open records.',
  'tech.zoneServer': 'server',
  'tech.zoneStack': 'stack',
  'tech.zoneDiagrams': 'diagrams',
  'tech.zoneVerifier': 'verifier',
} satisfies TermStrings;

/**
 * The swamp flavor overrides only the terms where the metaphor lands. Security-
 * relevant labels (master password, delete confirmation, import warnings) stay
 * plain so destructive and sensitive actions never lose their meaning.
 */
export const enSwamp: TermStrings = {
  ...enPlain,
  'nav.swampMode': 'Plain mode',
  'nav.vault': 'Swamp',
  'nav.lock': 'Moss over',
  'nav.signOut': 'Climb out',
  'landing.open': 'Enter the swamp',
  'start.openVault': 'Enter the swamp',
  'start.unlock': 'Part the moss',
  'start.signIn': 'Wade in',
  'start.createAccount': 'Stake a claim',
  'login.title': 'Wade in',
  'login.submit': 'Wade in',
  'register.title': 'New denizen',
  'register.submit': 'Stake a claim',
  'unlock.title': 'Part the moss',
  'unlock.submit': 'Part the moss',
  'unlock.create': 'Seed the swamp',
  'password.masterCard': 'The key under the moss',
  'password.serviceCard': 'The gate',
  'password.masterSubmit': 'Rebury the key',
  'password.serviceSubmit': 'Change the gate',
  'notes.title': 'The Swamp',
  'notes.new': 'Bury a secret',
  'notes.newTitle': 'Bury a secret',
  'notes.editTitle': 'Edit secret',
  'notes.refresh': 'Stir the swamp',
  'notes.export': 'Drain off',
  'notes.import': 'Absorb',
  'notes.open': 'Unearth',
  'notes.copied': 'Siphoned',
  'notes.copyPassword': 'Siphon',
  'notes.delete': 'Drown',
  'notes.deleteOk': 'Drown',
  'notes.deleteConfirm': 'Drown this secret?',
  'notes.save': 'Submerge',
  'notes.generate': 'Conjure',
  'notes.search': 'Part the moss by name, username, URL and notes',
  'notes.empty': 'The swamp is quiet. Bury your first secret.',
  'notes.nothingFound': 'Nothing surfaced.',
  'notes.importTitle': 'Rise from the swamp?',
  'notes.importOk': 'Absorb',
};

// ---------------------------------------------------------------- Russian ----

const ruPlain = {
  'nav.vault': 'Хранилище',
  'nav.settings': 'Настройки',
  'nav.lock': 'Заблокировать',
  'nav.signOut': 'Выйти',
  'nav.signedInAs': 'Вы вошли как {username}',
  'nav.swampMode': 'Болото',
  'nav.language': 'Язык',
  'nav.unlocked': 'Разблокировано',
  'nav.locked': 'Заблокировано',
  'landing.open': 'Открыть хранилище',
  'start.openVault': 'Открыть хранилище',
  'start.unlock': 'Разблокировать',
  'start.signIn': 'Войти',
  'start.description':
    'Заметки и пароли лежат на сервере только в зашифрованном виде. Ключ расшифровки живёт в браузере и на сервер не отправляется.',
  'start.createAccount': 'Создать аккаунт',
  'login.title': 'Вход',
  'login.description':
    'Логин и пароль открывают сервис. Мастер-пароль для расшифровки спросим следующим шагом.',
  'login.username': 'Логин',
  'login.password': 'Пароль',
  'login.usernameRequired': 'Введите логин',
  'login.passwordRequired': 'Введите пароль',
  'login.submit': 'Войти',
  'login.noAccount': 'Нет аккаунта?',
  'login.createLink': 'Создать',
  'login.wrongCredentials': 'Неверный логин или пароль.',
  'login.failed': 'Не удалось войти.',
  'register.title': 'Новый аккаунт',
  'register.description':
    'Логин и пароль открывают доступ к сервису. Мастер-пароль для расшифровки задашь на следующем шаге — он на сервер не отправляется.',
  'register.username': 'Логин',
  'register.password': 'Пароль',
  'register.repeat': 'Повтори пароль',
  'register.usernameRequired': 'Введите логин',
  'register.usernamePattern': '3–32 символа: латиница, цифры, . _ -',
  'register.passwordRequired': 'Введите пароль',
  'register.passwordMin': 'Минимум 10 символов',
  'register.repeatRequired': 'Повтори пароль',
  'register.mismatch': 'Пароли не совпадают',
  'register.submit': 'Создать аккаунт',
  'register.haveAccount': 'Уже есть аккаунт?',
  'register.signInLink': 'Войти',
  'register.failed': 'Не удалось создать аккаунт.',
  'unlock.title': 'Разблокировать',
  'unlock.description':
    'Мастер-пароль расшифровывает записи прямо в браузере. На сервер он не уходит и нигде не сохраняется.',
  'unlock.masterLabel': 'Мастер-пароль',
  'unlock.masterRequired': 'Введите мастер-пароль',
  'unlock.notCreated': 'Хранилище ещё не создано',
  'unlock.notCreatedDesc':
    'Восстановить мастер-пароль будет невозможно. Бери 16+ символов или длинную фразу.',
  'unlock.create': 'Создать',
  'unlock.submit': 'Разблокировать',
  'unlock.wrongMaster': 'Неверный мастер-пароль.',
  'unlock.loadFailed': 'Не удалось получить параметры хранилища.',
  'unlock.shortMaster': 'Для нового хранилища нужен мастер-пароль не короче 12 символов.',
  'unlock.createFailed': 'Не удалось создать хранилище.',
  'settings.title': 'Настройки',
  'password.masterCard': 'Мастер-пароль',
  'password.masterDesc':
    'Меняет ключ, которым обёрнуты ключи записей. Содержимое не перешифровывается, а изменения применяются на сервере одной транзакцией — потерять данные нельзя.',
  'password.serviceCard': 'Пароль входа',
  'password.serviceDesc':
    'Пароль от самого сервиса. После смены все остальные сессии перестают действовать.',
  'password.masterCurrent': 'Текущий мастер-пароль',
  'password.masterCurrentRequired': 'Введите текущий мастер-пароль',
  'password.masterNext': 'Новый мастер-пароль',
  'password.masterNextRequired': 'Введите новый мастер-пароль',
  'password.masterNextMin': 'Минимум 12 символов',
  'password.masterConfirm': 'Повтори новый',
  'password.serviceCurrent': 'Текущий пароль',
  'password.serviceCurrentRequired': 'Введите текущий пароль',
  'password.serviceNext': 'Новый пароль',
  'password.serviceNextRequired': 'Введите новый пароль',
  'password.serviceNextMin': 'Минимум 10 символов',
  'password.serviceConfirm': 'Повтори новый',
  'password.masterSubmit': 'Сменить мастер-пароль',
  'password.serviceSubmit': 'Сменить пароль входа',
  'password.masterWrong': 'Текущий мастер-пароль неверен.',
  'password.masterFailed': 'Не удалось сменить мастер-пароль.',
  'password.masterDone': 'Мастер-пароль сменён',
  'password.serviceFailed': 'Не удалось сменить пароль входа.',
  'password.serviceDone': 'Пароль входа сменён',
  'password.confirmRequired': 'Повтори новый пароль',
  'password.mismatch': 'Пароли не совпадают',
  'notes.title': 'Хранилище',
  'notes.count': '{count} записей · AES-256-GCM',
  'notes.new': 'Новая запись',
  'notes.refresh': 'Обновить',
  'notes.export': 'Экспорт',
  'notes.import': 'Импорт',
  'notes.search': 'Поиск по названию, логину, ссылке и заметкам',
  'notes.empty': 'Пока пусто. Создай первую запись.',
  'notes.nothingFound': 'Ничего не найдено.',
  'notes.open': 'Открыть',
  'notes.copied': 'Скопировано',
  'notes.copyPassword': 'Копировать пароль',
  'notes.deleteConfirm': 'Удалить запись?',
  'notes.deleteOk': 'Удалить',
  'notes.cancel': 'Отмена',
  'notes.delete': 'Удалить',
  'notes.importTitle': 'Восстановить из резервной копии?',
  'notes.importOk': 'Импортировать',
  'notes.importBody': 'Записей в файле: {count}. Текущее хранилище будет полностью заменено.',
  'notes.importDesc':
    'Введи мастер-пароль этой копии. Он проверяется до замены, чтобы нельзя было импортировать хранилище, которое потом нечем открыть.',
  'notes.importPlaceholder': 'Мастер-пароль копии',
  'notes.editTitle': 'Редактировать запись',
  'notes.newTitle': 'Новая запись',
  'notes.name': 'Название',
  'notes.nameRequired': 'Введите название',
  'notes.username': 'Логин',
  'notes.password': 'Пароль',
  'notes.generate': 'Сгенерировать',
  'notes.url': 'URL',
  'notes.notes': 'Заметки',
  'notes.save': 'Сохранить',
  'notes.loadFailed': 'Не удалось загрузить записи.',
  'notes.saveFailed': 'Не удалось сохранить запись.',
  'notes.deleteFailed': 'Не удалось удалить запись.',
  'notes.clipboardDenied': 'Браузер запретил доступ к буферу обмена.',
  'notes.exportFailed': 'Не удалось выгрузить резервную копию.',
  'notes.importFileBad': 'Файл не похож на резервную копию Swamp Vault.',
  'notes.importWrongMaster': 'Мастер-пароль не подходит к этой копии — импорт отменён.',
  'notes.importFailed': 'Не удалось восстановить резервную копию.',
  'notes.broken': '{count} запись(ей) не удалось расшифровать — возможно, они повреждены.',
  'entry.typeLabel': 'Тип записи',
  'entry.typePassword': 'Пароль',
  'entry.typeNote': 'Заметка',
  'entry.sealedNotice':
    'При сохранении запечатывается AES-256-GCM. Идентификатор выше привязан к ключу этой записи.',
  'strength.empty': '—',
  'strength.weak': 'Слабый',
  'strength.fair': 'Средний',
  'strength.strong': 'Надёжный',
  'strength.veryStrong': 'Очень надёжный',
  'password.breached': 'Этот пароль встречался в утечках ({count} раз) — выбери другой.',
  'password.notice':
    'Пароль входа подтверждает вход (хэшируется на сервере). Мастер-пароль выводит ключ шифрования и никогда не покидает браузер. Смена одного не меняет другой.',
  'password.dataTitle': 'Управление данными',
  'password.dataDesc': 'Зашифровано внутрь, зашифровано наружу',
  'password.dataBody':
    'Экспорт записывает всё хранилище в один зашифрованный файл .svault. Импорт заменяет хранилище — оба остаются запечатанными под мастер-паролем.',
  'password.dataCount': '{count} записей · AES-256-GCM',
  'password.masterUpdate': 'Обновить мастер-пароль',
  'password.serviceUpdate': 'Обновить пароль входа',
  'password.masterConfirmTitle': 'Обновить мастер-пароль?',
  'password.masterConfirmBody':
    'Каждая запись будет перезавёрнута новым ключом, а старый пароль перестанет действовать сразу. Если забудешь новый — хранилище останется запечатанным навсегда.',
  'password.serviceConfirmTitle': 'Обновить пароль входа?',
  'password.serviceConfirmBody':
    'Это меняет способ входа. Ключ шифрования и все записи не затрагиваются.',
  'password.confirmUpdate': 'Обновить пароль',
  'password.preferencesTitle': 'Настройки',
  'password.preferencesDesc':
    'Единственные несекретные настройки, хранятся в localStorage. Меняют слова, а не криптографию.',
  'password.swampTitle': 'Болотная лексика',
  'password.swampDesc': '«Сохранить» → «Притопить», «Удалить» → «Утопить»',
  'password.languageTitle': 'Язык',
  'password.languageDesc': 'Язык интерфейса · не зависит от лексики',
  'password.dangerTitle': 'Опасная зона',
  'password.dangerDesc': 'Необратимо · подтверждение остаётся обычным',
  'password.dangerBody':
    'Удаление аккаунта убирает с сервера все шифроблобы. Ничего нельзя восстановить — нет ни бэкапа, ни сброса.',
  'password.deleteAccount': 'Удалить аккаунт',
  'password.deleteConfirmTitle': 'Удалить это хранилище?',
  'password.deleteConfirmBody': 'Каждая запись и её ключ будут удалены навсегда. Пути назад нет.',
  'password.deleteFinalTitle': 'Это навсегда',
  'password.deleteFinalBody':
    'Последний шанс. Хранилище и аккаунт будут стёрты — восстановить нельзя.',
  'password.downloadBackup': 'Скачать бэкап',
  'password.deletePermanently': 'Удалить навсегда',
  'password.continue': 'Продолжить',
  'password.deleteFailed': 'Не удалось удалить аккаунт.',
  'setup.title': 'Создать хранилище',
  'setup.description': 'Первичная настройка · этот шаг необратим',
  'setup.notCreated': 'Не создано',
  'setup.masterLabel': 'Создай мастер-пароль',
  'setup.passwordRequired': 'Введи мастер-пароль',
  'setup.passwordMin': 'Минимум 12 символов',
  'setup.confirmLabel': 'Подтверди мастер-пароль',
  'setup.confirmRequired': 'Повтори мастер-пароль',
  'setup.mismatch': 'Пароли не совпадают',
  'setup.noRecovery':
    'Восстановления нет. Если потеряешь пароль — хранилище и всё в нём останется запечатанным навсегда.',
  'setup.submit': 'Создать хранилище',
  'setup.alreadyHave': 'Уже есть хранилище?',
  'setup.unlockLink': 'Разблокировать →',
  'setup.useOther': 'Сменить аккаунт',
  'setup.createFailed': 'Не удалось создать хранилище.',
  'error.400': 'Проверь введённые данные: сервер их отклонил.',
  'error.401': 'Неверный логин или пароль.',
  'error.403': 'Регистрация закрыта.',
  'error.409': 'Этот логин уже занят.',
  'error.429': 'Слишком много попыток. Подожди немного.',
  'error.other': 'Сервер ответил {status}.',
  'meta.title': 'Swamp Vault — zero-knowledge шифрованное хранилище',
  'landing.navHow': 'Как это работает',
  'landing.navPeat': 'Где лежит',
  'landing.signIn': 'Войти',
  'landing.overline': 'Сквозное шифрование · zero-knowledge',
  'landing.heroLine1': 'Твои секреты',
  'landing.heroLine2': 'лежат на дне.',
  'landing.heroLead':
    'Ты знаешь, где. Браузер запечатывает каждую запись до отправки — сервер хранит только непрозрачный шифртекст.',
  'landing.seeHow': 'Как это работает',
  'landing.pillE2E': 'Сквозное шифрование',
  'landing.pillZero': 'Zero-knowledge',
  'landing.pillClient': 'Только в браузере',
  'landing.cantSeeOverline': 'Что видит сервер',
  'landing.cantSeeTitle': 'Сервер — тупой ящик, в котором лежит туман.',
  'landing.cantSeeLead':
    'Он умеет хранить, перечислять и удалять блобы. Но не может прочитать ни одного названия, логина или пароля — ключи не покидают устройство.',
  'landing.cantSee1': 'Шифрование происходит до загрузки, прямо в браузере.',
  'landing.cantSee2': 'У каждой записи свой случайный ключ, обёрнутый твоим.',
  'landing.cantSee3': 'Потеря мастер-пароля — потеря данных: сброса не существует.',
  'landing.howOverline': 'Как путешествует секрет',
  'landing.howTitle': 'От нажатия клавиши',
  'landing.howTitle2': 'до сундука — в четыре шага.',
  'landing.step1Title': 'Войти',
  'landing.step1Body': 'Пароль входа проверяется на сервере и возвращает HttpOnly-cookie сессии.',
  'landing.step2Title': 'Вывести ключ',
  'landing.step2Body':
    'Мастер-пароль растягивается Argon2id в ключ шифрования — локально, в браузере.',
  'landing.step3Title': 'Обернуть каждую запись',
  'landing.step3Body':
    'Каждая запись получает случайный ключ данных, обёрнутый мастер-ключом и привязанный к её id.',
  'landing.step4Title': 'Утопить в торфе',
  'landing.step4Body':
    'Сервер хранит, перечисляет и удаляет непрозрачные блобы — и никогда не может их прочитать.',
  'landing.cryptoOverline': 'Криптография',
  'landing.cryptoTitle': 'Ничего экзотического. Ничего скрытого.',
  'landing.cryptoLead':
    'Стек собран из hash-wasm и нативного WebCrypto API — проверяемые примитивы, названные прямо.',
  'landing.cryptoKeyDerivation': 'Вывод ключа',
  'landing.cryptoSealing': 'Запечатывание записи',
  'landing.cryptoVisibility': 'Что видит сервер',
  'landing.cryptoMaster': 'Мастер-пароль',
  'landing.neverSent': 'не отправляется',
  'landing.peatOverline': 'дно',
  'landing.readyTitle': 'Закопай один раз.',
  'landing.readyTitle2': 'Носи всегда.',
  'landing.readyLead':
    'Создай пароль входа, чтобы входить, затем задай мастер-пароль, чтобы открыть хранилище. Ни почты, ни восстановления, ни наблюдателей.',
  'landing.copyright': '© {year} Swamp Vault',
  'landing.ciphertextOnly': 'только шифртекст',
  'landing.skip': 'К содержанию',
  'landing.waterline': 'уровень воды',
  'landing.waterlineNote': 'ниже — только шифртекст',
  'landing.fogCount': '{n} блобов',
  'landing.fogEmpty': 'заголовков, логинов и паролей здесь нет',
  'landing.fogKeys': 'ключи не покидают браузер',
  'landing.fogAria': 'Что хранит сервер: непрозрачные блобы без заголовков и логинов',
  'landing.recoverOpen': 'Открыть бэкап без сервера →',
  'landing.diagramsOverline': 'Под водой',
  'landing.diagramsTitle': 'Как это устроено на самом деле.',
  'landing.diagramsLead': 'Четыре схемы без маркетинга: путь секрета, ключи, CSRF и CORS.',
  'landing.diagramsTabsAria': 'Схемы проекта',
  'landing.diagramTab1': 'путь секрета',
  'landing.diagramTab2': 'ключи',
  'landing.diagramTab3': 'csrf',
  'landing.diagramTab4': 'cors',
  'landing.diagram1Title': 'Путь секрета.',
  'landing.diagram1Body': 'От пароля до шифртекста и что сервер не видит никогда.',
  'landing.diagram2Title': 'Иерархия ключей.',
  'landing.diagram2Body': 'Почему verifier доказывает пароль, не раскрывая ключ.',
  'landing.diagram3Title': 'CSRF: двойная отправка токена.',
  'landing.diagram3Body': 'Проверка, которая останавливает межсайтовую запись.',
  'landing.diagram4Title': 'Один origin и CORS.',
  'landing.diagram4Body': 'Почему cookie уходит без CORS и почему чужой origin блокируется.',
  'landing.gaugeSurface': 'поверхность',
  'landing.gaugeWater': 'вода',
  'landing.gaugeSilt': 'ил',
  'landing.gaugeBottom': 'дно',
  'landing.gaugeAria': 'Глубина страницы',
  'landing.gaugeRead': '−{meters} м',
  'landing.soundAria': 'Управление звуком',
  'landing.soundToggleOn': 'Выключить звук',
  'landing.soundToggleOff': 'Включить звук болота',
  'landing.soundOff': 'звук выкл',
  'landing.soundDepth': 'звук · −{meters} м',
  'landing.soundNoFiles': 'звук · нет файлов',
  'landing.soundVolume': 'Громкость',
  'landing.footerNote': 'без восстановления пароля',
  'tech.overline': 'Технические детали',
  'tech.title': 'Как это устроено.',
  'tech.lead':
    'Без маркетинга: что видит сервер, какие примитивы и почему verifier доказывает пароль.',
  'tech.back': 'На главную',
  'tech.verifierTitle': 'Почему verifier доказывает пароль',
  'tech.verifierBody':
    'Из мастер-ключа выводится auth-ключ, а из него — verifier. Сервер хранит только verifier: по нему можно проверить пароль, но нельзя восстановить ключ или открыть записи.',
  'tech.zoneServer': 'сервер',
  'tech.zoneStack': 'стек',
  'tech.zoneDiagrams': 'схемы',
  'tech.zoneVerifier': 'verifier',
} satisfies TermStrings;

/** Russian swamp flavor: the same metaphor, in Russian. */
export const ruSwamp: TermStrings = {
  ...ruPlain,
  'nav.swampMode': 'Обычный режим',
  'nav.vault': 'Топь',
  'nav.lock': 'Затянуть мхом',
  'nav.signOut': 'Выбраться',
  'landing.open': 'Забрести в топь',
  'start.openVault': 'Забрести в топь',
  'start.unlock': 'Разгрести мох',
  'start.signIn': 'Забрести',
  'start.createAccount': 'Освоиться',
  'login.title': 'Забрести',
  'login.submit': 'Забрести',
  'register.title': 'Новый обитатель',
  'register.submit': 'Освоиться',
  'unlock.title': 'Разгрести мох',
  'unlock.submit': 'Разгрести мох',
  'unlock.create': 'Заложить топь',
  'password.masterCard': 'Ключ под мхом',
  'password.serviceCard': 'Врата',
  'password.masterSubmit': 'Перепрятать ключ',
  'password.serviceSubmit': 'Сменить врата',
  'notes.title': 'Топь',
  'notes.new': 'Укрыть мхом',
  'notes.newTitle': 'Укрыть мхом',
  'notes.editTitle': 'Раскопать секрет',
  'notes.refresh': 'Всколыхнуть топь',
  'notes.export': 'Отлить',
  'notes.import': 'Впитать',
  'notes.open': 'Достать со дна',
  'notes.copied': 'Вычерпано',
  'notes.copyPassword': 'Вычерпать',
  'notes.delete': 'Утопить',
  'notes.deleteOk': 'Утопить',
  'notes.deleteConfirm': 'Утопить этот секрет?',
  'notes.save': 'Притопить',
  'notes.generate': 'Наколдовать',
  'notes.search': 'Прочесать мох: название, логин, ссылка, заметки',
  'notes.empty': 'В топи тихо. Укрой первый секрет.',
  'notes.nothingFound': 'Ничего не всплыло.',
  'notes.importTitle': 'Поднять со дна?',
  'notes.importOk': 'Впитать',
};

export const DICTIONARY: Record<Language, Record<Flavor, TermStrings>> = {
  en: { plain: enPlain, swamp: enSwamp },
  ru: { plain: ruPlain, swamp: ruSwamp },
};
