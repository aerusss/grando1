import { z } from 'zod';

export const adPlatformEnum = z.enum([
  'META_ADS',
  'GOOGLE_ADS',
  'OLX',
  'WEBMOTORS',
  'ICARROS',
  'MERCADO_LIVRE',
  'INSTAGRAM',
  'TIKTOK',
  'OTHER',
]);

export const campaignStatusEnum = z.enum(['ACTIVE', 'PAUSED', 'COMPLETED', 'DRAFT']);

export const createCampaignSchema = z.object({
  name: z.string().min(1).max(120),
  platform: adPlatformEnum,
  utmName: z.string().min(1).max(80).optional(),
  externalId: z.string().max(120).optional(),
  budget: z.coerce.number().nonnegative().optional(),
  spent: z.coerce.number().nonnegative().optional(),
  status: campaignStatusEnum.default('ACTIVE'),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
});

export const updateCampaignSchema = createCampaignSchema.partial();

export const idParamSchema = z.object({ id: z.string().cuid() });
