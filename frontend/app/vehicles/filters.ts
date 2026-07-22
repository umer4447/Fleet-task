import { VehicleSearchFilters } from '@/lib/types';

const FILTER_KEYS: (keyof VehicleSearchFilters)[] = [
  'office',
  'active',
  'make',
  'model',
  'maintenance_after',
  'maintenance_before',
  'mechanic_certification_number',
  'page',
];

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** Parse a Next.js `searchParams` object into typed, cleaned filters. */
export function parseVehicleFilters(
  searchParams: Record<string, string | string[] | undefined>,
): VehicleSearchFilters {
  const filters: VehicleSearchFilters = {};
  for (const key of FILTER_KEYS) {
    const value = first(searchParams[key]);
    if (value) filters[key] = value;
  }
  return filters;
}

/** Build a querystring from filters, dropping empty values. */
export function toQueryString(filters: VehicleSearchFilters): string {
  const params = new URLSearchParams();
  for (const key of FILTER_KEYS) {
    const value = filters[key];
    if (value) params.set(key, value);
  }
  return params.toString();
}

/** Stable identity of the non-page filter fields, used to detect real changes. */
export function filterIdentity(filters: VehicleSearchFilters): string {
  return FILTER_KEYS.filter((key) => key !== 'page')
    .map((key) => `${key}=${filters[key] ?? ''}`)
    .join('&');
}
