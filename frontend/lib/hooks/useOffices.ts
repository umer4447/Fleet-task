'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/hooks/queryKeys';
import { Office, OfficeInput, OfficeSummary, PaginatedResponse } from '@/lib/types';

export function useOfficeOptions() {
  return useQuery({
    queryKey: queryKeys.offices.options(),
    queryFn: async () => {
      const { data } = await apiClient.get<PaginatedResponse<Office>>('/offices/', {
        params: { page_size: 200 },
      });
      return data.results;
    },
    staleTime: 5 * 60_000,
  });
}

export function useOfficesList(page: number) {
  return useQuery({
    queryKey: queryKeys.offices.list(page),
    queryFn: async () => {
      const { data } = await apiClient.get<PaginatedResponse<Office>>('/offices/', {
        params: { page },
      });
      return data;
    },
  });
}

export function useOfficeSummary() {
  return useQuery({
    queryKey: queryKeys.offices.summary(),
    queryFn: async () => {
      const { data } = await apiClient.get<OfficeSummary[]>('/offices/summary/');
      return data;
    },
  });
}

export function useSaveOffice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, values }: { id?: number; values: OfficeInput }) => {
      if (id) {
        const { data } = await apiClient.put<Office>(`/offices/${id}/`, values);
        return data;
      }
      const { data } = await apiClient.post<Office>('/offices/', values);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.offices.all });
    },
  });
}

export function useDeleteOffice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      await apiClient.delete(`/offices/${id}/`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.offices.all });
    },
  });
}
