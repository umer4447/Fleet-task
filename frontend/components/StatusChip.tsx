'use client';

import { Chip } from '@mui/material';

/** Active/inactive status chip shared by the vehicle and mechanic tables. */
export function StatusChip({ active }: { active: boolean }) {
  return (
    <Chip
      size="small"
      label={active ? 'Active' : 'Inactive'}
      color={active ? 'success' : 'default'}
      variant={active ? 'filled' : 'outlined'}
    />
  );
}
