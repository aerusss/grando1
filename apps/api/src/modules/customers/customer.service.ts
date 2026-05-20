import { prisma, Prisma } from '@autocrm/database';
import type { z } from 'zod';
import { NotFoundError } from '../../shared/errors/index.js';
import { audit } from '../../shared/utils/audit.js';
import { getStorage } from '../../shared/utils/storage.js';
import type {
  createCustomerSchema,
  updateCustomerSchema,
  listCustomersQuerySchema,
  createInteractionSchema,
} from './customer.schema.js';

type CreateInput = z.infer<typeof createCustomerSchema>;
type UpdateInput = z.infer<typeof updateCustomerSchema>;
type ListQuery = z.infer<typeof listCustomersQuerySchema>;
type InteractionInput = z.infer<typeof createInteractionSchema>;

interface ActorContext {
  userId: string;
  tenantId: string;
  ip?: string;
  ua?: string;
}

export class CustomerService {
  async list(tenantId: string, query: ListQuery) {
    const { page, pageSize, search, type, tag, city, state, isActive, sortBy, sortOrder } = query;

    const where: Prisma.CustomerWhereInput = {
      tenantId,
      ...(type ? { type } : {}),
      ...(tag ? { tags: { has: tag } } : {}),
      ...(city ? { city: { contains: city, mode: 'insensitive' } } : {}),
      ...(state ? { state } : {}),
      ...(isActive !== undefined ? { isActive } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
              { phone: { contains: search } },
              { whatsapp: { contains: search } },
              { cpfCnpj: { contains: search } },
            ],
          }
        : {}),
    };

    const skip = (page - 1) * pageSize;

    const [items, total] = await prisma.$transaction([
      prisma.customer.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { [sortBy]: sortOrder },
        include: { _count: { select: { leads: true, deals: true, interactions: true } } },
      }),
      prisma.customer.count({ where }),
    ]);

    return { items, total };
  }

  async getById(tenantId: string, id: string) {
    const customer = await prisma.customer.findFirst({
      where: { id, tenantId },
      include: {
        interactions: {
          orderBy: { createdAt: 'desc' },
          take: 30,
          include: { user: { select: { id: true, name: true } } },
        },
        documents: true,
        leads: { orderBy: { createdAt: 'desc' }, take: 10 },
        deals: { orderBy: { createdAt: 'desc' }, take: 10 },
      },
    });
    if (!customer) throw new NotFoundError('Customer');
    return customer;
  }

  async create(actor: ActorContext, input: CreateInput) {
    const customer = await prisma.customer.create({
      data: {
        tenantId: actor.tenantId,
        name: input.name,
        cpfCnpj: input.cpfCnpj,
        email: input.email,
        phone: input.phone,
        whatsapp: input.whatsapp,
        birthDate: input.birthDate,
        address: input.address,
        city: input.city,
        state: input.state,
        zip: input.zip,
        type: input.type,
        tags: input.tags,
        notes: input.notes,
      },
    });

    audit({
      tenantId: actor.tenantId,
      userId: actor.userId,
      action: 'CUSTOMER_CREATED',
      entity: 'Customer',
      entityId: customer.id,
      newData: { name: customer.name, phone: customer.phone },
      ipAddress: actor.ip,
      userAgent: actor.ua,
    });

    return customer;
  }

  async update(actor: ActorContext, id: string, input: UpdateInput) {
    const existing = await prisma.customer.findFirst({ where: { id, tenantId: actor.tenantId } });
    if (!existing) throw new NotFoundError('Customer');

    const updated = await prisma.customer.update({
      where: { id },
      data: { ...input },
    });

    audit({
      tenantId: actor.tenantId,
      userId: actor.userId,
      action: 'CUSTOMER_UPDATED',
      entity: 'Customer',
      entityId: id,
      newData: input as Record<string, unknown>,
      ipAddress: actor.ip,
      userAgent: actor.ua,
    });

    return updated;
  }

  /** Soft-delete: marks customer as inactive instead of physically deleting. */
  async deactivate(actor: ActorContext, id: string) {
    const existing = await prisma.customer.findFirst({ where: { id, tenantId: actor.tenantId } });
    if (!existing) throw new NotFoundError('Customer');

    await prisma.customer.update({ where: { id }, data: { isActive: false } });

    audit({
      tenantId: actor.tenantId,
      userId: actor.userId,
      action: 'CUSTOMER_DEACTIVATED',
      entity: 'Customer',
      entityId: id,
      ipAddress: actor.ip,
      userAgent: actor.ua,
    });
  }

  // ---------- Interactions ----------
  async getInteractions(tenantId: string, customerId: string) {
    const exists = await prisma.customer.findFirst({ where: { id: customerId, tenantId } });
    if (!exists) throw new NotFoundError('Customer');
    return prisma.customerInteraction.findMany({
      where: { customerId },
      orderBy: { createdAt: 'desc' },
      include: { user: { select: { id: true, name: true } } },
    });
  }

  async addInteraction(actor: ActorContext, customerId: string, input: InteractionInput) {
    const customer = await prisma.customer.findFirst({
      where: { id: customerId, tenantId: actor.tenantId },
    });
    if (!customer) throw new NotFoundError('Customer');

    return prisma.customerInteraction.create({
      data: {
        customerId,
        userId: actor.userId,
        tenantId: actor.tenantId,
        type: input.type,
        channel: input.channel,
        subject: input.subject,
        content: input.content,
        duration: input.duration,
        scheduledAt: input.scheduledAt,
        completedAt: input.completedAt,
      },
    });
  }

  // ---------- Documents ----------
  async addDocument(
    actor: ActorContext,
    customerId: string,
    file: { buffer: Buffer; filename: string; mimeType: string },
    docType: string,
  ) {
    const customer = await prisma.customer.findFirst({
      where: { id: customerId, tenantId: actor.tenantId },
    });
    if (!customer) throw new NotFoundError('Customer');

    const storage = getStorage();
    const upload = await storage.upload(file.buffer, {
      filename: file.filename,
      mimeType: file.mimeType,
      folder: `tenants/${actor.tenantId}/customers/${customerId}/documents`,
      size: file.buffer.length,
    });

    return prisma.customerDocument.create({
      data: {
        customerId,
        name: file.filename,
        type: docType,
        url: upload.url,
      },
    });
  }

  // ---------- Deals ----------
  async getDeals(tenantId: string, customerId: string) {
    const exists = await prisma.customer.findFirst({ where: { id: customerId, tenantId } });
    if (!exists) throw new NotFoundError('Customer');
    return prisma.deal.findMany({
      where: { customerId },
      orderBy: { createdAt: 'desc' },
      include: { vehicle: { select: { id: true, brand: true, model: true, year: true } } },
    });
  }
}

export const customerService = new CustomerService();
