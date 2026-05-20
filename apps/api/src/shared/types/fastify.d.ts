import 'fastify';
import type { JwtPayload, AuthUser } from '@autocrm/shared';

declare module 'fastify' {
  interface FastifyRequest {
    /** JWT payload decoded by the auth middleware. */
    user: JwtPayload;
    /** Convenience access to the tenant id extracted from the JWT. */
    tenantId: string;
    /** Optional store id extracted from the JWT. */
    storeId: string | null;
    /** Unique request id. */
    requestId: string;
  }

  interface FastifyInstance {
    /** Decode + verify JWT. Throws on failure. */
    authenticate: (request: import('fastify').FastifyRequest) => Promise<void>;
  }
}

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: JwtPayload;
    user: JwtPayload;
  }
}

export type RequestUser = AuthUser;
