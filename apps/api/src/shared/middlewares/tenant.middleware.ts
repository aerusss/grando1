import type { FastifyRequest } from 'fastify';
import { prisma } from '@autocrm/database';
import { ForbiddenError, UnauthorizedError } from '../errors/index.js';

/**
 * Ensures every authenticated request has a valid, active tenant context.
 *
 * The auth middleware only verifies the JWT and copies `tenantId` to the
 * request. This middleware is the explicit multi-tenancy guard used by modules
 * before touching tenant-owned data.
 */
export async function requireTenantContext(request: FastifyRequest): Promise<void> {
  const tenantId = (request as unknown as { tenantId?: string }).tenantId;
  if (!tenantId) throw new UnauthorizedError('Missing tenant context');

  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { id: true, isActive: true },
  });

  if (!tenant) throw new UnauthorizedError('Tenant not found');
  if (!tenant.isActive) throw new ForbiddenError('Tenant is inactive');
}
