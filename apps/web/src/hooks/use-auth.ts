import { useMutation } from '@tanstack/react-query';
import { MOCK_TENANT, MOCK_USER, type UserRole } from '@autocrm/shared';
import type { LoginInput, RegisterInput } from '@autocrm/shared/schemas';
import { apiPost } from '@/lib/api';
import { IS_MOCK_MODE } from '@/lib/use-mock-mode';
import { mockDelay } from '@/lib/mock-api';
import { useAuthStore } from '@/stores/auth.store';

export function useLogin() {
  const setSession = useAuthStore((s) => s.setSession);

  return useMutation({
    mutationFn: async (input: LoginInput) => {
      if (IS_MOCK_MODE) {
        return mockDelay({
          accessToken: 'mock-access-token',
          refreshToken: 'mock-refresh-token',
          user: {
            id: MOCK_USER.id,
            tenantId: MOCK_USER.tenantId,
            storeId: MOCK_USER.storeId,
            name: MOCK_USER.name,
            email: input.email || MOCK_USER.email,
            role: MOCK_USER.role,
            avatar: MOCK_USER.avatar,
          },
          tenant: {
            id: MOCK_TENANT.id,
            slug: MOCK_TENANT.slug,
            name: MOCK_TENANT.name,
            plan: MOCK_TENANT.plan,
          },
        });
      }
      const resp = await apiPost<{
        accessToken: string;
        refreshToken: string;
        user: Parameters<typeof setSession>[0]['user'];
        tenant: Parameters<typeof setSession>[0]['tenant'];
      }>('/auth/login', input);
      return resp.data;
    },
    onSuccess: (data) => {
      setSession(data);
    },
  });
}

export function useRegister() {
  const setSession = useAuthStore((s) => s.setSession);

  return useMutation({
    mutationFn: async (input: RegisterInput) => {
      if (IS_MOCK_MODE) {
        return mockDelay({
          accessToken: 'mock-access-token',
          refreshToken: 'mock-refresh-token',
          user: {
            id: MOCK_USER.id,
            tenantId: MOCK_USER.tenantId,
            storeId: null,
            name: input.name,
            email: input.email,
            role: 'ADMIN' as UserRole,
            avatar: null,
          },
          tenant: {
            id: MOCK_TENANT.id,
            slug: input.slug,
            name: input.tenantName,
            plan: 'STARTER',
          },
        });
      }
      const resp = await apiPost<{
        accessToken: string;
        refreshToken: string;
        user: Parameters<typeof setSession>[0]['user'];
        tenant: Parameters<typeof setSession>[0]['tenant'];
      }>('/auth/register', input);
      return resp.data;
    },
    onSuccess: (data) => {
      setSession(data);
    },
  });
}

export function useLogout() {
  const clear = useAuthStore((s) => s.clear);
  return () => clear();
}
