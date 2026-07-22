'use client';

import { Box, Button, Card, CardContent, MenuItem, Stack, TextField } from '@mui/material';
import { useEffect, useState } from 'react';

import { useOfficeOptions } from '@/lib/hooks/useOffices';
import { VehicleSearchFilters } from '@/lib/types';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import { filterIdentity } from './filters';

interface Props {
  filters: VehicleSearchFilters;
  onChange: (next: VehicleSearchFilters) => void;
  onClear: () => void;
}

// The draft holds every filter except `page` (changing a filter resets to page 1).
function toDraft(filters: VehicleSearchFilters): VehicleSearchFilters {
  const draft = { ...filters };
  delete draft.page;
  return draft;
}

export function VehicleFilters({ filters, onChange, onClear }: Props) {
  const officeOptions = useOfficeOptions();
  const [draft, setDraft] = useState<VehicleSearchFilters>(() => toDraft(filters));

  // Re-sync when the URL-derived filters change from outside (back/forward, shared link).
  const identity = filterIdentity(filters);
  useEffect(() => {
    setDraft(toDraft(filters));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [identity]);

  // Debounce so typing doesn't push a URL change on every keystroke.
  const debounced = useDebouncedValue(draft, 350);
  useEffect(() => {
    if (filterIdentity(debounced) !== filterIdentity(filters)) {
      onChange(debounced);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterIdentity(debounced)]);

  const update = (patch: Partial<VehicleSearchFilters>) =>
    setDraft((prev) => {
      const next = { ...prev, ...patch };
      // Remove empty values so they don't linger in the URL.
      for (const key of Object.keys(next) as (keyof VehicleSearchFilters)[]) {
        if (!next[key]) delete next[key];
      }
      return next;
    });

  const hasFilters = filterIdentity(filters) !== filterIdentity({});

  return (
    <Card variant="outlined" sx={{ mb: 3 }}>
      <CardContent>
        <Box
          sx={{
            display: 'grid',
            gap: 2,
            gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: 'repeat(3, 1fr)' },
          }}
        >
          <TextField
            select
            label="Office"
            value={draft.office ?? ''}
            onChange={(e) => update({ office: e.target.value || undefined })}
            fullWidth
          >
            <MenuItem value="">All offices</MenuItem>
            {officeOptions.data?.map((office) => (
              <MenuItem key={office.id} value={String(office.id)}>
                {office.name}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            label="Status"
            value={draft.active ?? ''}
            onChange={(e) => update({ active: e.target.value || undefined })}
            fullWidth
          >
            <MenuItem value="">Any status</MenuItem>
            <MenuItem value="true">Active</MenuItem>
            <MenuItem value="false">Inactive</MenuItem>
          </TextField>
          <TextField
            label="Make"
            value={draft.make ?? ''}
            onChange={(e) => update({ make: e.target.value || undefined })}
            fullWidth
          />
          <TextField
            label="Model"
            value={draft.model ?? ''}
            onChange={(e) => update({ model: e.target.value || undefined })}
            fullWidth
          />
          <TextField
            label="Maintenance after"
            type="date"
            value={draft.maintenance_after ?? ''}
            onChange={(e) => update({ maintenance_after: e.target.value || undefined })}
            InputLabelProps={{ shrink: true }}
            fullWidth
          />
          <TextField
            label="Maintenance before"
            type="date"
            value={draft.maintenance_before ?? ''}
            onChange={(e) => update({ maintenance_before: e.target.value || undefined })}
            InputLabelProps={{ shrink: true }}
            fullWidth
          />
          <TextField
            label="Mechanic certification #"
            value={draft.mechanic_certification_number ?? ''}
            onChange={(e) => update({ mechanic_certification_number: e.target.value || undefined })}
            fullWidth
          />
        </Box>
        <Stack direction="row" justifyContent="flex-end" sx={{ mt: 2 }}>
          <Button onClick={onClear} disabled={!hasFilters}>
            Clear filters
          </Button>
        </Stack>
      </CardContent>
    </Card>
  );
}
