import type { UserRole } from '../types/user.types.js';

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

export const ACCESS_TOKEN_TTL_SECONDS = 60 * 15;
export const REFRESH_TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7;

export const ROLE_RANK: Record<UserRole, number> = {
  VIEWER: 0,
  SALESPERSON: 1,
  FINANCIAL: 2,
  MANAGER: 3,
  ADMIN: 4,
  SUPER_ADMIN: 5,
};

export const ADMIN_ROLES: UserRole[] = ['SUPER_ADMIN', 'ADMIN'];
export const MANAGEMENT_ROLES: UserRole[] = ['SUPER_ADMIN', 'ADMIN', 'MANAGER'];
export const FINANCE_ROLES: UserRole[] = ['SUPER_ADMIN', 'ADMIN', 'FINANCIAL'];
export const SALES_ROLES: UserRole[] = ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'SALESPERSON'];

export const DEFAULTS = {
  stoppedVehicleAlertDays: 30,
  followUpReminderDays: 3,
  commissionRatePercent: 1,
  maxActiveLeadsPerSalesperson: 50,
} as const;

export const VEHICLE_EXPENSE_CATEGORIES = [
  'PURCHASE',
  'TAXES',
  'MAINTENANCE',
  'PAINT',
  'DOCUMENTATION',
  'TRANSPORT',
  'CLEANING',
  'OTHER',
] as const;

export type VehicleExpenseCategory = (typeof VEHICLE_EXPENSE_CATEGORIES)[number];

export const BRAZILIAN_VEHICLE_BRANDS = [
  'Chevrolet',
  'Fiat',
  'Ford',
  'Honda',
  'Hyundai',
  'Jeep',
  'Nissan',
  'Renault',
  'Toyota',
  'Volkswagen',
  'BMW',
  'Mercedes-Benz',
  'Audi',
  'Peugeot',
  'Citroën',
] as const;
