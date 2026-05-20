import type { DealStage } from '../types/deal.types.js';
import type { LeadClassification, LeadSource, LeadStatus } from '../types/lead.types.js';
import type { PaymentStatus } from '../types/finance.types.js';
import type { VehicleStatus } from '../types/vehicle.types.js';

export function getLeadStatusLabel(status: LeadStatus): string {
  const labels: Record<LeadStatus, string> = {
    NEW: 'Novo',
    CONTACTED: 'Contatado',
    QUALIFIED: 'Qualificado',
    NEGOTIATING: 'Negociando',
    PROPOSAL_SENT: 'Proposta enviada',
    WON: 'Ganho',
    LOST: 'Perdido',
    ARCHIVED: 'Arquivado',
  };
  return labels[status];
}

export function getLeadSourceLabel(source: LeadSource): string {
  const labels: Record<LeadSource, string> = {
    META_ADS: 'Meta Ads',
    GOOGLE_ADS: 'Google Ads',
    OLX: 'OLX',
    WEBMOTORS: 'Webmotors',
    INSTAGRAM: 'Instagram',
    FACEBOOK_ORGANIC: 'Facebook',
    WHATSAPP: 'WhatsApp',
    WEBSITE: 'Site',
    REFERRAL: 'Indicação',
    WALK_IN: 'Presencial',
    PHONE: 'Telefone',
    EMAIL: 'E-mail',
    ICARROS: 'iCarros',
    MERCADO_LIVRE: 'Mercado Livre',
    OTHER: 'Outro',
  };
  return labels[source];
}

export function getLeadSourceIcon(source: LeadSource): string {
  const icons: Record<LeadSource, string> = {
    META_ADS: '📘',
    GOOGLE_ADS: '🔍',
    OLX: '🟣',
    WEBMOTORS: '🚗',
    INSTAGRAM: '📸',
    FACEBOOK_ORGANIC: '👥',
    WHATSAPP: '💬',
    WEBSITE: '🌐',
    REFERRAL: '🤝',
    WALK_IN: '🏪',
    PHONE: '📞',
    EMAIL: '✉️',
    ICARROS: '🚙',
    MERCADO_LIVRE: '🛒',
    OTHER: '📋',
  };
  return icons[source];
}

export function getClassificationColor(c: LeadClassification): string {
  return { HOT: '#EF4444', WARM: '#F59E0B', COLD: '#3B82F6' }[c];
}

export function getClassificationLabel(c: LeadClassification): string {
  return { HOT: 'Quente 🔥', WARM: 'Morno ⚡', COLD: 'Frio ❄️' }[c];
}

export function getDealStageLabel(stage: DealStage): string {
  const labels: Record<DealStage, string> = {
    INITIAL_CONTACT: 'Contato inicial',
    TEST_DRIVE: 'Test drive',
    NEGOTIATION: 'Negociação',
    FINANCING_ANALYSIS: 'Financiamento',
    CONTRACT: 'Contrato',
    DELIVERY: 'Entrega',
    WON: 'Ganho',
    LOST: 'Perdido',
  };
  return labels[stage];
}

export function getLeadStatusColor(status: LeadStatus): string {
  const colors: Record<LeadStatus, string> = {
    NEW: '#3B82F6',
    CONTACTED: '#8B5CF6',
    QUALIFIED: '#06B6D4',
    NEGOTIATING: '#F59E0B',
    PROPOSAL_SENT: '#F97316',
    WON: '#10B981',
    LOST: '#EF4444',
    ARCHIVED: '#94A3B8',
  };
  return colors[status];
}

export function getPaymentStatusLabel(status: PaymentStatus): string {
  const labels: Record<PaymentStatus, string> = {
    PENDING: 'Pendente',
    PAID: 'Pago',
    OVERDUE: 'Vencido',
    CANCELLED: 'Cancelado',
    PARTIAL: 'Parcial',
  };
  return labels[status];
}

export function getVehicleStatusColor(status: VehicleStatus): string {
  const colors: Record<VehicleStatus, string> = {
    AVAILABLE: '#10B981',
    RESERVED: '#F59E0B',
    SOLD: '#64748B',
    PREPARATION: '#3B82F6',
    CONSIGNMENT: '#8B5CF6',
  };
  return colors[status];
}

export const LEAD_STATUS_TRANSITIONS: Record<LeadStatus, LeadStatus[]> = {
  NEW: ['CONTACTED', 'LOST', 'ARCHIVED'],
  CONTACTED: ['QUALIFIED', 'LOST', 'ARCHIVED'],
  QUALIFIED: ['NEGOTIATING', 'LOST', 'ARCHIVED'],
  NEGOTIATING: ['PROPOSAL_SENT', 'LOST', 'ARCHIVED'],
  PROPOSAL_SENT: ['WON', 'LOST', 'ARCHIVED'],
  WON: ['ARCHIVED'],
  LOST: ['ARCHIVED', 'NEW'],
  ARCHIVED: ['NEW'],
};

export function getLeadStatusTransitions(current: LeadStatus): LeadStatus[] {
  return LEAD_STATUS_TRANSITIONS[current] ?? [];
}

export function calculateBaseScore(lead: {
  budget?: number | null;
  vehicleId?: string | null;
  email?: string | null;
  source?: LeadSource;
  phone?: string;
  whatsapp?: string | null;
}): number {
  let score = 0;
  if (lead.budget && lead.budget > 0) score += 20;
  if (lead.vehicleId) score += 15;
  if (lead.email) score += 10;
  if (lead.source === 'META_ADS' || lead.source === 'GOOGLE_ADS') score += 10;
  if (lead.phone && lead.whatsapp) score += 5;
  return Math.min(score, 60);
}
