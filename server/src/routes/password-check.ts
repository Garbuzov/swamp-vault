import type { FastifyPluginCallback } from 'fastify';
import type { Pool } from 'pg';
import type { SessionSigner } from '../auth.ts';
import { createHibpCache, fetchHibpRange } from '../hibp.ts';
import { sessionGuard } from '../session-guard.ts';

export interface PasswordCheckOptions {
  pool: Pool;
  sessions: SessionSigner;
  cookieName: string;
  hibpEnabled: boolean;
}

const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

const prefixSchema = {
  type: 'object',
  required: ['prefix'],
  additionalProperties: false,
  properties: { prefix: { type: 'string', pattern: '^[A-Fa-f0-9]{5}$' } },
} as const;

export const passwordCheckRoutes: FastifyPluginCallback<PasswordCheckOptions> = (fastify, opts) => {
  const cache = createHibpCache(CACHE_TTL_MS);
  fastify.addHook('onRequest', sessionGuard(opts));

  fastify.get('/check-password', { schema: { querystring: prefixSchema } }, async (request) => {
    const prefix = (request.query as { prefix: string }).prefix.toUpperCase();
    if (!opts.hibpEnabled) return { prefix, entries: [] };

    let entries = cache.get(prefix);
    if (!entries) {
      try {
        entries = await fetchHibpRange(prefix);
        cache.set(prefix, entries);
      } catch {
        // fail open: the breach check must never block setting a password
        entries = [];
      }
    }
    return { prefix, entries };
  });
};
