export type Plan = 'STARTER' | 'PRO' | 'ENTERPRISE';

export interface TenantSettings {
  commissionRate: number;
  vehicleAlertDays: number;
  workingHoursStart: string;
  workingHoursEnd: string;
  whatsappEnabled: boolean;
  emailEnabled: boolean;
  currency: string;
  timezone: string;
}

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  plan: Plan;
  logoUrl: string | null;
  primaryColor: string | null;
  customDomain: string | null;
  isActive: boolean;
  settings: TenantSettings;
  createdAt: string;
  updatedAt: string;
}
