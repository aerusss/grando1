import { prisma, Prisma } from '@autocrm/database';
import { NotFoundError } from '../../shared/errors/index.js';
import { runFullCampaignSync } from './campaign-sync.service.js';
import type { createCampaignSchema, updateCampaignSchema } from './campaign.schema.js';
import type { z } from 'zod';

type CreateInput = z.infer<typeof createCampaignSchema>;
type UpdateInput = z.infer<typeof updateCampaignSchema>;

export class CampaignService {
  async list(tenantId: string) {
    const campaigns = await prisma.campaign.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
    });
    return campaigns.map((c) => this.withMetrics(c));
  }

  async roiReport(tenantId: string) {
    const items = await this.list(tenantId);
    return items.sort((a, b) => (b.roi ?? 0) - (a.roi ?? 0));
  }

  async getById(tenantId: string, id: string) {
    const c = await prisma.campaign.findFirst({ where: { id, tenantId } });
    if (!c) throw new NotFoundError('Campaign');
    return this.withMetrics(c);
  }

  async create(tenantId: string, input: CreateInput) {
    const utmName =
      input.utmName ?? `manual-${input.platform.toLowerCase()}-${Date.now().toString(36)}`;
    const created = await prisma.campaign.create({
      data: {
        tenantId,
        name: input.name,
        platform: input.platform,
        utmName,
        externalId: input.externalId,
        budget: input.budget != null ? new Prisma.Decimal(input.budget) : undefined,
        spent: input.spent != null ? new Prisma.Decimal(input.spent) : undefined,
        status: input.status,
        startDate: input.startDate,
        endDate: input.endDate,
      },
    });
    return this.withMetrics(created);
  }

  async update(tenantId: string, id: string, input: UpdateInput) {
    await this.getById(tenantId, id);
    const updated = await prisma.campaign.update({
      where: { id },
      data: {
        name: input.name,
        platform: input.platform,
        utmName: input.utmName,
        externalId: input.externalId,
        budget: input.budget != null ? new Prisma.Decimal(input.budget) : undefined,
        spent: input.spent != null ? new Prisma.Decimal(input.spent) : undefined,
        status: input.status,
        startDate: input.startDate,
        endDate: input.endDate,
      },
    });
    return this.withMetrics(updated);
  }

  async sync(tenantId: string) {
    return runFullCampaignSync(tenantId);
  }

  private withMetrics(c: {
    id: string;
    name: string;
    platform: string;
    spent: { toString(): string };
    leads: number;
    revenue: { toString(): string };
    impressions: number;
    clicks: number;
    conversions: number;
    status: string;
    [k: string]: unknown;
  }) {
    const spent = Number(c.spent);
    const revenue = Number(c.revenue);
    const roi = spent > 0 ? ((revenue - spent) / spent) * 100 : null;
    const cpl = c.leads > 0 ? spent / c.leads : null;
    const conversionRate = c.leads > 0 ? (c.conversions / c.leads) * 100 : 0;
    return {
      ...c,
      spent,
      revenue,
      roi: roi !== null ? Number(roi.toFixed(2)) : null,
      cpl: cpl !== null ? Number(cpl.toFixed(2)) : null,
      conversionRate: Number(conversionRate.toFixed(2)),
    };
  }
}

export const campaignService = new CampaignService();
