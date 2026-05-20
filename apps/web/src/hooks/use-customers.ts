import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Customer } from '@autocrm/shared';
import { MOCK_CUSTOMERS } from '@autocrm/shared';
import { apiGet, apiPost } from '@/lib/api';
import { IS_MOCK_MODE } from '@/lib/use-mock-mode';
import { mockDelay, mockList } from '@/lib/mock-api';
import { queryKeys } from '@/lib/query-client';

export function useCustomers(filters?: Record<string, unknown>) {
  return useQuery({
    queryKey: queryKeys.customers.all(filters),
    queryFn: async () => {
      if (IS_MOCK_MODE) return mockDelay(mockList(MOCK_CUSTOMERS));
      return apiGet<Customer[]>('/customers');
    },
  });
}

export function useCustomer(id: string) {
  return useQuery({
    queryKey: queryKeys.customers.detail(id),
    queryFn: async () => {
      if (IS_MOCK_MODE) {
        const c = MOCK_CUSTOMERS.find((x) => x.id === id);
        if (!c) throw new Error('Cliente não encontrado');
        return mockDelay({ data: c });
      }
      return apiGet<Customer>(`/customers/${id}`);
    },
    enabled: Boolean(id),
  });
}

export function useCreateCustomer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: unknown) => {
      if (IS_MOCK_MODE) {
        return mockDelay({
          data: {
            ...MOCK_CUSTOMERS[0],
            id: `c-${Date.now()}`,
            ...(body as object),
          },
        });
      }
      return apiPost<Customer>('/customers', body);
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['customers'] }),
  });
}
