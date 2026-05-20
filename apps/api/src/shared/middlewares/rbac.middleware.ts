import type { FastifyRequest } from 'fastify';
import type { UserRole } from '@autocrm/database';
import { ForbiddenError, UnauthorizedError } from '../errors/index.js';

/**
 * RBAC guard factory. Returns a preHandler that ensures the authenticated user
 * has one of the allowed roles.
 *
 * Usage:
 *   app.get('/admin', { preHandler: [app.authenticate, requireRole('ADMIN')] }, handler)
 */
export function requireRole(...roles: UserRole[]) {
  return async function (request: FastifyRequest) {
    if (!request.user) throw new UnauthorizedError();
    if (!roles.includes(request.user.role)) {
      throw new ForbiddenError(`Requires one of: ${roles.join(', ')}`);
    }
  };
}

/** Allows ADMIN or SUPER_ADMIN. */
export const requireAdmin = requireRole('ADMIN', 'SUPER_ADMIN');

/** Allows users with management privileges. */
export const requireManager = requireRole('ADMIN', 'SUPER_ADMIN', 'MANAGER');

/** Allows users that can act on financial data. */
export const requireFinance = requireRole('ADMIN', 'SUPER_ADMIN', 'FINANCIAL');
