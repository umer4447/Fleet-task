'use client';

import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
} from '@mui/material';
import { FormEvent, useState } from 'react';

import { ConfirmDialog } from '@/components/ConfirmDialog';
import { PageHeader } from '@/components/PageHeader';
import { PaginationControls } from '@/components/PaginationControls';
import { AsyncBoundary, EmptyState } from '@/components/feedback/AsyncBoundary';
import { useToast } from '@/components/feedback/ToastProvider';
import { extractApiError } from '@/lib/api-client';
import { useAuth } from '@/lib/auth/AuthProvider';
import { useMechanicOptions } from '@/lib/hooks/useMechanics';
import {
  useDeleteMaintenance,
  useMaintenanceList,
  useSaveMaintenance,
} from '@/lib/hooks/useMaintenance';
import { useVehicleOptions } from '@/lib/hooks/useVehicles';
import { formatCurrency, formatDate, maintenanceTypeLabel } from '@/lib/format';
import { MaintenanceRecord, MaintenanceType } from '@/lib/types';

const TYPE_OPTIONS: MaintenanceType[] = [
  'routine',
  'oil_change',
  'tire',
  'brakes',
  'inspection',
  'repair',
];

function MaintenanceDialog({
  open,
  record,
  onClose,
}: {
  open: boolean;
  record: MaintenanceRecord | null;
  onClose: () => void;
}) {
  const save = useSaveMaintenance();
  const { notify } = useToast();
  const vehicleOptions = useVehicleOptions();
  const mechanicOptions = useMechanicOptions();

  const [vehicle, setVehicle] = useState(record ? String(record.vehicle) : '');
  const [mechanic, setMechanic] = useState(record ? String(record.mechanic) : '');
  const [date, setDate] = useState(
    record?.maintenance_date ?? new Date().toISOString().slice(0, 10),
  );
  const [type, setType] = useState<MaintenanceType>(record?.maintenance_type ?? 'routine');
  const [cost, setCost] = useState(record ? String(record.cost) : '');
  const [notes, setNotes] = useState(record?.notes ?? '');
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    try {
      await save.mutateAsync({
        id: record?.id,
        values: {
          vehicle: Number(vehicle),
          mechanic: Number(mechanic),
          maintenance_date: date,
          maintenance_type: type,
          cost: Number(cost),
          notes,
        },
      });
      notify(record ? 'Record updated.' : 'Record created.');
      onClose();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <form onSubmit={submit}>
        <DialogTitle>{record ? 'Edit maintenance record' : 'New maintenance record'}</DialogTitle>
        <DialogContent>
          <Box
            sx={{
              display: 'grid',
              gap: 2,
              gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
              mt: 1,
            }}
          >
            <TextField
              select
              label="Vehicle"
              value={vehicle}
              onChange={(e) => setVehicle(e.target.value)}
              required
              fullWidth
            >
              {vehicleOptions.data?.map((v) => (
                <MenuItem key={v.id} value={String(v.id)}>
                  {v.vin} — {v.make} {v.model}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label="Mechanic"
              value={mechanic}
              onChange={(e) => setMechanic(e.target.value)}
              required
              fullWidth
            >
              {mechanicOptions.data?.map((m) => (
                <MenuItem key={m.id} value={String(m.id)}>
                  {m.name}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              InputLabelProps={{ shrink: true }}
              required
              fullWidth
            />
            <TextField
              select
              label="Type"
              value={type}
              onChange={(e) => setType(e.target.value as MaintenanceType)}
              required
              fullWidth
            >
              {TYPE_OPTIONS.map((option) => (
                <MenuItem key={option} value={option}>
                  {maintenanceTypeLabel(option)}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Cost"
              type="number"
              value={cost}
              onChange={(e) => setCost(e.target.value)}
              inputProps={{ min: 0, step: '0.01' }}
              required
              fullWidth
            />
          </Box>
          <TextField
            label="Notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            multiline
            minRows={2}
            fullWidth
            sx={{ mt: 2 }}
          />
          {error ? <Box sx={{ color: 'error.main', mt: 2 }}>{error}</Box> : null}
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={save.isPending}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={save.isPending}>
            {save.isPending ? 'Saving…' : 'Save'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

export default function MaintenancePage() {
  const { isAuthenticated } = useAuth();
  const { notify } = useToast();
  const [page, setPage] = useState(1);
  const [vehicleFilter, setVehicleFilter] = useState('');
  const query = useMaintenanceList(page, vehicleFilter);
  const vehicleOptions = useVehicleOptions();
  const deleteRecord = useDeleteMaintenance();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<MaintenanceRecord | null>(null);
  const [deleting, setDeleting] = useState<MaintenanceRecord | null>(null);

  const vehicleLabel = (id: number) => {
    const match = vehicleOptions.data?.find((v) => v.id === id);
    return match ? `${match.vin} — ${match.make} ${match.model}` : `#${id}`;
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    try {
      await deleteRecord.mutateAsync(deleting.id);
      notify('Record deleted.');
      setDeleting(null);
    } catch (error) {
      notify(extractApiError(error), 'error');
    }
  };

  return (
    <Box>
      <PageHeader
        title="Maintenance records"
        description="Every service performed across the fleet."
        action={
          isAuthenticated ? (
            <Button
              variant="contained"
              onClick={() => {
                setEditing(null);
                setDialogOpen(true);
              }}
            >
              New record
            </Button>
          ) : undefined
        }
      />

      <TextField
        select
        label="Filter by vehicle"
        value={vehicleFilter}
        onChange={(e) => {
          setVehicleFilter(e.target.value);
          setPage(1);
        }}
        sx={{ mb: 3, minWidth: 280 }}
      >
        <MenuItem value="">All vehicles</MenuItem>
        {vehicleOptions.data?.map((v) => (
          <MenuItem key={v.id} value={String(v.id)}>
            {v.vin} — {v.make} {v.model}
          </MenuItem>
        ))}
      </TextField>

      <AsyncBoundary
        query={query}
        isEmpty={(data) => data.results.length === 0}
        empty={<EmptyState title="No maintenance records" />}
      >
        {(data) => (
          <>
            <TableContainer sx={{ overflowX: 'auto' }}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Date</TableCell>
                    <TableCell>Vehicle</TableCell>
                    <TableCell>Type</TableCell>
                    <TableCell align="right">Cost</TableCell>
                    {isAuthenticated ? <TableCell align="right">Actions</TableCell> : null}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {data.results.map((record) => (
                    <TableRow key={record.id} hover>
                      <TableCell>{formatDate(record.maintenance_date)}</TableCell>
                      <TableCell>{vehicleLabel(record.vehicle)}</TableCell>
                      <TableCell>{maintenanceTypeLabel(record.maintenance_type)}</TableCell>
                      <TableCell align="right">{formatCurrency(record.cost)}</TableCell>
                      {isAuthenticated ? (
                        <TableCell align="right">
                          <Stack direction="row" spacing={1} justifyContent="flex-end">
                            <Button
                              size="small"
                              onClick={() => {
                                setEditing(record);
                                setDialogOpen(true);
                              }}
                            >
                              Edit
                            </Button>
                            <Button size="small" color="error" onClick={() => setDeleting(record)}>
                              Delete
                            </Button>
                          </Stack>
                        </TableCell>
                      ) : null}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
            <PaginationControls count={data.count} page={page} onChange={setPage} />
          </>
        )}
      </AsyncBoundary>

      {dialogOpen ? (
        <MaintenanceDialog
          open={dialogOpen}
          record={editing}
          onClose={() => setDialogOpen(false)}
        />
      ) : null}
      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete maintenance record"
        message="Delete this maintenance record?"
        loading={deleteRecord.isPending}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </Box>
  );
}
