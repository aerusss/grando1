import type { Customer } from './customer.types.js';
import type { User } from './user.types.js';
import type { Vehicle } from './vehicle.types.js';

export type LeadSource =
  | 'META_ADS'
  | 'GOOGLE_ADS'
  | 'OLX'
  | 'WEBMOTORS'
  | 'INSTAGRAM'
  | 'FACEBOOK_ORGANIC'
  | 'WHATSAPP'
  | 'WEBSITE'
  | 'REFERRAL'
  | 'WALK_IN'
  | 'PHONE'
  | 'EMAIL'
  | 'ICARROS'
  | 'MERCADO_LIVRE'
  | 'OTHER';

export type LeadStatus =
  | 'NEW'
  | 'CONTACTED'
  | 'QUALIFIED'
  | 'NEGOTIATING'
  | 'PROPOSAL_SENT'
  | 'WON'
  | 'LOST'
  | 'ARCHIVED';

export type LeadClassification = 'HOT' | 'WARM' | 'COLD';

export interface Lead {
  id: string;
  tenantId: string;
  customerId: string | null;
  vehicleId: string | null;
  assigneeId: string | null;
  name: string;
  email: string | null;
  phone: string;
  whatsapp: string | null;
  source: LeadSource;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  interest: string | null;
  budget: number | null;
  status: LeadStatus;
  score: number;
  aiScore: number | null;
  aiClassification: LeadClassification | null;
  aiReasoning: string | null;
  notes: string | null;
  nextFollowUp: string | null;
  isArchived: boolean;
  assignee: User | null;
  customer: Customer | null;
  vehicle: Vehicle | null;
  createdAt: string;
  updatedAt: string;
}

export interface LeadScore {
  score: number;
  classification: LeadClassification;
  reasoning: string;
  suggestedAction: string;
  followUpInHours: number;
}

export interface LeadFunnelStats {
  stages: Array<{
    status: LeadStatus;
    count: number;
    conversionRate: number;
  }>;
  totalLeads: number;
  wonDeals: number;
  overallConversionRate: number;
}

export interface LeadConversionStats {
  bySource: Array<{
    source: LeadSource;
    leads: number;
    won: number;
    rate: number;
    avgDaysToClose: number;
  }>;
}
