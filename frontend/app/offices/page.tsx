'use client';

import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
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
import { useDeleteOffice, useOfficesList, useSaveOffice } from '@/lib/hooks/useOffices';
import { Office } from '@/lib/types';

function OfficeDialog({
  open,
  office,
  onClose,
}: {
  open: boolean;
  office: Office | null;
  onClose: () => void;
}) {
  const save = useSaveOffice();
  const { notify } = useToast();
  const [name, setName] = useState(office?.name ?? '');
  const [city, setCity] = useState(office?.city ?? '');
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    try {
      await save.mutateAsync({ id: office?.id, values: { name, city } });
      notify(office ? 'Office updated.' : 'Office created.');
      onClose();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <form onSubmit={submit}>
        <DialogTitle>{office ? 'Edit office' : 'New office'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label="Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              fullWidth
            />
            <TextField
              label="City"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              required
              fullWidth
            />
            {error ? <Box sx={{ color: 'error.main' }}>{error}</Box> : null}
          </Stack>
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

export default function OfficesPage() {
  const { isAuthenticated } = useAuth();
  const { notify } = useToast();
  const [page, setPage] = useState(1);
  const query = useOfficesList(page);
  const deleteOffice = useDeleteOffice();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Office | null>(null);
  const [deleting, setDeleting] = useState<Office | null>(null);

  const openCreate = () => {
    setEditing(null);
    setDialogOpen(true);
  };
  const openEdit = (office: Office) => {
    setEditing(office);
    setDialogOpen(true);
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    try {
      await deleteOffice.mutateAsync(deleting.id);
      notify('Office deleted.');
      setDeleting(null);
    } catch (error) {
      notify(extractApiError(error), 'error');
    }
  };

  return (
    <Box>
      <PageHeader
        title="Offices"
        description="Locations that vehicles are assigned to."
        action={
          isAuthenticated ? (
            <Button variant="contained" onClick={openCreate}>
              New office
            </Button>
          ) : undefined
        }
      />

      <AsyncBoundary
        query={query}
        isEmpty={(data) => data.results.length === 0}
        empty={<EmptyState title="No offices yet" />}
      >
        {(data) => (
          <>
            <TableContainer sx={{ overflowX: 'auto' }}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Name</TableCell>
                    <TableCell>City</TableCell>
                    {isAuthenticated ? <TableCell align="right">Actions</TableCell> : null}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {data.results.map((office) => (
                    <TableRow key={office.id} hover>
                      <TableCell>{office.name}</TableCell>
                      <TableCell>{office.city}</TableCell>
                      {isAuthenticated ? (
                        <TableCell align="right">
                          <Stack direction="row" spacing={1} justifyContent="flex-end">
                            <Button size="small" onClick={() => openEdit(office)}>
                              Edit
                            </Button>
                            <Button size="small" color="error" onClick={() => setDeleting(office)}>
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
        <OfficeDialog open={dialogOpen} office={editing} onClose={() => setDialogOpen(false)} />
      ) : null}
      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete office"
        message={`Delete ${deleting?.name}? Offices with vehicles cannot be deleted.`}
        loading={deleteOffice.isPending}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </Box>
  );
}
