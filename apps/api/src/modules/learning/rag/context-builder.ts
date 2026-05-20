import { prisma } from '@autocrm/database';

export interface RAGContext {
  stockSummary: string;
  leadsSummary: string;
  financeSummary: string;
  recentAlerts: string;
  tenantKnowledge: string;
  relevantMemories: string;
}

export class ContextBuilder {
  async buildContextForTenant(tenantId: string): Promise<RAGContext> {
    const [stockData, leadsData, financeData, knowledge, alerts] = await Promise.all([
      this.getStockContext(tenantId),
      this.getLeadsContext(tenantId),
      this.getFinanceContext(tenantId),
      this.getKnowledgeBase(tenantId),
      this.getAlerts(tenantId),
    ]);

    return {
      stockSummary: stockData,
      leadsSummary: leadsData,
      financeSummary: financeData,
      recentAlerts: alerts,
      tenantKnowledge: knowledge,
      relevantMemories: '',
    };
  }

  private async getStockContext(tenantId: string): Promise<string> {
    const [byStatus, stoppedVehicles, recentAdditions] = await Promise.all([
      prisma.vehicle.groupBy({
        by: ['status'],
        where: { tenantId, deletedAt: null },
        _count: true,
      }),
      prisma.vehicle.findMany({
        where: {
          tenantId,
          status: 'AVAILABLE',
          daysInStock: { gte: 30 },
          deletedAt: null,
        },
        select: {
          brand: true,
          model: true,
          year: true,
          daysInStock: true,
          salePrice: true,
        },
        orderBy: { daysInStock: 'desc' },
        take: 5,
      }),
      prisma.vehicle.findMany({
        where: { tenantId, deletedAt: null },
        select: { brand: true, model: true, year: true, salePrice: true, status: true },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
    ]);

    const statusMap = byStatus.reduce<Record<string, number>>((acc, s) => {
      acc[s.status] = s._count;
      return acc;
    }, {});

    let context = `ESTOQUE ATUAL:
- Disponíveis: ${statusMap.AVAILABLE ?? 0}
- Reservados: ${statusMap.RESERVED ?? 0}
- Em preparação: ${statusMap.PREPARATION ?? 0}
- Vendidos: ${statusMap.SOLD ?? 0}
`;

    if (stoppedVehicles.length > 0) {
      context += '\nVEÍCULOS PARADOS (>30 dias):\n';
      for (const v of stoppedVehicles) {
        context += `- ${v.brand} ${v.model} ${v.year}: ${v.daysInStock} dias, R$ ${Number(v.salePrice).toLocaleString('pt-BR')}\n`;
      }
    }

    if (recentAdditions.length > 0) {
      context += '\nÚLTIMAS ADIÇÕES:\n';
      for (const v of recentAdditions) {
        context += `- ${v.brand} ${v.model} ${v.year} (${v.status})\n`;
      }
    }

    return context;
  }

  private async getLeadsContext(tenantId: string): Promise<string> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [byStatus, hotLeads, todayLeads] = await Promise.all([
      prisma.lead.groupBy({
        by: ['status'],
        where: { tenantId, isArchived: false },
        _count: true,
      }),
      prisma.lead.findMany({
        where: { tenantId, isArchived: false, aiScore: { gte: 70 } },
        select: { name: true, phone: true, interest: true, nextFollowUp: true, aiScore: true },
        orderBy: { aiScore: 'desc' },
        take: 5,
      }),
      prisma.lead.count({
        where: { tenantId, createdAt: { gte: today } },
      }),
    ]);

    const statusMap = byStatus.reduce<Record<string, number>>((acc, s) => {
      acc[s.status] = s._count;
      return acc;
    }, {});

    let context = `LEADS:
- Hoje: ${todayLeads} novos
- Novos: ${statusMap.NEW ?? 0}
- Contatados: ${statusMap.CONTACTED ?? 0}
- Em negociação: ${statusMap.NEGOTIATING ?? 0}
`;

    if (hotLeads.length > 0) {
      context += '\nLEADS QUENTES (score >= 70):\n';
      for (const l of hotLeads) {
        const followUp = l.nextFollowUp
          ? new Date(l.nextFollowUp).toLocaleDateString('pt-BR')
          : 'sem data';
        context += `- ${l.name} (score ${l.aiScore ?? 0}): ${l.interest ?? 'sem interesse'}, follow-up ${followUp}\n`;
      }
    }

    return context;
  }

  private async getFinanceContext(tenantId: string): Promise<string> {
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const [monthRevenue, monthExpenses, pendingDue] = await Promise.all([
      prisma.financialTransaction.aggregate({
        where: { tenantId, type: 'INCOME', status: 'PAID', paidAt: { gte: startOfMonth } },
        _sum: { amount: true },
      }),
      prisma.financialTransaction.aggregate({
        where: { tenantId, type: 'EXPENSE', status: 'PAID', paidAt: { gte: startOfMonth } },
        _sum: { amount: true },
      }),
      prisma.financialTransaction.findMany({
        where: {
          tenantId,
          status: 'PENDING',
          dueDate: { lte: new Date(Date.now() + 7 * 86400000) },
        },
        select: { description: true, amount: true, dueDate: true, type: true },
        orderBy: { dueDate: 'asc' },
        take: 5,
      }),
    ]);

    const revenue = Number(monthRevenue._sum.amount ?? 0);
    const expenses = Number(monthExpenses._sum.amount ?? 0);

    let context = `FINANCEIRO DO MÊS:
- Receita: R$ ${revenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
- Despesas: R$ ${expenses.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
- Lucro bruto: R$ ${(revenue - expenses).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
`;

    if (pendingDue.length > 0) {
      context += '\nCONTAS VENCENDO (7 dias):\n';
      for (const t of pendingDue) {
        const date = new Date(t.dueDate).toLocaleDateString('pt-BR');
        context += `- ${t.description}: R$ ${Number(t.amount).toLocaleString('pt-BR')} (${date}) [${t.type}]\n`;
      }
    }

    return context;
  }

  private async getAlerts(tenantId: string): Promise<string> {
    const alerts: string[] = [];

    const stoppedCount = await prisma.vehicle.count({
      where: {
        tenantId,
        status: 'AVAILABLE',
        daysInStock: { gte: 30 },
        deletedAt: null,
      },
    });
    if (stoppedCount > 0) {
      alerts.push(`⚠️ ${stoppedCount} veículo(s) parado(s) há mais de 30 dias`);
    }

    const overdueCount = await prisma.financialTransaction.count({
      where: { tenantId, status: 'PENDING', dueDate: { lt: new Date() } },
    });
    if (overdueCount > 0) {
      alerts.push(`⚠️ ${overdueCount} conta(s) vencida(s)`);
    }

    const followUpCount = await prisma.lead.count({
      where: {
        tenantId,
        isArchived: false,
        nextFollowUp: { lte: new Date() },
        status: { in: ['NEW', 'CONTACTED', 'QUALIFIED'] },
      },
    });
    if (followUpCount > 0) {
      alerts.push(`⚠️ ${followUpCount} follow-up(s) pendente(s)`);
    }

    return alerts.length > 0 ? `ALERTAS:\n${alerts.join('\n')}` : 'Sem alertas no momento.';
  }

  private async getKnowledgeBase(tenantId: string): Promise<string> {
    const knowledge = await prisma.assistantKnowledge.findMany({
      where: { tenantId, isActive: true },
      orderBy: { useCount: 'desc' },
      take: 10,
    });

    if (knowledge.length === 0) return '';

    return `CONHECIMENTO DA LOJA:\n${knowledge
      .map((k) => `Q: ${k.question}\nR: ${k.answer}`)
      .join('\n---\n')}`;
  }
}
