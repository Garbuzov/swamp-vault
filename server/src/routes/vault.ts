import type { FastifyPluginCallback } from 'fastify';
import type { Pool } from 'pg';
import type { SessionSigner } from '../auth.ts';
import * as repo from '../repo.ts';
import { requireUserId, sessionGuard } from '../session-guard.ts';
import { isUniqueViolation } from '../users.ts';

export interface VaultRoutesOptions {
  pool: Pool;
  sessions: SessionSigner;
  cookieName: string;
  /** Cap on records per user; 0 disables it. */
  maxRecords: number;
  /** Global request body limit, mirrored by the single-record schema. */
  maxBodyBytes: number;
}

/**
 * Bulk routes carry every record of the vault in one request, so the small global body
 * limit would fail a legitimate restore. These routes are authenticated, which is what
 * makes the larger cap acceptable.
 */
const BULK_BODY_LIMIT = 8 * 1024 * 1024;

/**
 * Per-field ciphertext cap. The route body limit is the real ceiling (enforced in
 * bytes before parsing), so each schema mirrors the transport it rides on instead of
 * naming a size the request body could never carry.
 */
function makeBlobSchema(maxLength: number) {
  return {
    type: 'object',
    required: ['nonce', 'ct'],
    additionalProperties: false,
    properties: {
      nonce: { type: 'string', minLength: 1, maxLength: 512 },
      ct: { type: 'string', minLength: 1, maxLength },
    },
  } as const;
}

const metaBodySchema = {
  type: 'object',
  required: ['kdf', 'verifier'],
  additionalProperties: false,
  properties: {
    kdf: { type: 'object' },
    verifier: { type: 'string', minLength: 1, maxLength: 512 },
  },
} as const;

const idParamsSchema = {
  type: 'object',
  required: ['id'],
  additionalProperties: false,
  properties: { id: { type: 'string', pattern: '^[A-Za-z0-9_-]{1,64}$' } },
} as const;

export const vaultRoutes: FastifyPluginCallback<VaultRoutesOptions> = (fastify, opts) => {
  // a single PUT rides on the global body limit, the bulk routes on BULK_BODY_LIMIT
  const recordBlob = makeBlobSchema(opts.maxBodyBytes);
  const bulkBlob = makeBlobSchema(BULK_BODY_LIMIT);

  const recordBodySchema = {
    type: 'object',
    required: ['v', 'wrappedKey', 'payload'],
    additionalProperties: false,
    properties: {
      v: { type: 'integer', minimum: 1, maximum: 1000 },
      wrappedKey: recordBlob,
      payload: recordBlob,
      createdAt: { type: 'string', maxLength: 64 },
      updatedAt: { type: 'string', maxLength: 64 },
    },
  } as const;

  const rewrapBodySchema = {
    type: 'object',
    required: ['records', 'meta'],
    additionalProperties: false,
    properties: {
      records: {
        type: 'array',
        maxItems: 10000,
        items: {
          type: 'object',
          required: ['id', 'wrappedKey'],
          additionalProperties: false,
          properties: {
            id: { type: 'string', pattern: '^[A-Za-z0-9_-]{1,64}$' },
            wrappedKey: bulkBlob,
          },
        },
      },
      meta: metaBodySchema,
    },
  } as const;

  const importBodySchema = {
    type: 'object',
    required: ['records', 'meta'],
    additionalProperties: false,
    properties: {
      records: {
        type: 'array',
        maxItems: 10000,
        items: {
          type: 'object',
          required: ['id', 'v', 'wrappedKey', 'payload'],
          additionalProperties: false,
          properties: {
            id: { type: 'string', pattern: '^[A-Za-z0-9_-]{1,64}$' },
            v: { type: 'integer', minimum: 1, maximum: 1000 },
            wrappedKey: bulkBlob,
            payload: bulkBlob,
            createdAt: { type: 'string', maxLength: 64 },
            updatedAt: { type: 'string', maxLength: 64 },
          },
        },
      },
      meta: metaBodySchema,
    },
  } as const;

  // every route below is scoped to the user resolved from the session cookie
  fastify.addHook('onRequest', sessionGuard(opts));

  fastify.get('/_meta', async (request, reply) => {
    const meta = await repo.getMeta(opts.pool, requireUserId(request));
    if (!meta) return reply.code(404).send({ error: 'meta not found' });
    return meta;
  });

  fastify.put('/_meta', { schema: { body: metaBodySchema } }, async (request) => {
    return repo.putMeta(opts.pool, requireUserId(request), request.body as repo.MetaBody);
  });

  // rotating the master password must be all-or-nothing, hence a single endpoint
  fastify.post(
    '/rewrap',
    { bodyLimit: BULK_BODY_LIMIT, schema: { body: rewrapBodySchema } },
    async (request, reply) => {
      const body = request.body as {
        records: { id: string; wrappedKey: repo.EncryptedBlob }[];
        meta: repo.MetaBody;
      };
      try {
        const updated = await repo.rewrapVault(
          opts.pool,
          requireUserId(request),
          body.records,
          body.meta,
        );
        return { updated };
      } catch (cause) {
        // the transaction rolled back, so nothing was applied. a missing record is the
        // one expected failure; anything else is a server fault and must not echo
        // database text to the client
        if (cause instanceof repo.RecordNotFoundError) {
          return reply.code(409).send({ error: 'record not found' });
        }
        throw cause;
      }
    },
  );

  // restoring a backup replaces the vault, so it must not be able to half-apply
  fastify.post(
    '/import',
    { bodyLimit: BULK_BODY_LIMIT, schema: { body: importBodySchema } },
    async (request, reply) => {
      const body = request.body as { records: repo.StoredRecord[]; meta: repo.MetaBody };
      // import replaces the whole vault, so the incoming list is the new total
      if (opts.maxRecords > 0 && body.records.length > opts.maxRecords) {
        return reply.code(403).send({ error: 'record limit reached' });
      }
      try {
        const imported = await repo.importVault(
          opts.pool,
          requireUserId(request),
          body.records,
          body.meta,
        );
        return { imported };
      } catch (cause) {
        // duplicate ids violate the primary key; map that to a client error without
        // leaking the SQL, and let anything else reach the app-wide error handler
        if (isUniqueViolation(cause)) {
          return reply.code(409).send({ error: 'duplicate record id' });
        }
        throw cause;
      }
    },
  );

  fastify.get('/', async (request) => ({
    records: await repo.listRecords(opts.pool, requireUserId(request)),
  }));

  fastify.get('/:id', { schema: { params: idParamsSchema } }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const record = await repo.getRecord(opts.pool, requireUserId(request), id);
    if (!record) return reply.code(404).send({ error: 'not found' });
    return record;
  });

  fastify.put(
    '/:id',
    { schema: { params: idParamsSchema, body: recordBodySchema } },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const userId = requireUserId(request);
      // an update never grows the vault, so only a brand-new id can breach the cap
      if (opts.maxRecords > 0 && (await repo.countRecords(opts.pool, userId)) >= opts.maxRecords) {
        const existing = await repo.getRecord(opts.pool, userId, id);
        if (!existing) {
          return reply.code(403).send({ error: 'record limit reached' });
        }
      }
      return repo.putRecord(opts.pool, userId, id, request.body as repo.RecordBody);
    },
  );

  fastify.delete('/:id', { schema: { params: idParamsSchema } }, async (request, reply) => {
    const { id } = request.params as { id: string };
    await repo.deleteRecord(opts.pool, requireUserId(request), id);
    return reply.code(204).send();
  });
};
