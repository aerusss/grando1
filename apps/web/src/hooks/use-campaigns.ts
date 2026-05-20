import { useQuery } from '@tanstack/react-query';
import type { Campaign } from '@autocrm/shared';
import { MOCK_CAMPAIGNS } from '@autocrm/shared';
import { apiGet } from '@/lib/api';
import { IS_MOCK_MODE } from '@/lib/use-mock-mode';
import { mockDelay } from '@/lib/mock-api';
import { queryKeys } from '@/lib/query-client';

export function useCampaigns() {
  return useQuery({
    queryKey: queryKeys.campaigns.all(),
    queryFn: async () => {
      if (IS_MOCK_MODE) return mockDelay({ data: MOCK_CAMPAIGNS });
      return apiGet<Campaign[]>('/campaigns');
    },
  });
}
