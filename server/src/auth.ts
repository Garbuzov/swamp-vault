import { createHmac, randomBytes } from 'node:crypto';
import { safeEqual } from './secure-compare.ts';

export interface SessionPayload {
  userId: string;
  epoch: string;
}

export interface SessionSigner {
  issue(userId: string, epoch: string): string;
  verify(token: string | undefined): SessionPayload | null;
}

/**
 * Stateless session: "<userId>.<epoch>.<expiresAt>.<hmac>". The epoch ties the cookie
 * to the user's current password, so changing the password drops every session.
 */
export function createSessionSigner(secret: string, ttlMs: number): SessionSigner {
  const sign = (payload: string) =>
    createHmac('sha256', secret).update(payload).digest('base64url');

  return {
    issue(userId: string, epoch: string): string {
      const payload = `${userId}.${epoch}.${Date.now() + ttlMs}`;
      return `${payload}.${sign(payload)}`;
    },

    verify(token: string | undefined): SessionPayload | null {
      if (!token) return null;
      const parts = token.split('.');
      if (parts.length !== 4) return null;

      const [userId, epoch, expires, signature] = parts as [string, string, string, string];
      if (!safeEqual(signature, sign(`${userId}.${epoch}.${expires}`))) return null;

      const expiresAt = Number(expires);
      if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) return null;

      return { userId, epoch };
    },
  };
}

export function randomUserId(): string {
  return randomBytes(12).toString('base64url');
}
