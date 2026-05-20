import { useQuery } from '@tanstack/react-query';
import type { CashflowItem, Commission, DREMonth, FinancialTransaction } from '@autocrm/shared';
import { MOCK_CASHFLOW, MOCK_COMMISSIONS, MOCK_TRANSACTIONS } from '@autocrm/shared';
import { apiGet } from '@/lib/api';
import { IS_MOCK_MODE } from '@/lib/use-mock-mode';
import { mockDelay, mockList } from '@/lib/mock-api';
import { queryKeys } from '@/lib/query-client';

export function useFinanceTransactions() {
  return useQuery({
    queryKey: queryKeys.finance.transactions(),
    queryFn: async () => {
      if (IS_MOCK_MODE) return mockDelay(mockList(MOCK_TRANSACTIONS, 1, 50));
      return apiGet<FinancialTransaction[]>('/finance/transactions?pageSize=50');
    },
  });
}

export function useCashflow(from: string, to: string) {
  return useQuery({
    queryKey: queryKeys.finance.cashflow(from, to),
    queryFn: async () => {
      if (IS_MOCK_MODE) return mockDelay({ data: MOCK_CASHFLOW });
      return apiGet<CashflowItem[]>(`/finance/cashflow?from=${from}&to=${to}`);
    },
    enabled: Boolean(from && to),
  });
}

export function useDre(year: number) {
  return useQuery({
    queryKey: queryKeys.finance.dre(year),
    queryFn: async () => {
      if (IS_MOCK_MODE) {
        const months: DREMonth[] = Array.from({ length: 12 }, (_, i) => ({
          month: i + 1,
          year,
          grossRevenue: 250000 + i * 8000,
          vehicleCosts: 120000,
          operationalExpenses: 35000,
          commissions: 8000,
          grossProfit: 130000,
          netProfit: 87000 + i * 2000,
          margin: 34.8,
        }));
        return mockDelay({ data: months });
      }
      return apiGet<DREMonth[]>(`/finance/dre?year=${year}`);
    },
  });
}

export function useCommissions() {
  return useQuery({
    queryKey: queryKeys.finance.commissions(),
    queryFn: async () => {
      if (IS_MOCK_MODE) return mockDelay({ data: MOCK_COMMISSIONS });
      return apiGet<Commission[]>('/finance/commissions');
    },
  });
}
