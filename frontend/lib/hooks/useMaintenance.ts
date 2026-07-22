'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/hooks/queryKeys';
import { MaintenanceRecord, MaintenanceRecordInput, PaginatedResponse } from '@/lib/types';

export function useMaintenanceList(page: number, vehicle?: string) {
  return useQuery({
    queryKey: queryKeys.maintenance.list(page, vehicle),
    queryFn: async () => {
      const { data } = await apiClient.get<PaginatedResponse<MaintenanceRecord>>(
        '/maintenance-records/',
        { params: { page, vehicle: vehicle || undefined } },
      );
      return data;
    },
    placeholderData: keepPreviousData,
  });
}

function invalidateDependents(queryClient: ReturnType<typeof useQueryClient>) {
  // A maintenance record affects vehicle detail/history, office summary, and
  // mechanic workload.
  queryClient.invalidateQueries({ queryKey: queryKeys.maintenance.all });
  queryClient.invalidateQueries({ queryKey: queryKeys.vehicles.all });
  queryClient.invalidateQueries({ queryKey: queryKeys.offices.summary() });
  queryClient.invalidateQueries({ queryKey: queryKeys.mechanics.workload() });
}

export function useSaveMaintenance() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, values }: { id?: number; values: MaintenanceRecordInput }) => {
      if (id) {
        const { data } = await apiClient.put<MaintenanceRecord>(
          `/maintenance-records/${id}/`,
          values,
        );
        return data;
      }
      const { data } = await apiClient.post<MaintenanceRecord>('/maintenance-records/', values);
      return data;
    },
    onSuccess: () => invalidateDependents(queryClient),
  });
}

export function useDeleteMaintenance() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      await apiClient.delete(`/maintenance-records/${id}/`);
    },
    onSuccess: () => invalidateDependents(queryClient),
  });
}
