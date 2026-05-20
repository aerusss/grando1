import type { DealStage } from '../types/deal.types.js';

const ALLOWED_DEAL_TRANSITIONS: Record<DealStage, DealStage[]> = {
  INITIAL_CONTACT: ['TEST_DRIVE', 'LOST'],
  TEST_DRIVE: ['NEGOTIATION', 'LOST'],
  NEGOTIATION: ['FINANCING_ANALYSIS', 'LOST'],
  FINANCING_ANALYSIS: ['CONTRACT', 'LOST'],
  CONTRACT: ['DELIVERY', 'LOST'],
  DELIVERY: ['WON', 'LOST'],
  WON: [],
  LOST: [],
};

export function validateStageTransition(from: DealStage, to: DealStage): boolean {
  return ALLOWED_DEAL_TRANSITIONS[from]?.includes(to) ?? false;
}
