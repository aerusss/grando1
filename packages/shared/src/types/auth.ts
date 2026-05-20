import type { UserRole } from './user.types.js';

export interface JwtPayload {
  sub: string;
  tenantId: string;
  role: UserRole;
  email: string;
  storeId?: string | null;
  iat?: number;
  exp?: number;
}

export interface AuthUser {
  id: string;
  tenantId: string;
  storeId: string | null;
  name: string;
  email: string;
  role: UserRole;
  avatar: string | null;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn?: number;
}

export interface LoginResponse extends AuthTokens {
  user: AuthUser;
  tenant: {
    id: string;
    slug: string;
    name: string;
    plan: string;
  };
}
