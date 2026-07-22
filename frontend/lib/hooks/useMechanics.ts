'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/hooks/queryKeys';
import { Mechanic, MechanicInput, MechanicWorkload, PaginatedResponse } from '@/lib/types';

export function useMechanicOptions() {
  return useQuery({
    queryKey: queryKeys.mechanics.options(),
    queryFn: async () => {
      const { data } = await apiClient.get<PaginatedResponse<Mechanic>>('/mechanics/', {
        params: { page_size: 200 },
      });
      return data.results;
    },
    staleTime: 5 * 60_000,
  });
}

export function useMechanicsList(page: number) {
  return useQuery({
    queryKey: queryKeys.mechanics.list(page),
    queryFn: async () => {
      const { data } = await apiClient.get<PaginatedResponse<Mechanic>>('/mechanics/', {
        params: { page },
      });
      return data;
    },
  });
}

export function useMechanicWorkload() {
  return useQuery({
    queryKey: queryKeys.mechanics.workload(),
    queryFn: async () => {
      const { data } = await apiClient.get<MechanicWorkload[]>('/mechanics/workload/');
      return data;
    },
  });
}

export function useSaveMechanic() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, values }: { id?: number; values: MechanicInput }) => {
      if (id) {
        const { data } = await apiClient.put<Mechanic>(`/mechanics/${id}/`, values);
        return data;
      }
      const { data } = await apiClient.post<Mechanic>('/mechanics/', values);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.mechanics.all });
    },
  });
}

export function useDeleteMechanic() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      await apiClient.delete(`/mechanics/${id}/`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.mechanics.all });
    },
  });
}
