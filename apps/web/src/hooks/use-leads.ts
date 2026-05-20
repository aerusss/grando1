import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Lead, LeadFilters } from '@autocrm/shared';
import {
  MOCK_CONVERSION,
  MOCK_FUNNEL,
  MOCK_LEADS,
} from '@autocrm/shared';
import { apiGet, apiPost, apiPut } from '@/lib/api';
import { IS_MOCK_MODE } from '@/lib/use-mock-mode';
import { mockDelay, mockList } from '@/lib/mock-api';
import { queryKeys } from '@/lib/query-client';

export function useLeads(filters?: LeadFilters) {
  return useQuery({
    queryKey: queryKeys.leads.all(filters as Record<string, unknown> | undefined),
    queryFn: async () => {
      if (IS_MOCK_MODE) return mockDelay(mockList(MOCK_LEADS, filters?.page, filters?.limit ?? 20));
      const params = new URLSearchParams();
      if (filters) {
        Object.entries(filters).forEach(([k, v]) => {
          if (v !== undefined && v !== '') params.set(k, String(v));
        });
      }
      return apiGet<Lead[]>(`/leads?${params.toString()}`);
    },
  });
}

export function useLead(id: string) {
  return useQuery({
    queryKey: queryKeys.leads.detail(id),
    queryFn: async () => {
      if (IS_MOCK_MODE) {
        const lead = MOCK_LEADS.find((l) => l.id === id);
        if (!lead) throw new Error('Lead não encontrado');
        return mockDelay({ data: lead });
      }
      return apiGet<Lead>(`/leads/${id}`);
    },
    enabled: Boolean(id),
  });
}

export function useLeadFunnel() {
  return useQuery({
    queryKey: queryKeys.leads.funnel(),
    queryFn: async () => {
      if (IS_MOCK_MODE) return mockDelay({ data: MOCK_FUNNEL });
      return apiGet('/leads/stats/funnel');
    },
  });
}

export function useLeadConversion() {
  return useQuery({
    queryKey: queryKeys.leads.conversion(),
    queryFn: async () => {
      if (IS_MOCK_MODE) return mockDelay({ data: MOCK_CONVERSION });
      return apiGet('/leads/stats/conversion');
    },
  });
}

export function useUpdateLeadStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      if (IS_MOCK_MODE) return mockDelay({ data: MOCK_LEADS.find((l) => l.id === id)! });
      return apiPut(`/leads/${id}/status`, { status });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['leads'] });
      void qc.invalidateQueries({ queryKey: ['pipeline'] });
    },
  });
}

export function useCreateLead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: unknown) => {
      if (IS_MOCK_MODE) return mockDelay({ data: MOCK_LEADS[0] });
      return apiPost<Lead>('/leads', body);
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['leads'] }),
  });
}
