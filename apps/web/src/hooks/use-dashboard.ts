import { useQuery } from '@tanstack/react-query';
import type { BusinessInsight, DashboardOverview } from '@autocrm/shared';
import {
  MOCK_DASHBOARD,
  MOCK_INSIGHTS,
  MOCK_SALES_MONTHLY,
} from '@autocrm/shared';
import { apiGet } from '@/lib/api';
import { IS_MOCK_MODE } from '@/lib/use-mock-mode';
import { mockDelay } from '@/lib/mock-api';
import { queryKeys } from '@/lib/query-client';

export function useDashboardOverview() {
  return useQuery({
    queryKey: queryKeys.dashboard.overview(),
    queryFn: async () => {
      if (IS_MOCK_MODE) return mockDelay({ data: MOCK_DASHBOARD });
      return apiGet<DashboardOverview>('/dashboard/overview');
    },
    refetchInterval: IS_MOCK_MODE ? false : 60_000,
  });
}

export function useDashboardSales() {
  return useQuery({
    queryKey: queryKeys.dashboard.sales(),
    queryFn: async () => {
      if (IS_MOCK_MODE) return mockDelay({ data: { monthly: MOCK_SALES_MONTHLY } });
      return apiGet('/dashboard/sales');
    },
  });
}

export function useAiInsights() {
  return useQuery({
    queryKey: queryKeys.ai.insights(),
    queryFn: async () => {
      if (IS_MOCK_MODE) return mockDelay({ data: { insights: MOCK_INSIGHTS } });
      return apiGet<{ insights: BusinessInsight[] }>('/ai/insights');
    },
  });
}
