import type { Customer } from './customer.types.js';
import type { User } from './user.types.js';
import type { Vehicle } from './vehicle.types.js';

export type DealStage =
  | 'INITIAL_CONTACT'
  | 'TEST_DRIVE'
  | 'NEGOTIATION'
  | 'FINANCING_ANALYSIS'
  | 'CONTRACT'
  | 'DELIVERY'
  | 'WON'
  | 'LOST';

export interface Deal {
  id: string;
  tenantId: string;
  leadId: string;
  customerId: string;
  vehicleId: string;
  assigneeId: string;
  stage: DealStage;
  salePrice: number;
  discount: number | null;
  tradeInVehicle: string | null;
  tradeInValue: number | null;
  paymentMethod: string | null;
  financingBank: string | null;
  financingRate: number | null;
  installments: number | null;
  downPayment: number | null;
  notes: string | null;
  lostReason: string | null;
  closedAt: string | null;
  contractUrl: string | null;
  customer: Customer;
  vehicle: Vehicle;
  assignee: User;
  createdAt: string;
  updatedAt: string;
}
