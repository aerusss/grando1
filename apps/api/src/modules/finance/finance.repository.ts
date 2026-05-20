import { prisma, type Prisma } from '@autocrm/database';
import type { z } from 'zod';
import type { listTransactionsQuerySchema } from './finance.schema.js';

type ListQuery = z.infer<typeof listTransactionsQuerySchema>;

export class FinanceRepository {
  findMany(tenantId: string, query: ListQuery) {
    const { page, pageSize, type, status, from, to } = query;
    const where: Prisma.FinancialTransactionWhereInput = {
      tenantId,
      ...(type ? { type } : {}),
      ...(status ? { status } : {}),
      ...(from || to
        ? {
            dueDate: {
              ...(from ? { gte: from } : {}),
              ...(to ? { lte: to } : {}),
            },
          }
        : {}),
    };
    const skip = (page - 1) * pageSize;
    return prisma.$transaction([
      prisma.financialTransaction.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { dueDate: 'desc' },
      }),
      prisma.financialTransaction.count({ where }),
    ]);
  }

  findById(tenantId: string, id: string) {
    return prisma.financialTransaction.findFirst({ where: { id, tenantId } });
  }

  create(data: Prisma.FinancialTransactionUncheckedCreateInput) {
    return prisma.financialTransaction.create({ data });
  }

  update(tenantId: string, id: string, data: Prisma.FinancialTransactionUncheckedUpdateInput) {
    return prisma.financialTransaction.update({ where: { id, tenantId }, data });
  }

  delete(tenantId: string, id: string) {
    return prisma.financialTransaction.delete({ where: { id, tenantId } });
  }

  findInRange(tenantId: string, from: Date, to: Date) {
    return prisma.financialTransaction.findMany({
      where: { tenantId, dueDate: { gte: from, lte: to } },
      orderBy: { dueDate: 'asc' },
    });
  }
}

export const financeRepository = new FinanceRepository();
