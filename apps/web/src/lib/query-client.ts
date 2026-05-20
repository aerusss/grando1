import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30 * 1000,
      retry: (failureCount, error) => {
        const status = (error as { response?: { status?: number } })?.response?.status;
        if (status === 401 || status === 403) return false;
        return failureCount < 2;
      },
      refetchOnWindowFocus: false,
    },
  },
});

export const queryKeys = {
  dashboard: {
    overview: () => ['dashboard', 'overview'] as const,
    sales: () => ['dashboard', 'sales'] as const,
    stock: () => ['dashboard', 'stock'] as const,
    leads: () => ['dashboard', 'leads'] as const,
  },
  vehicles: {
    all: (filters?: Record<string, unknown>) => ['vehicles', filters] as const,
    detail: (id: string) => ['vehicles', id] as const,
    profit: (id: string) => ['vehicles', id, 'profit'] as const,
    stopped: () => ['vehicles', 'stopped'] as const,
  },
  leads: {
    all: (filters?: Record<string, unknown>) => ['leads', filters] as const,
    detail: (id: string) => ['leads', id] as const,
    funnel: () => ['leads', 'funnel'] as const,
    conversion: () => ['leads', 'conversion'] as const,
  },
  pipeline: {
    board: (mode: string) => ['pipeline', mode] as const,
  },
  customers: {
    all: (filters?: Record<string, unknown>) => ['customers', filters] as const,
    detail: (id: string) => ['customers', id] as const,
  },
  deals: {
    all: (filters?: Record<string, unknown>) => ['deals', filters] as const,
    detail: (id: string) => ['deals', id] as const,
  },
  finance: {
    transactions: (filters?: Record<string, unknown>) => ['finance', 'transactions', filters] as const,
    cashflow: (from: string, to: string) => ['finance', 'cashflow', from, to] as const,
    dre: (year: number) => ['finance', 'dre', year] as const,
    commissions: () => ['finance', 'commissions'] as const,
  },
  campaigns: {
    all: () => ['campaigns'] as const,
    roi: () => ['campaigns', 'roi'] as const,
  },
  automations: {
    all: () => ['automations'] as const,
  },
  ai: {
    insights: () => ['ai', 'insights'] as const,
    forecast: () => ['ai', 'forecast'] as const,
  },
};
