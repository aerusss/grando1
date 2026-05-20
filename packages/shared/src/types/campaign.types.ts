export type CampaignPlatform = 'META' | 'GOOGLE' | 'OLX' | 'WEBMOTORS' | 'OTHER';
export type CampaignStatus = 'ACTIVE' | 'PAUSED' | 'ENDED' | 'DRAFT';

export interface Campaign {
  id: string;
  tenantId: string;
  name: string;
  platform: CampaignPlatform;
  budget: number;
  spent: number;
  leads: number;
  revenue: number;
  impressions: number;
  clicks: number;
  conversions: number;
  status: CampaignStatus;
  roi: number | null;
  cpl: number | null;
  conversionRate: number;
  createdAt: string;
  updatedAt: string;
}
