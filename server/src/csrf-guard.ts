import type { FastifyInstance } from 'fastify';
import { safeEqual } from './secure-compare.ts';

// Endpoints that establish or clear a session; they cannot carry a CSRF token yet.
const CSRF_EXEMPT_PATHS = new Set(['/api/auth/login', '/api/auth/register', '/api/auth/logout']);

export interface CsrfGuardOptions {
  cookieName: string;
  csrfCookieName: string;
}

/**
 * Double-submit CSRF: the client mirrors the non-HttpOnly vault_csrf cookie in the
 * x-csrf-token header. Reads are safe, so only state-changing requests are checked.
 */
export function csrfGuard(
  app: FastifyInstance,
  { cookieName, csrfCookieName }: CsrfGuardOptions,
): void {
  app.addHook('onRequest', async (request, reply) => {
    const method = request.method.toUpperCase();
    if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return;
    if (CSRF_EXEMPT_PATHS.has(request.url.split('?')[0] ?? '')) return;
    // no session cookie: the request is unauthenticated anyway, so let the route answer 401
    if (!request.cookies[cookieName]) return;

    const cookieToken = request.cookies[csrfCookieName];
    const headerToken = request.headers['x-csrf-token'];
    if (!cookieToken || typeof headerToken !== 'string' || !safeEqual(headerToken, cookieToken)) {
      return reply.code(403).send({ error: 'invalid or missing csrf token' });
    }
  });
}
