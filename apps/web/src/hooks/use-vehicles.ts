import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Vehicle, VehicleFilters } from '@autocrm/shared';
import { MOCK_VEHICLES } from '@autocrm/shared';
import { apiGet, apiPost, apiPut, apiDelete } from '@/lib/api';
import { IS_MOCK_MODE } from '@/lib/use-mock-mode';
import { mockDelay, mockList } from '@/lib/mock-api';
import { queryKeys } from '@/lib/query-client';

export function useVehicles(filters?: Partial<VehicleFilters>) {
  return useQuery({
    queryKey: queryKeys.vehicles.all(filters as Record<string, unknown> | undefined),
    queryFn: async () => {
      if (IS_MOCK_MODE) {
        const { data, meta } = mockList(MOCK_VEHICLES, filters?.page, filters?.limit ?? 20);
        return { data, meta };
      }
      const params = new URLSearchParams();
      if (filters) {
        Object.entries(filters).forEach(([k, v]) => {
          if (v !== undefined && v !== '') params.set(k, String(v));
        });
      }
      return apiGet<Vehicle[]>(`/vehicles?${params.toString()}`);
    },
  });
}

export function useVehicle(id: string) {
  return useQuery({
    queryKey: queryKeys.vehicles.detail(id),
    queryFn: async () => {
      if (IS_MOCK_MODE) {
        const v = MOCK_VEHICLES.find((x) => x.id === id);
        if (!v) throw new Error('Veículo não encontrado');
        return mockDelay({ data: v });
      }
      return apiGet<Vehicle>(`/vehicles/${id}`);
    },
    enabled: Boolean(id),
  });
}

export function useStoppedVehicles() {
  return useQuery({
    queryKey: queryKeys.vehicles.stopped(),
    queryFn: async () => {
      if (IS_MOCK_MODE) {
        return mockDelay({
          data: MOCK_VEHICLES.filter((v) => v.daysInStock >= 30 && v.status === 'AVAILABLE'),
        });
      }
      return apiGet<Vehicle[]>('/vehicles/stopped');
    },
  });
}

export function useCreateVehicle() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: unknown) => {
      if (IS_MOCK_MODE) return mockDelay({ data: MOCK_VEHICLES[0] });
      return apiPost<Vehicle>('/vehicles', body);
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['vehicles'] }),
  });
}

export function useUpdateVehicle(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: unknown) => {
      if (IS_MOCK_MODE) return mockDelay({ data: MOCK_VEHICLES.find((v) => v.id === id)! });
      return apiPut<Vehicle>(`/vehicles/${id}`, body);
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['vehicles'] }),
  });
}

export function useDeleteVehicle() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      if (IS_MOCK_MODE) return mockDelay({ data: { deleted: true } });
      return apiDelete(`/vehicles/${id}`);
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['vehicles'] }),
  });
}
