import jwt from '@fastify/jwt';
import type { JwtPayload } from '@autocrm/shared';
import { env } from '@autocrm/config';
import type { FastifyInstance } from 'fastify';

export const jwtPlugin = jwt;

/**
 * Helper to sign an access token. Refresh tokens are issued separately and
 * persisted to the database so they can be revoked.
 */
export function signAccessToken(app: FastifyInstance, payload: Omit<JwtPayload, 'iat' | 'exp'>) {
  return app.jwt.sign(payload, { expiresIn: env.JWT_EXPIRES_IN });
}

export function verifyAccessToken(app: FastifyInstance, token: string): JwtPayload {
  return app.jwt.verify<JwtPayload>(token);
}
