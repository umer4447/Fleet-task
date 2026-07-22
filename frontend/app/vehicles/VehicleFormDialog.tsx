'use client';

import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  MenuItem,
  Switch,
  TextField,
} from '@mui/material';
import axios from 'axios';
import { FormEvent, useState } from 'react';

import { useToast } from '@/components/feedback/ToastProvider';
import { useOfficeOptions } from '@/lib/hooks/useOffices';
import { checkVehicleDuplicate, useSaveVehicle } from '@/lib/hooks/useVehicles';
import { Vehicle, VehicleInput } from '@/lib/types';

interface Props {
  open: boolean;
  vehicle?: Vehicle | null;
  onClose: () => void;
}

function initialValues(vehicle?: Vehicle | null): VehicleInput {
  return {
    vin: vehicle?.vin ?? '',
    license_plate: vehicle?.license_plate ?? '',
    make: vehicle?.make ?? '',
    model: vehicle?.model ?? '',
    year: vehicle?.year ?? new Date().getFullYear(),
    office: vehicle?.office ?? 0,
    active: vehicle?.active ?? true,
  };
}

export function VehicleFormDialog({ open, vehicle, onClose }: Props) {
  const isEdit = Boolean(vehicle);
  const officeOptions = useOfficeOptions();
  const saveVehicle = useSaveVehicle();
  const { notify } = useToast();

  const [values, setValues] = useState<VehicleInput>(() => initialValues(vehicle));
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const set = <K extends keyof VehicleInput>(key: K, value: VehicleInput[K]) =>
    setValues((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFieldErrors({});
    setFormError(null);

    // Warn about conflicts before attempting the write (spec #9).
    try {
      const { conflicts } = await checkVehicleDuplicate({
        vin: values.vin,
        license_plate: values.active ? values.license_plate : undefined,
        exclude_id: vehicle?.id,
      });
      if (conflicts.length) {
        const messages: Record<string, string> = {};
        if (conflicts.includes('vin')) messages.vin = 'This VIN already exists.';
        if (conflicts.includes('license_plate'))
          messages.license_plate = 'An active vehicle already uses this plate.';
        setFieldErrors(messages);
        return;
      }
    } catch {
      // Non-fatal: fall through to let the server be the source of truth.
    }

    try {
      await saveVehicle.mutateAsync({ id: vehicle?.id, values });
      notify(isEdit ? 'Vehicle updated.' : 'Vehicle created.');
      onClose();
    } catch (error) {
      if (
        axios.isAxiosError(error) &&
        error.response?.data &&
        typeof error.response.data === 'object'
      ) {
        const data = error.response.data as Record<string, unknown>;
        const mapped: Record<string, string> = {};
        for (const [field, value] of Object.entries(data)) {
          mapped[field] = Array.isArray(value) ? value.join(', ') : String(value);
        }
        setFieldErrors(mapped);
        if (mapped.detail || mapped.non_field_errors) {
          setFormError(mapped.detail || mapped.non_field_errors);
        }
      } else {
        setFormError('Could not save the vehicle.');
      }
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <form onSubmit={handleSubmit}>
        <DialogTitle>{isEdit ? 'Edit vehicle' : 'New vehicle'}</DialogTitle>
        <DialogContent>
          {formError ? (
            <Alert severity="error" sx={{ mb: 2 }}>
              {formError}
            </Alert>
          ) : null}
          <Box
            sx={{
              display: 'grid',
              gap: 2,
              gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
              mt: 1,
            }}
          >
            <TextField
              label="VIN"
              value={values.vin}
              onChange={(e) => set('vin', e.target.value)}
              error={Boolean(fieldErrors.vin)}
              helperText={fieldErrors.vin}
              required
              fullWidth
            />
            <TextField
              label="License plate"
              value={values.license_plate}
              onChange={(e) => set('license_plate', e.target.value)}
              error={Boolean(fieldErrors.license_plate)}
              helperText={fieldErrors.license_plate}
              required
              fullWidth
            />
            <TextField
              label="Make"
              value={values.make}
              onChange={(e) => set('make', e.target.value)}
              error={Boolean(fieldErrors.make)}
              helperText={fieldErrors.make}
              required
              fullWidth
            />
            <TextField
              label="Model"
              value={values.model}
              onChange={(e) => set('model', e.target.value)}
              error={Boolean(fieldErrors.model)}
              helperText={fieldErrors.model}
              required
              fullWidth
            />
            <TextField
              label="Year"
              type="number"
              value={values.year}
              onChange={(e) => set('year', Number(e.target.value))}
              error={Boolean(fieldErrors.year)}
              helperText={fieldErrors.year}
              required
              fullWidth
            />
            <TextField
              select
              label="Office"
              value={values.office ? String(values.office) : ''}
              onChange={(e) => set('office', Number(e.target.value))}
              error={Boolean(fieldErrors.office)}
              helperText={fieldErrors.office}
              required
              fullWidth
            >
              {officeOptions.data?.map((office) => (
                <MenuItem key={office.id} value={String(office.id)}>
                  {office.name}
                </MenuItem>
              ))}
            </TextField>
          </Box>
          <FormControlLabel
            sx={{ mt: 1 }}
            control={
              <Switch checked={values.active} onChange={(e) => set('active', e.target.checked)} />
            }
            label="Active"
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={saveVehicle.isPending}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={saveVehicle.isPending}>
            {saveVehicle.isPending ? 'Saving…' : 'Save'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
