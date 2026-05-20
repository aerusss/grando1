import { prisma, type Prisma } from '@autocrm/database';

const activeVehicles = (tenantId: string): Prisma.VehicleWhereInput => ({
  tenantId,
  deletedAt: null,
});
import { getRedis } from '../../shared/utils/redis.js';

const CACHE_TTL_SEC = 300;

export class DashboardService {
  private cacheKey(tenantId: string) {
    return `dashboard:${tenantId}:overview`;
  }

  async overview(tenantId: string) {
    const redis = getRedis();
    const key = this.cacheKey(tenantId);
    try {
      const cached = await redis.get(key);
      if (cached) return JSON.parse(cached) as Awaited<ReturnType<DashboardService['computeOverview']>>;
    } catch {
      /* cache miss */
    }

    const data = await this.computeOverview(tenantId);
    try {
      await redis.setex(key, CACHE_TTL_SEC, JSON.stringify(data));
    } catch {
      /* non-fatal */
    }
    return data;
  }

  private async computeOverview(tenantId: string) {
    const now = new Date();
    const startOfDay = new Date(now);
    startOfDay.setHours(0, 0, 0, 0);
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - 7);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const [
      stockByStatus,
      leadsToday,
      leadsWeek,
      leadsMonth,
      leadsByStatus,
      dealsMonth,
      revenueAgg,
      monthExpense,
      pendingIncome,
      stoppedVehicles,
      overduePayments,
      followUpsDue,
    ] = await Promise.all([
      prisma.vehicle.groupBy({ by: ['status'], where: activeVehicles(tenantId), _count: true }),
      prisma.lead.count({ where: { tenantId, createdAt: { gte: startOfDay }, isArchived: false } }),
      prisma.lead.count({ where: { tenantId, createdAt: { gte: startOfWeek }, isArchived: false } }),
      prisma.lead.count({ where: { tenantId, createdAt: { gte: startOfMonth }, isArchived: false } }),
      prisma.lead.groupBy({ by: ['status'], where: { tenantId, isArchived: false }, _count: true }),
      prisma.deal.count({
        where: { tenantId, closedAt: { gte: startOfMonth }, stage: 'WON' },
      }),
      prisma.deal.aggregate({
        where: { tenantId, closedAt: { gte: startOfMonth }, stage: 'WON' },
        _sum: { salePrice: true },
        _avg: { salePrice: true },
      }),
      prisma.financialTransaction.aggregate({
        where: {
          tenantId,
          type: 'EXPENSE',
          status: 'PAID',
          paidAt: { gte: startOfMonth },
        },
        _sum: { amount: true },
      }),
      prisma.financialTransaction.aggregate({
        where: { tenantId, type: 'INCOME', status: 'PENDING' },
        _sum: { amount: true },
      }),
      prisma.vehicle.count({
        where: { ...activeVehicles(tenantId), status: 'AVAILABLE', daysInStock: { gte: 30 } },
      }),
      prisma.financialTransaction.count({
        where: { tenantId, status: 'PENDING', dueDate: { lt: now } },
      }),
      prisma.lead.count({
        where: {
          tenantId,
          isArchived: false,
          nextFollowUp: { lte: now },
          status: { notIn: ['WON', 'LOST', 'ARCHIVED'] },
        },
      }),
    ]);

    const stockMap = Object.fromEntries(stockByStatus.map((s) => [s.status, s._count]));
    const leadStatusMap = Object.fromEntries(leadsByStatus.map((s) => [s.status, s._count]));

    const monthRevenue = Number(revenueAgg._sum.salePrice ?? 0);
    const avgTicket = Number(revenueAgg._avg.salePrice ?? 0);
    const totalLeads = leadsByStatus.reduce((s, g) => s + g._count, 0);
    const wonLeads = leadStatusMap['WON'] ?? 0;

