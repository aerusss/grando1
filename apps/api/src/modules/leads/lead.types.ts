import type { Lead, LeadSource, LeadStatus } from '@autocrm/database';

export type { LeadSource };
export type { LeadStatus };

/**
 * Actor context — copied from `vehicles/customers` modules so leads
 * carry the same audit/observability shape across the codebase.
 */
export interface ActorContext {
  userId: string;
  tenantId: string;
  ip?: string;
  ua?: string;
}

/**
 * Lifted out of the schemas file for use in services + repos without
 * a circular dependency on Zod-only inferred types.
 */
export interface LeadListFilters {
  page: number;
  pageSize: number;
  search?: string;
  status?: LeadStatus;
  source?: LeadSource;
  assigneeId?: string | null;
  vehicleId?: string;
  storeId?: string;
  archived?: boolean;
  createdFrom?: Date;
  createdTo?: Date;
  sortBy: 'createdAt' | 'updatedAt' | 'score' | 'nextFollowUp';
  sortOrder: 'asc' | 'desc';
}

/**
 * Shape that the webhook router hands to the service. Every external
 * lead source (Meta, Google, OLX, WhatsApp…) is expected to be
 * normalized **upstream in n8n** to this exact contract before reaching
 * the AutoCRM API. The API never tries to parse vendor-specific JSON.
 */
export interface NormalizedLeadPayload {
  name: string;
  phone: string;
  email?: string;
  whatsapp?: string;
  /** Free-text describing what the prospect is looking for. */
  interest?: string;
  budget?: number;
  notes?: string;
  /** Foreign references resolved on the n8n side. */
  vehicleId?: string;
  storeId?: string;
  /** UTM / campaign tracking. */
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmTerm?: string;
  utmContent?: string;
  /**
   * Caller-provided idempotency key. When present we de-duplicate via
   * Redis (24 h TTL) so re-deliveries from n8n / Meta retries do not
   * create duplicate leads.
   */
  idempotencyKey?: string;
  /** Vendor lead id (for traceability / future linking back). */
  externalId?: string;
  /** Free-form metadata bag — stored on `Lead.notes` if no notes given. */
  metadata?: Record<string, unknown>;
}

export interface IngestResult {
  lead: Lead;
  duplicated: boolean;
  reason?: string;
}
