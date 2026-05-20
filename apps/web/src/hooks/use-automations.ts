import { useQuery } from '@tanstack/react-query';
import type { Automation } from '@autocrm/shared';
import { MOCK_AUTOMATIONS } from '@autocrm/shared';
import { apiGet } from '@/lib/api';
import { IS_MOCK_MODE } from '@/lib/use-mock-mode';
import { mockDelay } from '@/lib/mock-api';
import { queryKeys } from '@/lib/query-client';

export function useAutomations() {
  return useQuery({
    queryKey: queryKeys.automations.all(),
    queryFn: async () => {
      if (IS_MOCK_MODE) return mockDelay({ data: MOCK_AUTOMATIONS });
      return apiGet<Automation[]>('/automations');
    },
  });
}
