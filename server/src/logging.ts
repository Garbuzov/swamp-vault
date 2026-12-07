import type { FastifyServerOptions } from 'fastify';

/**
 * Paths that must never reach the logs. Fastify's default request/response
 * serializers already omit headers and bodies; this redaction is the second
 * layer for any explicit `log.info({ ... })` call.
 */
export const SENSITIVE_LOG_PATHS = [
  'req.body',
  'req.headers.cookie',
  'req.headers.authorization',
  'req.headers["x-csrf-token"]',
  'res.headers["set-cookie"]',
  'body',
  'cookie',
  'authorization',
  'verifier',
  'password',
  'wrappedKey',
  'payload',
  'ct',
];

/** Structured logs with redaction; the level comes from LOG_LEVEL. */
export function defaultLogger(level: string): FastifyServerOptions['logger'] {
  return {
    level,
    redact: { paths: SENSITIVE_LOG_PATHS, censor: '[redacted]' },
  };
}
