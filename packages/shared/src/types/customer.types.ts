import type { User } from './user.types.js';

export type CustomerType = 'INDIVIDUAL' | 'COMPANY';

export type InteractionType =
  | 'CALL'
  | 'WHATSAPP'
  | 'EMAIL'
  | 'VISIT'
  | 'NOTE'
  | 'SCHEDULE'
  | 'PROPOSAL';

export interface Customer {
  id: string;
  tenantId: string;
  name: string;
  cpfCnpj: string | null;
  email: string | null;
  phone: string;
  whatsapp: string | null;
  birthDate: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  type: CustomerType;
  tags: string[];
  notes: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerInteraction {
  id: string;
  customerId: string;
  userId: string;
  type: InteractionType;
  channel: string | null;
  subject: string | null;
  content: string;
  duration: number | null;
  scheduledAt: string | null;
  completedAt: string | null;
  createdAt: string;
  user: Pick<User, 'id' | 'name' | 'avatar'>;
}