    return {
      stock: {
        total: Object.values(stockMap).reduce((a, b) => a + b, 0),
        available: stockMap['AVAILABLE'] ?? 0,
        reserved: stockMap['RESERVED'] ?? 0,
        sold: stockMap['SOLD'] ?? 0,
        preparation: stockMap['PREPARATION'] ?? 0,
      },
      leads: {
        today: leadsToday,
        week: leadsWeek,
        month: leadsMonth,
        byStatus: leadStatusMap,
      },
      deals: {
        month: dealsMonth,
        revenue: monthRevenue,
        averageTicket: avgTicket,
        conversionRate: totalLeads > 0 ? Number(((wonLeads / totalLeads) * 100).toFixed(2)) : 0,
      },
      finance: {
        monthRevenue,
        monthExpense: Number(monthExpense._sum.amount ?? 0),
        cashBalance: monthRevenue - Number(monthExpense._sum.amount ?? 0),
        pendingReceivables: Number(pendingIncome._sum.amount ?? 0),
      },
      alerts: {
        stoppedVehicles,
        overduePayments,
        followUpsDue,
      },
    };
  }

  async sales(tenantId: string) {
    const now = new Date();
    const months: Array<{ month: string; count: number; revenue: number }> = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const end = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59);
      const [count, agg] = await Promise.all([
        prisma.deal.count({
          where: { tenantId, stage: 'WON', closedAt: { gte: d, lte: end } },
        }),
        prisma.deal.aggregate({
          where: { tenantId, stage: 'WON', closedAt: { gte: d, lte: end } },
          _sum: { salePrice: true },
        }),
      ]);
      months.push({
        month: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
        count,
        revenue: Number(agg._sum.salePrice ?? 0),
      });
    }
    return { monthly: months };
  }

  async stock(tenantId: string) {
    const [byStatus, byBrand, valueAgg] = await Promise.all([
      prisma.vehicle.groupBy({ by: ['status'], where: activeVehicles(tenantId), _count: true }),
      prisma.vehicle.groupBy({
        by: ['brand'],
        where: activeVehicles(tenantId),
        _count: true,
        orderBy: { _count: { brand: 'desc' } },
        take: 10,
      }),
      prisma.vehicle.aggregate({
        where: {
          ...activeVehicles(tenantId),
          status: { in: ['AVAILABLE', 'RESERVED', 'PREPARATION'] },
        },
        _sum: { salePrice: true },
      }),
    ]);
    return {
      byStatus: Object.fromEntries(byStatus.map((s) => [s.status, s._count])),
      topBrands: byBrand.map((b) => ({ brand: b.brand, count: b._count })),
      totalStockValue: Number(valueAgg._sum.salePrice ?? 0),
    };
  }

  async leadsMetrics(tenantId: string) {
    const since = new Date();
    since.setDate(since.getDate() - 30);
    const bySource = await prisma.lead.groupBy({
      by: ['source'],
      where: { tenantId, createdAt: { gte: since }, isArchived: false },
      _count: true,
    });
    return { last30DaysBySource: bySource.map((s) => ({ source: s.source, count: s._count })) };
  }

  async financeMetrics(tenantId: string) {
    const startOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const [income, expense, pendingCommissions] = await Promise.all([
      prisma.financialTransaction.aggregate({
        where: { tenantId, type: 'INCOME', status: 'PAID', paidAt: { gte: startOfMonth } },
        _sum: { amount: true },
      }),
      prisma.financialTransaction.aggregate({
        where: { tenantId, type: 'EXPENSE', status: 'PAID', paidAt: { gte: startOfMonth } },
        _sum: { amount: true },
      }),
      prisma.commission.aggregate({
        where: { tenantId, status: 'PENDING' },
        _sum: { amount: true },
      }),
    ]);
    const rev = Number(income._sum.amount ?? 0);
    const exp = Number(expense._sum.amount ?? 0);
    return {
      monthRevenue: rev,
      monthExpense: exp,
      monthProfit: rev - exp,
      margin: rev > 0 ? Number((((rev - exp) / rev) * 100).toFixed(2)) : 0,
      pendingCommissions: Number(pendingCommissions._sum.amount ?? 0),
    };
  }
}

export const dashboardService = new DashboardService();
