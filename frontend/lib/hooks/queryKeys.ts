import { VehicleSearchFilters } from '@/lib/types';

// Hierarchical query keys. Mutations invalidate at the resource root (e.g.
// ['vehicles']) so every dependent list/detail refetches.
export const queryKeys = {
  offices: {
    all: ['offices'] as const,
    options: () => ['offices', 'options'] as const,
    list: (page: number) => ['offices', 'list', page] as const,
    summary: () => ['offices', 'summary'] as const,
  },
  mechanics: {
    all: ['mechanics'] as const,
    options: () => ['mechanics', 'options'] as const,
    list: (page: number) => ['mechanics', 'list', page] as const,
    workload: () => ['mechanics', 'workload'] as const,
  },
  vehicles: {
    all: ['vehicles'] as const,
    options: () => ['vehicles', 'options'] as const,
    list: (filters: VehicleSearchFilters) => ['vehicles', 'list', filters] as const,
    detail: (id: number | string) => ['vehicles', 'detail', String(id)] as const,
    needingMaintenance: () => ['vehicles', 'needing-maintenance'] as const,
  },
  maintenance: {
    all: ['maintenance'] as const,
    list: (page: number, vehicle?: string) =>
      ['maintenance', 'list', page, vehicle ?? null] as const,
  },
};
