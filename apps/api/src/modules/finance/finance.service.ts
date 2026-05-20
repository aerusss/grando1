import { Prisma, prisma } from '@autocrm/database';
import type { z } from 'zod';
import { financeRepository } from './finance.repository.js';
import type {
  createTransactionSchema,
  listTransactionsQuerySchema,
  cashflowQuerySchema,
  dreQuerySchema,
} from './finance.schema.js';
import { NotFoundError } from '../../shared/errors/index.js';
import { Readable } from 'node:stream';
import { audit } from '../../shared/utils/audit.js';

type CreateInput = z.infer<typeof createTransactionSchema>;
type ListQuery = z.infer<typeof listTransactionsQuerySchema>;
type CashflowQuery = z.infer<typeof cashflowQuerySchema>;
type DreQuery = z.infer<typeof dreQuerySchema>;

interface ActorContext {
  userId: string;
  tenantId: string;
  ip?: string;
  ua?: string;
}

export class FinanceService {
  async list(tenantId: string, query: ListQuery) {
    const [items, total] = await financeRepository.findMany(tenantId, query);
    return { items, total };
  }

  async create(actor: ActorContext, input: CreateInput) {
    const tx = await financeRepository.create({
      tenantId: actor.tenantId,
      type: input.type,
      category: input.category,
      description: input.description,
      amount: new Prisma.Decimal(input.amount),
      dueDate: input.dueDate,
      vehicleId: input.vehicleId,
      customerId: input.customerId,
      dealId: input.dealId,
      notes: input.notes,
      status: 'PENDING',
    });
    audit({
      tenantId: actor.tenantId,
      userId: actor.userId,
      action: 'FINANCE_TX_CREATED',
      entity: 'FinancialTransaction',
      entityId: tx.id,
      newData: { type: input.type, amount: input.amount },
      ipAddress: actor.ip,
      userAgent: actor.ua,
    });
    return tx;
  }

  async markPaid(actor: ActorContext, id: string) {
    const existing = await financeRepository.findById(actor.tenantId, id);
    if (!existing) throw new NotFoundError('Transaction');
    const updated = await financeRepository.update(actor.tenantId, id, {
      status: 'PAID',
      paidAt: new Date(),
    });
    audit({
      tenantId: actor.tenantId,
      userId: actor.userId,
      action: 'FINANCE_TX_PAID',
      entity: 'FinancialTransaction',
      entityId: id,
      ipAddress: actor.ip,
      userAgent: actor.ua,
    });
    return updated;
  }

  async cashflow(tenantId: string, query: CashflowQuery) {
    const rows = await financeRepository.findInRange(tenantId, query.from, query.to);
    const byDay = new Map<string, { income: number; expense: number }>();

    for (const row of rows) {
      const key = row.dueDate.toISOString().slice(0, 10);
      const bucket = byDay.get(key) ?? { income: 0, expense: 0 };
      const amt = Number(row.amount);
      if (row.type === 'INCOME') bucket.income += row.status === 'PAID' ? amt : 0;
      else bucket.expense += row.status === 'PAID' ? amt : 0;
      byDay.set(key, bucket);
    }

    let accumulated = 0;
    return Array.from(byDay.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, { income, expense }]) => {
        const balance = income - expense;
        accumulated += balance;
        return { date, income, expense, balance, accumulated };
      });
  }

  async dre(tenantId: string, query: DreQuery) {
    const year = query.year ?? new Date().getFullYear();
    const from = new Date(year, 0, 1);
    const to = new Date(year, 11, 31, 23, 59, 59);
    const rows = await financeRepository.findInRange(tenantId, from, to);

    const months = Array.from({ length: 12 }, (_, i) => ({
      month: i + 1,
      grossRevenue: 0,
      operationalExpenses: 0,
      commissions: 0,
      netProfit: 0,
      margin: 0,
    }));

    for (const row of rows) {
      if (row.status !== 'PAID') continue;
      const m = row.dueDate.getMonth();
      const amt = Number(row.amount);
      if (row.type === 'INCOME') months[m]!.grossRevenue += amt;
      else if (row.category === 'COMMISSION') months[m]!.commissions += amt;
      else months[m]!.operationalExpenses += amt;
    }

    return months.map((m) => {
      const netProfit = m.grossRevenue - m.operationalExpenses - m.commissions;
      const margin = m.grossRevenue > 0 ? (netProfit / m.grossRevenue) * 100 : 0;
      return { ...m, netProfit, margin: Number(margin.toFixed(2)) };
    });
  }

  exportCsvStream(tenantId: string, query: ListQuery): Readable {
    const header = 'id,type,category,description,amount,status,dueDate,paidAt\n';
    let sent = false;

    async function* generator() {
      if (!sent) {
        sent = true;
        yield header;
      }
      let page = 1;
      for (;;) {
        const [items] = await financeRepository.findMany(tenantId, {
          ...query,
          page,
          pageSize: 200,
        });
        if (!items.length) break;
        for (const t of items) {
          yield `${[
            t.id,
            t.type,
            t.category,
            t.description.replace(/"/g, '""'),
            Number(t.amount),
            t.status,
            t.dueDate.toISOString().slice(0, 10),
            t.paidAt?.toISOString().slice(0, 10) ?? '',
          ]
            .map((c) => `"${c}"`)
            .join(',')}\n`;
        }
        if (items.length < 200) break;
        page++;
      }
    }

    return Readable.from(generator());
  }

  async vehicleProfitability(tenantId: string) {
    const sold = await prisma.vehicle.findMany({
      where: { tenantId, status: 'SOLD' },
      include: { expenses: true, deals: { where: { stage: 'WON' }, take: 1 } },
    });
    return sold
      .map((v) => {
        const purchase = Number(v.purchasePrice);
        const expenses = v.expenses.reduce((s, e) => s + Number(e.amount), 0);
        const sale = v.deals[0] ? Number(v.deals[0].salePrice) : Number(v.salePrice);
        const netProfit = sale - purchase - expenses;
        const margin = purchase > 0 ? (netProfit / purchase) * 100 : 0;
        return {
          vehicleId: v.id,
          brand: v.brand,
          model: v.model,
          year: v.year,
          purchasePrice: purchase,
          totalExpenses: expenses,
          salePrice: sale,
          netProfit,
          marginPercent: Number(margin.toFixed(2)),
        };
      })
      .sort((a, b) => b.netProfit - a.netProfit);
  }

  async salespersonPerformance(tenantId: string) {
    const users = await prisma.user.findMany({
      where: { tenantId, role: 'SALESPERSON', isActive: true },
      select: { id: true, name: true },
    });
    const results = await Promise.all(
      users.map(async (u) => {
        const deals = await prisma.deal.findMany({
          where: { tenantId, assigneeId: u.id, stage: 'WON' },
          select: { salePrice: true },
        });
        const commissions = await prisma.commission.findMany({
          where: { tenantId, userId: u.id },
          select: { amount: true },
        });
        const leads = await prisma.lead.count({
          where: { tenantId, assigneeId: u.id },
        });
        const won = deals.length;
        const totalRevenue = deals.reduce((s, d) => s + Number(d.salePrice), 0);
        return {
          userId: u.id,
          name: u.name,
          dealsWon: won,
          totalRevenue,
          totalCommission: commissions.reduce((s, c) => s + Number(c.amount), 0),
          averageTicket: won > 0 ? totalRevenue / won : 0,
          conversionRate: leads > 0 ? Number(((won / leads) * 100).toFixed(2)) : 0,
        };
      }),
    );
    return results.sort((a, b) => b.totalRevenue - a.totalRevenue);
  }
}

export const financeService = new FinanceService();
