'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/hooks/queryKeys';
import {
  DuplicateCheckResponse,
  PaginatedResponse,
  Vehicle,
  VehicleDetail,
  VehicleInput,
  VehicleNeedingMaintenance,
  VehicleSearchFilters,
} from '@/lib/types';

// Drop empty/undefined values so blank filters never hit the querystring.
function cleanParams(filters: VehicleSearchFilters): Record<string, string> {
  return Object.fromEntries(
    Object.entries(filters).filter(([, value]) => value !== undefined && value !== ''),
  ) as Record<string, string>;
}

export function useVehicleOptions() {
  return useQuery({
    queryKey: queryKeys.vehicles.options(),
    queryFn: async () => {
      const { data } = await apiClient.get<PaginatedResponse<Vehicle>>('/vehicles/', {
        params: { page_size: 200 },
      });
      return data.results;
    },
    staleTime: 60_000,
  });
}

export function useVehiclesList(filters: VehicleSearchFilters) {
  return useQuery({
    queryKey: queryKeys.vehicles.list(filters),
    queryFn: async () => {
      const { data } = await apiClient.get<PaginatedResponse<Vehicle>>('/vehicles/', {
        params: cleanParams(filters),
      });
      return data;
    },
    placeholderData: keepPreviousData,
  });
}

export function useVehicleDetail(id: number | string) {
  return useQuery({
    queryKey: queryKeys.vehicles.detail(id),
    queryFn: async () => {
      const { data } = await apiClient.get<VehicleDetail>(`/vehicles/${id}/`);
      return data;
    },
  });
}

export function useVehiclesNeedingMaintenance() {
  return useQuery({
    queryKey: queryKeys.vehicles.needingMaintenance(),
    queryFn: async () => {
      const { data } = await apiClient.get<VehicleNeedingMaintenance[]>(
        '/vehicles/needing-maintenance/',
      );
      return data;
    },
  });
}

/** Imperative duplicate check used by the create-vehicle dialog before submit. */
export async function checkVehicleDuplicate(params: {
  vin?: string;
  license_plate?: string;
  exclude_id?: number;
}): Promise<DuplicateCheckResponse> {
  const { data } = await apiClient.get<DuplicateCheckResponse>('/vehicles/check-duplicate/', {
    params,
  });
  return data;
}

export function useSaveVehicle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, values }: { id?: number; values: VehicleInput }) => {
      if (id) {
        const { data } = await apiClient.put<Vehicle>(`/vehicles/${id}/`, values);
        return data;
      }
      const { data } = await apiClient.post<Vehicle>('/vehicles/', values);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.vehicles.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.offices.summary() });
    },
  });
}

export function useDeleteVehicle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      await apiClient.delete(`/vehicles/${id}/`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.vehicles.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.offices.summary() });
    },
  });
}

export function useAssignVehicle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, office }: { id: number; office: number }) => {
      const { data } = await apiClient.post<Vehicle>(`/vehicles/${id}/assign/`, {
        office,
      });
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.vehicles.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.offices.summary() });
    },
  });
}
