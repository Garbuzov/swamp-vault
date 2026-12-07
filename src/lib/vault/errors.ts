import { VaultApiError } from '@/lib/api/vault-api';
import type { Translator } from '@/lib/i18n/provider';
import type { TermKey } from '@/lib/i18n/strings';

/** Turns an API failure into a message a user can act on. */
export function describeError(cause: unknown, t: Translator, fallback: TermKey): string {
  if (cause instanceof VaultApiError) {
    switch (cause.status) {
      case 400: {
        return t('error.400');
      }
      case 401: {
        return t('error.401');
      }
      case 403: {
        return t('error.403');
      }
      case 409: {
        return t('error.409');
      }
      case 429: {
        return t('error.429');
      }
      default: {
        return t('error.other', { status: cause.status });
      }
    }
  }
  return cause instanceof Error && cause.message ? cause.message : t(fallback);
}
