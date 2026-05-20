import type { User } from './user.types.js';

export type TransactionType = 'INCOME' | 'EXPENSE';
export type PaymentStatus = 'PENDING' | 'PAID' | 'OVERDUE' | 'CANCELLED' | 'PARTIAL';

export interface FinancialTransaction {
  id: string;
  tenantId: string;
  type: TransactionType;
  category: string;
  description: string;
  amount: number;
  dueDate: string;
  paidAt: string | null;
  status: PaymentStatus;
  vehicleId: string | null;
  customerId: string | null;
  dealId: string | null;
  installmentNumber: number | null;
  totalInstallments: number | null;
  createdAt: string;
}

export interface CashflowItem {
  date: string;
  income: number;
  expense: number;
  balance: number;
  accumulated: number;
}

export interface DREMonth {
  month: number;
  year: number;
  grossRevenue: number;
  vehicleCosts: number;
  operationalExpenses: number;
  commissions: number;
  grossProfit: number;
  netProfit: number;
  margin: number;
}

export interface Commission {
  id: string;
  userId: string;
  dealId: string;
  amount: number;
  rate: number;
  status: PaymentStatus;
  paidAt: string | null;
  user: Pick<User, 'id' | 'name'>;
}
