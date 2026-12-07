import 'fastify';

declare module 'fastify' {
  interface FastifyRequest {
    /** Set by the vault auth hook from the verified session cookie. */
    userId?: string;
  }
}
