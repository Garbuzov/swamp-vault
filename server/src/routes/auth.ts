import { randomBytes } from 'node:crypto';
import type { FastifyPluginCallback, FastifyReply } from 'fastify';
import type { Pool } from 'pg';
import type { SessionSigner } from '../auth.ts';
import type { RateLimiter } from '../rate-limit.ts';
import * as users from '../users.ts';
import { resolveUser } from '../session-guard.ts';

export interface AuthRoutesOptions {
  pool: Pool;
  sessions: SessionSigner;
  limiter: RateLimiter;
  cookieName: string;
  csrfCookieName: string;
  cookieSecure: boolean;
  sessionTtlMs: number;
  registrationEnabled: boolean;
  allowedUsers: string[];
  /** Total account cap; 0 disables it. */
  maxUsers: number;
  minPasswordLength: number;
}

const credentialsSchema = {
  type: 'object',
  required: ['username', 'password'],
  additionalProperties: false,
  properties: {
    username: { type: 'string', minLength: 3, maxLength: 32, pattern: '^[A-Za-z0-9._-]+$' },
    password: { type: 'string', minLength: 1, maxLength: 512 },
  },
} as const;

const passwordChangeSchema = {
  type: 'object',
  required: ['currentPassword', 'newPassword'],
  additionalProperties: false,
  properties: {
    currentPassword: { type: 'string', minLength: 1, maxLength: 512 },
    newPassword: { type: 'string', minLength: 1, maxLength: 512 },
  },
} as const;

// hashed once at load: a login for an unknown user still pays the scrypt cost,
// so response time does not reveal whether the username exists
const DUMMY_HASH = await users.hashPassword(randomBytes(24).toString('base64url'));

export const authRoutes: FastifyPluginCallback<AuthRoutesOptions> = (fastify, opts) => {
  const cookieOptions = {
    path: '/',
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: opts.cookieSecure,
    maxAge: Math.floor(opts.sessionTtlMs / 1000),
  };

  // Double-submit CSRF token: readable by the client, echoed in x-csrf-token.
  const csrfCookieOptions = {
    path: '/',
    httpOnly: false,
    sameSite: 'lax' as const,
    secure: opts.cookieSecure,
    maxAge: Math.floor(opts.sessionTtlMs / 1000),
  };

  function startSession(
    reply: FastifyReply,
    user: { id: string; username: string; session_epoch: string },
  ): void {
    reply.setCookie(
      opts.cookieName,
      opts.sessions.issue(user.id, user.session_epoch),
      cookieOptions,
    );
    reply.setCookie(opts.csrfCookieName, randomBytes(32).toString('base64url'), csrfCookieOptions);
  }

  async function currentUser(request: { cookies: Record<string, string | undefined> }) {
    return resolveUser(opts.pool, opts.sessions, opts.cookieName, request.cookies);
  }

  fastify.post('/register', { schema: { body: credentialsSchema } }, async (request, reply) => {
    if (!opts.registrationEnabled) {
      return reply.code(403).send({ error: 'registration is disabled' });
    }
    if (!opts.limiter.check(request.ip)) {
      return reply.code(429).send({ error: 'too many attempts' });
    }
    // soft cap: two simultaneous registrations can overshoot by one, which a
    // private deployment tolerates; a strict cap would need a lock on the table
    if (opts.maxUsers > 0 && (await users.countUsers(opts.pool)) >= opts.maxUsers) {
      return reply.code(403).send({ error: 'registration is full' });
    }

    const { username, password } = request.body as { username: string; password: string };
    if (!users.isUsernameAllowed(username, opts.allowedUsers)) {
      return reply.code(403).send({ error: 'registration is invite-only' });
    }
    if (password.length < opts.minPasswordLength) {
      return reply
        .code(400)
        .send({ error: `password must be at least ${opts.minPasswordLength} characters` });
    }
    if (await users.findUserByUsername(opts.pool, username)) {
      return reply.code(409).send({ error: 'username is taken' });
    }

    let created: users.PublicUser;
    try {
      created = await users.createUser(opts.pool, username, await users.hashPassword(password));
    } catch (cause) {
      // a concurrent registration can slip past the pre-check; map the unique
      // violation to 409 instead of leaking a 500
      if (users.isUniqueViolation(cause)) {
        return reply.code(409).send({ error: 'username is taken' });
      }
      throw cause;
    }
    startSession(reply, { ...created, session_epoch: '1' });
    return reply.code(201).send({ authenticated: true, username: created.username });
  });

  fastify.post('/login', { schema: { body: credentialsSchema } }, async (request, reply) => {
    if (!opts.limiter.check(request.ip)) {
      return reply.code(429).send({ error: 'too many attempts' });
    }

    const { username, password } = request.body as { username: string; password: string };
    const user = await users.findUserByUsername(opts.pool, username);
    const passwordMatches = await users.verifyPassword(password, user?.password_hash ?? DUMMY_HASH);

    if (!user || !passwordMatches) {
      return reply.code(401).send({ error: 'invalid credentials' });
    }

    startSession(reply, user);
    return { authenticated: true, username: user.username };
  });

  fastify.post('/logout', async (_request, reply) => {
    reply.clearCookie(opts.cookieName, {
      path: '/',
      secure: opts.cookieSecure,
      httpOnly: true,
      sameSite: 'lax',
    });
    reply.clearCookie(opts.csrfCookieName, {
      path: '/',
      secure: opts.cookieSecure,
      sameSite: 'lax',
    });
    return { authenticated: false };
  });

  fastify.get('/session', async (request) => {
    const user = await currentUser(request);
    if (!user) return { authenticated: false };
    return { authenticated: true, username: user.username };
  });

  fastify.post('/password', { schema: { body: passwordChangeSchema } }, async (request, reply) => {
    const user = await currentUser(request);
    if (!user) return reply.code(401).send({ error: 'unauthorized' });

    const { currentPassword, newPassword } = request.body as {
      currentPassword: string;
      newPassword: string;
    };

    if (!(await users.verifyPassword(currentPassword, user.password_hash))) {
      return reply.code(401).send({ error: 'invalid credentials' });
    }
    if (newPassword.length < opts.minPasswordLength) {
      return reply
        .code(400)
        .send({ error: `password must be at least ${opts.minPasswordLength} characters` });
    }

    await users.updatePassword(opts.pool, user.id, await users.hashPassword(newPassword));
    // the epoch moved, so every old cookie is dead; re-issue one for this session
    const epoch = (await users.sessionEpoch(opts.pool, user.id)) ?? '1';
    startSession(reply, { id: user.id, username: user.username, session_epoch: epoch });
    return { authenticated: true, username: user.username };
  });

  fastify.delete('/account', async (request, reply) => {
    const user = await currentUser(request);
    if (!user) return reply.code(401).send({ error: 'unauthorized' });

    // the FK cascade removes vault_meta and vault_records too
    await users.deleteUser(opts.pool, user.id);
    reply.clearCookie(opts.cookieName, {
      path: '/',
      secure: opts.cookieSecure,
      httpOnly: true,
      sameSite: 'lax',
    });
    reply.clearCookie(opts.csrfCookieName, {
      path: '/',
      secure: opts.cookieSecure,
      sameSite: 'lax',
    });
    return { deleted: true };
  });
};
