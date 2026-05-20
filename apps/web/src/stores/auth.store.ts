import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface AuthUser {
  id: string;
  tenantId: string;
  storeId: string | null;
  name: string;
  email: string;
  role:
    | 'SUPER_ADMIN'
    | 'ADMIN'
    | 'MANAGER'
    | 'SALESPERSON'
    | 'FINANCIAL'
    | 'VIEWER';
  avatar: string | null;
}

export interface AuthTenant {
  id: string;
  slug: string;
  name: string;
  plan: string;
}

export interface AuthState {
  accessToken: string | null;
  refreshToken: string | null;
  user: AuthUser | null;
  tenant: AuthTenant | null;
  isAuthenticated: () => boolean;
  setSession: (s: {
    accessToken: string;
    refreshToken: string;
    user: AuthUser;
    tenant: AuthTenant;
  }) => void;
  clear: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      accessToken: null,
      refreshToken: null,
      user: null,
      tenant: null,
      isAuthenticated: () => Boolean(get().accessToken && get().user),
      setSession: ({ accessToken, refreshToken, user, tenant }) =>
        set({ accessToken, refreshToken, user, tenant }),
      clear: () => set({ accessToken: null, refreshToken: null, user: null, tenant: null }),
    }),
    { name: 'autocrm.auth' },
  ),
);
