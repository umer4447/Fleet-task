'use client';

import {
  Box,
  Button,
  LinearProgress,
  Link as MuiLink,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
} from '@mui/material';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';

import { PageHeader } from '@/components/PageHeader';
import { PaginationControls } from '@/components/PaginationControls';
import { StatusChip } from '@/components/StatusChip';
import { AsyncBoundary, EmptyState } from '@/components/feedback/AsyncBoundary';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { useToast } from '@/components/feedback/ToastProvider';
import { extractApiError } from '@/lib/api-client';
import { useAuth } from '@/lib/auth/AuthProvider';
import { useDeleteVehicle, useVehiclesList } from '@/lib/hooks/useVehicles';
import { Vehicle, VehicleSearchFilters } from '@/lib/types';

import { VehicleFilters } from './VehicleFilters';
import { VehicleFormDialog } from './VehicleFormDialog';
import { toQueryString } from './filters';

export function VehiclesView({ filters }: { filters: VehicleSearchFilters }) {
  const router = useRouter();
  const pathname = usePathname();
  const { isAuthenticated } = useAuth();
  const { notify } = useToast();

  const query = useVehiclesList(filters);
  const deleteVehicle = useDeleteVehicle();
  const page = Number(filters.page ?? '1');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Vehicle | null>(null);
  const [deleting, setDeleting] = useState<Vehicle | null>(null);

  const pushFilters = (next: VehicleSearchFilters) => {
    const qs = toQueryString(next);
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  // Changing a filter resets to page 1 (page is omitted from `next`).
  const handleFilterChange = (next: VehicleSearchFilters) => pushFilters(next);
  const handleClear = () => pushFilters({});
  const handlePageChange = (nextPage: number) =>
    pushFilters({ ...filters, page: String(nextPage) });

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };
  const openEdit = (vehicle: Vehicle) => {
    setEditing(vehicle);
    setFormOpen(true);
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    try {
      await deleteVehicle.mutateAsync(deleting.id);
      notify('Vehicle deleted.');
      setDeleting(null);
    } catch (error) {
      notify(extractApiError(error), 'error');
    }
  };

  return (
    <Box>
      <PageHeader
        title="Vehicles"
        description="Search the fleet. Filters are stored in the URL, so a search is shareable and survives a reload."
        action={
          isAuthenticated ? (
            <Button variant="contained" onClick={openCreate}>
              New vehicle
            </Button>
          ) : undefined
        }
      />

      <VehicleFilters filters={filters} onChange={handleFilterChange} onClear={handleClear} />

      <Box sx={{ minHeight: 4, mb: 1 }}>{query.isFetching ? <LinearProgress /> : null}</Box>

      <AsyncBoundary
        query={query}
        isEmpty={(data) => data.results.length === 0}
        empty={
          <EmptyState
            title="No vehicles match"
            description="Try widening or clearing the filters."
            action={<Button onClick={handleClear}>Clear filters</Button>}
          />
        }
      >
        {(data) => (
          <>
            <TableContainer sx={{ overflowX: 'auto' }}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>VIN</TableCell>
                    <TableCell>Plate</TableCell>
                    <TableCell>Make</TableCell>
                    <TableCell>Model</TableCell>
                    <TableCell>Year</TableCell>
                    <TableCell>Office</TableCell>
                    <TableCell>Status</TableCell>
                    {isAuthenticated ? <TableCell align="right">Actions</TableCell> : null}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {data.results.map((vehicle) => (
                    <TableRow key={vehicle.id} hover>
                      <TableCell>
                        <MuiLink
                          component={Link}
                          href={`/vehicles/${vehicle.id}`}
                          underline="hover"
                        >
                          {vehicle.vin}
                        </MuiLink>
                      </TableCell>
                      <TableCell>{vehicle.license_plate}</TableCell>
                      <TableCell>{vehicle.make}</TableCell>
                      <TableCell>{vehicle.model}</TableCell>
                      <TableCell>{vehicle.year}</TableCell>
                      <TableCell>{vehicle.office_name}</TableCell>
                      <TableCell>
                        <StatusChip active={vehicle.active} />
                      </TableCell>
                      {isAuthenticated ? (
                        <TableCell align="right">
                          <Stack direction="row" spacing={1} justifyContent="flex-end">
                            <Button size="small" onClick={() => openEdit(vehicle)}>
                              Edit
                            </Button>
                            <Button size="small" color="error" onClick={() => setDeleting(vehicle)}>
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
            <PaginationControls count={data.count} page={page} onChange={handlePageChange} />
          </>
        )}
      </AsyncBoundary>

      {formOpen ? (
        <VehicleFormDialog open={formOpen} vehicle={editing} onClose={() => setFormOpen(false)} />
      ) : null}

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete vehicle"
        message={`Delete ${deleting?.make} ${deleting?.model} (${deleting?.vin})? This also removes its maintenance records.`}
        loading={deleteVehicle.isPending}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </Box>
  );
}
