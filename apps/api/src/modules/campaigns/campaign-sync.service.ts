import { prisma, Prisma, type AdPlatform, type LeadSource } from '@autocrm/database';
import { env } from '@autocrm/config';
import { logger } from '../../shared/utils/logger.js';

const SOURCE_TO_PLATFORM: Partial<Record<LeadSource, AdPlatform>> = {
  META_ADS: 'META_ADS',
  GOOGLE_ADS: 'GOOGLE_ADS',
  INSTAGRAM: 'INSTAGRAM',
  FACEBOOK_ORGANIC: 'META_ADS',
  OLX: 'OLX',
  WEBMOTORS: 'WEBMOTORS',
  ICARROS: 'ICARROS',
  MERCADO_LIVRE: 'MERCADO_LIVRE',
};

const PLATFORM_LABELS: Record<AdPlatform, string> = {
  META_ADS: 'Meta Ads (Facebook/Instagram)',
  GOOGLE_ADS: 'Google Ads',
  OLX: 'OLX',
  WEBMOTORS: 'Webmotors',
  ICARROS: 'iCarros',
  MERCADO_LIVRE: 'Mercado Livre',
  INSTAGRAM: 'Instagram',
  TIKTOK: 'TikTok',
  OTHER: 'Outros',
};

export interface SyncResult {
  crm: { updated: number };
  meta: { status: 'skipped' | 'synced' | 'error'; message: string };
  google: { status: 'skipped' | 'synced' | 'error'; message: string };
}

/**
 * Recalculates campaign metrics from CRM data (leads + won deals).
 * Safe to run on a schedule — idempotent per tenant.
 */
export async function syncCampaignMetricsFromCrm(tenantId: string): Promise<number> {
  const leadsBySource = await prisma.lead.groupBy({
    by: ['source'],
    where: { tenantId, isArchived: false },
    _count: { _all: true },
  });

  let updated = 0;

  for (const row of leadsBySource) {
    const platform = SOURCE_TO_PLATFORM[row.source] ?? 'OTHER';
    const utmName = `crm-${platform.toLowerCase().replace(/_/g, '-')}`;

    let campaign = await prisma.campaign.findFirst({
      where: { tenantId, platform, utmName },
    });

    if (!campaign) {
      campaign = await prisma.campaign.create({
        data: {
          tenantId,
          name: PLATFORM_LABELS[platform],
          platform,
          utmName,
          status: 'ACTIVE',
        },
      });
    }

    const conversions = await prisma.lead.count({
      where: { tenantId, source: row.source, status: 'WON', isArchived: false },
    });

    const revenueAgg = await prisma.deal.aggregate({
      where: {
        tenantId,
        stage: 'WON',
        lead: { source: row.source },
      },
      _sum: { salePrice: true },
    });

    await prisma.campaign.update({
      where: { id: campaign.id },
      data: {
        leads: row._count._all,
        conversions,
        revenue: revenueAgg._sum.salePrice ?? new Prisma.Decimal(0),
      },
    });
    updated += 1;
  }

  return updated;
}

async function syncMetaAdsInsights(tenantId: string): Promise<SyncResult['meta']> {
  if (!env.META_APP_ID || !env.META_APP_SECRET) {
    return { status: 'skipped', message: 'Configure META_APP_ID e META_APP_SECRET no .env' };
  }
  const accountId = env.META_AD_ACCOUNT_ID;
  if (!accountId) {
    return {
      status: 'skipped',
      message: 'Configure META_AD_ACCOUNT_ID para sincronizar gastos do Meta Ads',
    };
  }

  try {
    const tokenUrl = new URL('https://graph.facebook.com/v19.0/oauth/access_token');
    tokenUrl.searchParams.set('client_id', env.META_APP_ID);
    tokenUrl.searchParams.set('client_secret', env.META_APP_SECRET);
    tokenUrl.searchParams.set('grant_type', 'client_credentials');

    const tokenRes = await fetch(tokenUrl);
    if (!tokenRes.ok) {
      return { status: 'error', message: `Meta token error: ${tokenRes.status}` };
    }
    const { access_token: accessToken } = (await tokenRes.json()) as { access_token?: string };
    if (!accessToken) {
      return { status: 'error', message: 'Meta não retornou access_token' };
    }

    const insightsUrl = new URL(
      `https://graph.facebook.com/v19.0/act_${accountId}/insights`,
    );
    insightsUrl.searchParams.set('fields', 'spend,impressions,clicks,actions');
    insightsUrl.searchParams.set('date_preset', 'last_30d');
    insightsUrl.searchParams.set('access_token', accessToken);

    const insightsRes = await fetch(insightsUrl);
    if (!insightsRes.ok) {
      return { status: 'error', message: `Meta insights error: ${insightsRes.status}` };
    }

    const body = (await insightsRes.json()) as {
      data?: Array<{
        spend?: string;
        impressions?: string;
        clicks?: string;
      }>;
    };
    const row = body.data?.[0];
    if (!row) {
      return { status: 'synced', message: 'Meta conectado; sem dados de insights no período' };
    }

    const utmName = 'crm-meta-ads';
    const campaign = await prisma.campaign.findFirst({
      where: { tenantId, platform: 'META_ADS', utmName },
    });
    if (campaign) {
      await prisma.campaign.update({
        where: { id: campaign.id },
        data: {
          spent: new Prisma.Decimal(row.spend ?? 0),
          impressions: parseInt(row.impressions ?? '0', 10) || 0,
          clicks: parseInt(row.clicks ?? '0', 10) || 0,
          externalId: accountId,
        },
      });
    }

    return { status: 'synced', message: 'Métricas Meta Ads atualizadas (últimos 30 dias)' };
  } catch (err) {
    logger.warn('Meta Ads sync failed', { tenantId, err });
    return { status: 'error', message: (err as Error).message };
  }
}

async function syncGoogleAdsInsights(_tenantId: string): Promise<SyncResult['google']> {
  if (!env.GOOGLE_ADS_CLIENT_ID || !env.GOOGLE_ADS_CLIENT_SECRET) {
    return {
      status: 'skipped',
      message: 'Configure GOOGLE_ADS_CLIENT_ID e GOOGLE_ADS_CLIENT_SECRET no .env',
    };
  }
  if (!env.GOOGLE_ADS_DEVELOPER_TOKEN) {
    return {
      status: 'skipped',
      message: 'Configure GOOGLE_ADS_DEVELOPER_TOKEN para sync Google Ads (Sprint 4)',
    };
  }

  return {
    status: 'skipped',
    message:
      'Google Ads API requer OAuth2 + customer ID — use webhook de leads via n8n enquanto isso',
  };
}

export async function runFullCampaignSync(tenantId: string): Promise<SyncResult> {
  const updated = await syncCampaignMetricsFromCrm(tenantId);
  const meta = await syncMetaAdsInsights(tenantId);
  const google = await syncGoogleAdsInsights(tenantId);
  return { crm: { updated }, meta, google };
}
