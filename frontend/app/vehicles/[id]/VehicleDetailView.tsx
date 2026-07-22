'use client';

import {
  Box,
  Button,
  Card,
  CardContent,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { ConfirmDialog } from '@/components/ConfirmDialog';
import { PageHeader } from '@/components/PageHeader';
import { PaginationControls } from '@/components/PaginationControls';
import { StatusChip } from '@/components/StatusChip';
import { AsyncBoundary } from '@/components/feedback/AsyncBoundary';
import { useToast } from '@/components/feedback/ToastProvider';
import { extractApiError } from '@/lib/api-client';
import { useAuth } from '@/lib/auth/AuthProvider';
import { useOfficeOptions } from '@/lib/hooks/useOffices';
import { useAssignVehicle, useDeleteVehicle, useVehicleDetail } from '@/lib/hooks/useVehicles';
import { formatCurrency, formatDate, maintenanceTypeLabel } from '@/lib/format';
import { VehicleDetail } from '@/lib/types';

const PAGE_SIZE = 10;

function Field({ label, value }: { label: string; value: string | number }) {
  return (
    <Box>
      <Typography variant="caption" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="body1">{value}</Typography>
    </Box>
  );
}

function AssignDialog({
  vehicle,
  open,
  onClose,
}: {
  vehicle: VehicleDetail;
  open: boolean;
  onClose: () => void;
}) {
  const officeOptions = useOfficeOptions();
  const assign = useAssignVehicle();
  const { notify } = useToast();
  const [office, setOffice] = useState(String(vehicle.office.id));

  const handleAssign = async () => {
    try {
      await assign.mutateAsync({ id: vehicle.id, office: Number(office) });
      notify('Vehicle reassigned.');
      onClose();
    } catch (error) {
      notify(extractApiError(error), 'error');
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>Reassign office</DialogTitle>
      <DialogContent>
        <TextField
          select
          label="Office"
          value={office}
          onChange={(e) => setOffice(e.target.value)}
          fullWidth
          sx={{ mt: 1 }}
        >
          {officeOptions.data?.map((option) => (
            <MenuItem key={option.id} value={String(option.id)}>
              {option.name}
            </MenuItem>
          ))}
        </TextField>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={assign.isPending}>
          Cancel
        </Button>
        <Button onClick={handleAssign} variant="contained" disabled={assign.isPending}>
          {assign.isPending ? 'Saving…' : 'Reassign'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export function VehicleDetailView({ id }: { id: string }) {
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const { notify } = useToast();
  const query = useVehicleDetail(id);
  const deleteVehicle = useDeleteVehicle();

  const [assignOpen, setAssignOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [historyPage, setHistoryPage] = useState(1);

  const handleDelete = async () => {
    try {
      await deleteVehicle.mutateAsync(Number(id));
      notify('Vehicle deleted.');
      router.push('/vehicles');
    } catch (error) {
      notify(extractApiError(error), 'error');
    }
  };

  return (
    <Box>
      <Button component={Link} href="/vehicles" size="small" sx={{ mb: 2 }}>
        ← Back to vehicles
      </Button>

      <AsyncBoundary query={query}>
        {(vehicle) => {
          const start = (historyPage - 1) * PAGE_SIZE;
          const pageRecords = vehicle.maintenance_records.slice(start, start + PAGE_SIZE);
          return (
            <Box>
              <PageHeader
                title={`${vehicle.make} ${vehicle.model}`}
                description={vehicle.vin}
                action={
                  isAuthenticated ? (
                    <Stack direction="row" spacing={1}>
                      <Button variant="outlined" onClick={() => setAssignOpen(true)}>
                        Reassign
                      </Button>
                      <Button
                        variant="outlined"
                        color="error"
                        onClick={() => setConfirmDelete(true)}
                      >
                        Delete
                      </Button>
                    </Stack>
                  ) : undefined
                }
              />

              <Card variant="outlined" sx={{ mb: 3 }}>
                <CardContent>
                  <Box
                    sx={{
                      display: 'grid',
                      gap: 2,
                      gridTemplateColumns: {
                        xs: '1fr 1fr',
                        sm: 'repeat(3, 1fr)',
                        md: 'repeat(4, 1fr)',
                      },
                    }}
                  >
                    <Field label="License plate" value={vehicle.license_plate} />
                    <Field label="Year" value={vehicle.year} />
                    <Box>
                      <Typography variant="caption" color="text.secondary">
                        Status
                      </Typography>
                      <Box>
                        <StatusChip active={vehicle.active} />
                      </Box>
                    </Box>
                    <Field
                      label="Office"
                      value={`${vehicle.office.name} — ${vehicle.office.city}`}
                    />
                  </Box>
                </CardContent>
              </Card>

              <Typography variant="h6" gutterBottom>
                Maintenance history ({vehicle.maintenance_records.length})
              </Typography>
              <Divider sx={{ mb: 2 }} />

              {vehicle.maintenance_records.length === 0 ? (
                <Typography color="text.secondary">
                  This vehicle has no maintenance records yet.
                </Typography>
              ) : (
                <>
                  <TableContainer sx={{ overflowX: 'auto' }}>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>Date</TableCell>
                          <TableCell>Type</TableCell>
                          <TableCell>Mechanic</TableCell>
                          <TableCell align="right">Cost</TableCell>
                          <TableCell>Notes</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {pageRecords.map((record) => (
                          <TableRow key={record.id} hover>
                            <TableCell>{formatDate(record.maintenance_date)}</TableCell>
                            <TableCell>{maintenanceTypeLabel(record.maintenance_type)}</TableCell>
                            <TableCell>{record.mechanic.name}</TableCell>
                            <TableCell align="right">{formatCurrency(record.cost)}</TableCell>
                            <TableCell sx={{ maxWidth: 280 }}>{record.notes}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                  <PaginationControls
                    count={vehicle.maintenance_records.length}
                    page={historyPage}
                    pageSize={PAGE_SIZE}
                    onChange={setHistoryPage}
                  />
                </>
              )}

              <AssignDialog
                vehicle={vehicle}
                open={assignOpen}
                onClose={() => setAssignOpen(false)}
              />
              <ConfirmDialog
                open={confirmDelete}
                title="Delete vehicle"
                message="Delete this vehicle and all of its maintenance records?"
                loading={deleteVehicle.isPending}
                onConfirm={handleDelete}
                onCancel={() => setConfirmDelete(false)}
              />
            </Box>
          );
        }}
      </AsyncBoundary>
    </Box>
  );
}
