import { prisma, Prisma, type UserRole } from '@autocrm/database';
import type { z } from 'zod';
import { ConflictError, ForbiddenError, NotFoundError } from '../../shared/errors/index.js';
import { hashPassword } from '../../shared/utils/password.js';
import { audit } from '../../shared/utils/audit.js';
import { ROLE_RANK } from '@autocrm/shared';
import type {
  inviteUserSchema,
  updateUserSchema,
  updateRoleSchema,
  listUsersQuerySchema,
} from './user.schema.js';

type InviteInput = z.infer<typeof inviteUserSchema>;
type UpdateInput = z.infer<typeof updateUserSchema>;
type UpdateRoleInput = z.infer<typeof updateRoleSchema>;
type ListQuery = z.infer<typeof listUsersQuerySchema>;

interface Actor {
  userId: string;
  tenantId: string;
  role: UserRole;
  ip?: string;
  ua?: string;
}

const SELECT_FIELDS = {
  id: true,
  tenantId: true,
  storeId: true,
  name: true,
  email: true,
  role: true,
  avatar: true,
  phone: true,
  isActive: true,
  lastLoginAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

export class UserService {
  async list(tenantId: string, query: ListQuery) {
    const { page, pageSize, search, role, storeId, isActive } = query;
    const where: Prisma.UserWhereInput = {
      tenantId,
      ...(role ? { role } : {}),
      ...(storeId ? { storeId } : {}),
      ...(isActive !== undefined ? { isActive } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const skip = (page - 1) * pageSize;
    const [items, total] = await prisma.$transaction([
      prisma.user.findMany({
        where,
        select: SELECT_FIELDS,
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.user.count({ where }),
    ]);
    return { items, total };
  }

  async invite(actor: Actor, input: InviteInput) {
    this.assertCanAssignRole(actor.role, input.role);

    const existing = await prisma.user.findFirst({
      where: { email: input.email, tenantId: actor.tenantId },
    });
    if (existing) throw new ConflictError('Email already exists in this tenant');

    const passwordHash = await hashPassword(input.password);

    const user = await prisma.user.create({
      data: {
        tenantId: actor.tenantId,
        storeId: input.storeId,
        name: input.name,
        email: input.email,
        passwordHash,
        role: input.role,
        phone: input.phone,
        isActive: true,
      },
      select: SELECT_FIELDS,
    });

    audit({
      tenantId: actor.tenantId,
      userId: actor.userId,
      action: 'USER_INVITED',
      entity: 'User',
      entityId: user.id,
      newData: { email: user.email, role: user.role },
      ipAddress: actor.ip,
      userAgent: actor.ua,
    });

    return user;
  }

  async update(actor: Actor, id: string, input: UpdateInput) {
    const target = await prisma.user.findFirst({ where: { id, tenantId: actor.tenantId } });
    if (!target) throw new NotFoundError('User');

    if (input.role && input.role !== target.role) {
      this.assertCanAssignRole(actor.role, input.role);
    }

    const data: Prisma.UserUpdateInput = { ...input };
    const updated = await prisma.user.update({
      where: { id },
      data,
      select: SELECT_FIELDS,
    });

    audit({
      tenantId: actor.tenantId,
      userId: actor.userId,
      action: 'USER_UPDATED',
      entity: 'User',
      entityId: id,
      newData: input as Record<string, unknown>,
      ipAddress: actor.ip,
      userAgent: actor.ua,
    });

    return updated;
  }

  async updateRole(actor: Actor, id: string, input: UpdateRoleInput) {
    this.assertCanAssignRole(actor.role, input.role);
    const target = await prisma.user.findFirst({ where: { id, tenantId: actor.tenantId } });
    if (!target) throw new NotFoundError('User');
    return prisma.user.update({
      where: { id },
      data: { role: input.role },
      select: SELECT_FIELDS,
    });
  }

  async deactivate(actor: Actor, id: string): Promise<void> {
    if (actor.userId === id) {
      throw new ForbiddenError('Cannot deactivate your own account');
    }
    const target = await prisma.user.findFirst({ where: { id, tenantId: actor.tenantId } });
    if (!target) throw new NotFoundError('User');
    await prisma.user.update({ where: { id }, data: { isActive: false } });
    await prisma.refreshToken.updateMany({
      where: { userId: id },
      data: { revokedAt: new Date() },
    });
  }

  /**
   * A user can only assign a role lower-or-equal to their own. ADMINs cannot
   * create SUPER_ADMINs, MANAGERs cannot create ADMINs, etc.
   */
  private assertCanAssignRole(actorRole: UserRole, targetRole: UserRole) {
    if (ROLE_RANK[actorRole] < ROLE_RANK[targetRole]) {
      throw new ForbiddenError(`Cannot assign role ${targetRole}`);
    }
  }
}

export const userService = new UserService();
