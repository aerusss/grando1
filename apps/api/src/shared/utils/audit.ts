import { prisma } from '@autocrm/database';
import { logger } from './logger.js';

/**
 * Fire-and-forget audit logger. Never blocks the request — failures are logged
 * but never propagated, since auditing is best-effort by design.
 */
export interface AuditInput {
  tenantId: string;
  userId?: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  oldData?: unknown;
  newData?: unknown;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export function audit(input: AuditInput): void {
  prisma.auditLog
    .create({
      data: {
        tenantId: input.tenantId,
        userId: input.userId ?? null,
        action: input.action,
        entity: input.entity,
        entityId: input.entityId ?? null,
        oldData: (input.oldData as never) ?? null,
        newData: (input.newData as never) ?? null,
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null,
      },
    })
    .catch((err: Error) => {
      logger.warn('Failed to write audit log', { error: err.message, ...input });
    });
}
