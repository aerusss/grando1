export type UserRole =
  | 'SUPER_ADMIN'
  | 'ADMIN'
  | 'MANAGER'
  | 'SALESPERSON'
  | 'FINANCIAL'
  | 'VIEWER';

export interface User {
  id: string;
  tenantId: string;
  storeId: string | null;
  name: string;
  email: string;
  role: UserRole;
  avatar: string | null;
  phone: string | null;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuthResponse {
  user: User;
  tenant: import('./tenant.types.js').Tenant;
  accessToken: string;
  refreshToken: string;
}
