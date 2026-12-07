import { stripTrailingSlashes } from './url';

const DEFAULT_API_BASE_URL = 'http://localhost:4000';

/**
 * The client appends `/api` on its own, so the value must name the origin.
 * A trailing `/api` is stripped anyway: the deploy docs used to ask for `/api`,
 * and a doubled prefix turns every auth call into a silent 404.
 */
export function resolveBaseUrl(raw: string | undefined): string {
  const configured = stripTrailingSlashes(raw ?? DEFAULT_API_BASE_URL);
  return configured.endsWith('/api') ? configured.slice(0, -'/api'.length) : configured;
}

/** Base URL (origin) of the vault API, baked in at build time from VITE_API_URL. */
export const API_BASE_URL = resolveBaseUrl(import.meta.env.VITE_API_URL);
