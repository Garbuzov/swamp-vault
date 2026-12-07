import { stripTrailingSlashes } from './url';

/** Base URL (origin) of the vault API, baked in at build time from VITE_API_URL. */
const configured = stripTrailingSlashes(import.meta.env.VITE_API_URL ?? 'http://localhost:4000');

/**
 * The client appends `/api` on its own, so the value must name the origin.
 * A trailing `/api` is stripped anyway: the deploy docs used to ask for `/api`,
 * and a doubled prefix turns every auth call into a silent 404.
 */
export const API_BASE_URL = configured.endsWith('/api')
  ? configured.slice(0, -'/api'.length)
  : configured;
