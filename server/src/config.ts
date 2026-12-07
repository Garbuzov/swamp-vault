export interface Config {
  port: number;
  host: string;
  databaseUrl: string;
  /** Bootstrap account, created on startup when the users table is empty. */
  bootstrapUser: string;
  bootstrapPassword: string;
  registrationEnabled: boolean;
  /** Usernames allowed to self-register; empty means no allowlist. */
  allowedUsers: string[];
  /** Maximum number of accounts in total; 0 disables the cap. */
  maxUsers: number;
  /** Maximum records stored per user; 0 disables the cap. */
  maxRecords: number;
  minPasswordLength: number;
  /** Signing key for session cookies; resolved from the database when unset. */
  sessionSecret?: string;
  hibpEnabled: boolean;
  sessionTtlMs: number;
  cookieName: string;
  csrfCookieName: string;
  cookieSecure: boolean;
  corsOrigin: string;
  maxBodyBytes: number;
  /** Trust X-Forwarded-For. Only enable when a proxy you control sits in front. */
  trustProxy: boolean;
  loginAttempts: number;
  loginWindowMs: number;
  logLevel: string;
}

function requireEnv(env: NodeJS.ProcessEnv, name: string): string {
  const value = env[name];
  if (!value) throw new Error(`missing required env var ${name}`);
  return value;
}

/** Comma-separated usernames, trimmed, lowercased and de-duplicated. */
function parseUsernameList(value: string | undefined): string[] {
  if (!value) return [];
  const names = value
    .split(',')
    .map((name) => name.trim().toLowerCase())
    .filter(Boolean);
  return [...new Set(names)];
}

/** Non-negative integer knob; invalid or non-positive values mean "no cap". */
function parseCount(value: string | undefined): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const databaseUrl = requireEnv(env, 'DATABASE_URL');
  const bootstrapUser = env.VAULT_USER ?? 'admin';
  const bootstrapPassword = requireEnv(env, 'VAULT_PASSWORD');
  const sessionTtlHours = Number(env.SESSION_TTL_HOURS ?? 12);

  // Empty string counts as unset: a blank SESSION_SECRET must not become the key.
  // When unset, app.ts persists a random secret in the database, so the signing
  // key never depends on credentials that can be rotated.
  const sessionSecret = env.SESSION_SECRET || undefined;

  const cookieSecure =
    env.COOKIE_SECURE !== undefined ? env.COOKIE_SECURE === 'true' : env.NODE_ENV === 'production';
  // __Host- requires Secure, Path=/ and no Domain; only prefix when the cookie is Secure.
  const baseCookieName = env.COOKIE_NAME ?? 'vault_session';
  const cookieName = cookieSecure ? `__Host-${baseCookieName}` : baseCookieName;
  const csrfCookieName = cookieSecure ? '__Host-vault_csrf' : 'vault_csrf';

  return {
    port: Number(env.PORT ?? 4000),
    host: env.HOST ?? '0.0.0.0',
    databaseUrl,
    bootstrapUser,
    bootstrapPassword,
    // self-registration is an unauthenticated write path: off unless explicitly enabled
    registrationEnabled: env.REGISTRATION_ENABLED === 'true',
    allowedUsers: parseUsernameList(env.ALLOWED_USERS),
    // storage/account limits are a deployment policy, so both default to "no cap"
    maxUsers: parseCount(env.MAX_USERS),
    maxRecords: parseCount(env.MAX_RECORDS),
    minPasswordLength: Number(env.MIN_PASSWORD_LENGTH ?? 10),
    sessionSecret,
    // HIBP breach check on by default; disable it for offline tests/e2e
    hibpEnabled: env.HIBP_ENABLED !== 'false',
    sessionTtlMs: sessionTtlHours * 60 * 60 * 1000,
    cookieName,
    csrfCookieName,
    cookieSecure,
    corsOrigin: env.CORS_ORIGIN ?? 'http://localhost:3000',
    maxBodyBytes: Number(env.MAX_BODY_BYTES ?? 262144),
    // default false: a directly reachable port must not let clients spoof their IP
    // through X-Forwarded-For and thereby evade login throttling
    trustProxy: env.TRUST_PROXY === 'true',
    loginAttempts: Number(env.LOGIN_ATTEMPTS ?? 10),
    loginWindowMs: Number(env.LOGIN_WINDOW_MS ?? 900000),
    logLevel: env.LOG_LEVEL ?? 'info',
  };
}
