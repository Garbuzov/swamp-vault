import Fastify from 'fastify';
import type { FastifyError, FastifyInstance, FastifyServerOptions } from 'fastify';
import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import type { Pool } from 'pg';
import type { Config } from './config.ts';
import { createSessionSigner } from './auth.ts';
import { csrfGuard } from './csrf-guard.ts';
import { createRateLimiter } from './rate-limit.ts';
import { authRoutes } from './routes/auth.ts';
import { passwordCheckRoutes } from './routes/password-check.ts';
import { vaultRoutes } from './routes/vault.ts';
import { getOrCreateSessionSecret } from './settings.ts';
import { defaultLogger } from './logging.ts';

export async function buildApp(
  config: Config,
  pool: Pool,
  logger: FastifyServerOptions['logger'] = defaultLogger(config.logLevel),
): Promise<FastifyInstance> {
  const app = Fastify({
    logger,
    bodyLimit: config.maxBodyBytes,
    trustProxy: config.trustProxy,
  });

  // never echo internal detail to the client: 5xx collapse to a generic body, while
  // 4xx (validation, body limit) keep their status and message
  app.setErrorHandler((error: FastifyError, request, reply) => {
    const status = error.statusCode ?? 500;
    if (status >= 500) {
      request.log.error({ err: error }, 'request failed');
      return reply.code(500).send({ error: 'internal error' });
    }
    return reply.code(status).send({ error: error.message });
  });

  await app.register(helmet, {
    // this process only serves JSON; the static client gets its CSP from the reverse proxy
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: false,
  });

  await app.register(cookie);

  await app.register(cors, {
    origin: config.corsOrigin,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Authorization', 'Content-Type', 'x-csrf-token'],
    maxAge: 600,
  });

  csrfGuard(app, { cookieName: config.cookieName, csrfCookieName: config.csrfCookieName });

  app.addHook('onSend', async (_request, reply) => {
    reply.header('cache-control', 'no-store');
  });

  app.get('/healthz', () => ({ ok: true }));

  // SESSION_SECRET env wins; otherwise the first boot persists a random key in
  // the database, so sessions survive restarts and credential rotation.
  const sessionSecret = config.sessionSecret ?? (await getOrCreateSessionSecret(pool));
  const sessions = createSessionSigner(sessionSecret, config.sessionTtlMs);

  await app.register(authRoutes, {
    prefix: '/api/auth',
    pool,
    sessions,
    limiter: createRateLimiter(config.loginAttempts, config.loginWindowMs),
    cookieName: config.cookieName,
    csrfCookieName: config.csrfCookieName,
    cookieSecure: config.cookieSecure,
    sessionTtlMs: config.sessionTtlMs,
    registrationEnabled: config.registrationEnabled,
    allowedUsers: config.allowedUsers,
    maxUsers: config.maxUsers,
    minPasswordLength: config.minPasswordLength,
  });

  await app.register(vaultRoutes, {
    prefix: '/api/vault',
    pool,
    sessions,
    cookieName: config.cookieName,
    maxRecords: config.maxRecords,
    maxBodyBytes: config.maxBodyBytes,
  });

  await app.register(passwordCheckRoutes, {
    prefix: '/api',
    pool,
    sessions,
    cookieName: config.cookieName,
    hibpEnabled: config.hibpEnabled,
  });

  return app;
}
