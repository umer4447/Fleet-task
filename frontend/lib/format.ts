export function formatCurrency(value: number | null | undefined): string {
  if (value === null || value === undefined) return '—';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(value);
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  // Date-only strings ('YYYY-MM-DD') are parsed as local time to avoid an
  // off-by-one day in negative timezones.
  const iso = value.length === 10 ? `${value}T00:00:00` : value;
  return new Date(iso).toLocaleDateString();
}

const MAINTENANCE_TYPE_LABELS: Record<string, string> = {
  routine: 'Routine',
  oil_change: 'Oil Change',
  tire: 'Tire',
  brakes: 'Brakes',
  inspection: 'Inspection',
  repair: 'Repair',
};

export function maintenanceTypeLabel(value: string): string {
  return MAINTENANCE_TYPE_LABELS[value] ?? value;
}
