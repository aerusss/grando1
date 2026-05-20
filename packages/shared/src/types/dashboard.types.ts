import type { LeadStatus } from './lead.types.js';

export interface DashboardOverview {
  stock: {
    total: number;
    available: number;
    reserved: number;
    sold: number;
    preparation: number;
    totalValue: number;
  };
  leads: {
    today: number;
    week: number;
    month: number;
    byStatus: Record<LeadStatus, number>;
  };
  deals: {
    month: number;
    revenue: number;
    averageTicket: number;
    conversionRate: number;
  };
  finance: {
    monthRevenue: number;
    monthExpense: number;
    cashBalance: number;
    pendingReceivable: number;
  };
  alerts: {
    stoppedVehicles: number;
    overduePayments: number;
    followUpsDue: number;
  };
}

export interface SalesForecast {
  predictedSales: number;
  confidencePercent: number;
  trend: 'GROWING' | 'STABLE' | 'DECLINING';
  keyDrivers: string[];
  risks: string[];
  recommendations: string[];
}

export interface BusinessInsight {
  type: 'OPPORTUNITY' | 'WARNING' | 'ACHIEVEMENT';
  title: string;
  description: string;
  action: string;
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
}
