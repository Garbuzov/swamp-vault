import type { FastifyReply, FastifyRequest } from 'fastify';
import type { Pool } from 'pg';
import type { SessionSigner } from './auth.ts';
import * as users from './users.ts';

export interface SessionGuardOptions {
  pool: Pool;
  sessions: SessionSigner;
  cookieName: string;
}

/**
 * Resolves a live user from the session cookie, or null when the session is absent,
 * expired, forged or revoked by a password change (session_epoch mismatch).
 */
export async function resolveUser(
  pool: Pool,
  sessions: SessionSigner,
  cookieName: string,
  cookies: Record<string, string | undefined>,
): Promise<users.UserRow | null> {
  const payload = sessions.verify(cookies[cookieName]);
  if (!payload) return null;
  const user = await users.findUserById(pool, payload.userId);
  if (!user || user.session_epoch !== payload.epoch) return null;
  return user;
}

/** onRequest hook: 401 unless a valid session cookie resolves a live user. */
export function sessionGuard({ pool, sessions, cookieName }: SessionGuardOptions) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const user = await resolveUser(pool, sessions, cookieName, request.cookies);
    if (!user) {
      await reply.code(401).send({ error: 'unauthorized' });
      return;
    }
    request.userId = user.id;
  };
}

/** The session guard has already resolved the user; a missing id is a wiring bug. */
export function requireUserId(request: FastifyRequest): string {
  if (!request.userId) throw new Error('session guard did not resolve a user');
  return request.userId;
}
