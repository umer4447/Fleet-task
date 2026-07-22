'use client';

import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Stack,
  Switch,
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
import { StatusChip } from '@/components/StatusChip';
import { AsyncBoundary, EmptyState } from '@/components/feedback/AsyncBoundary';
import { useToast } from '@/components/feedback/ToastProvider';
import { extractApiError } from '@/lib/api-client';
import { useAuth } from '@/lib/auth/AuthProvider';
import { useDeleteMechanic, useMechanicsList, useSaveMechanic } from '@/lib/hooks/useMechanics';
import { Mechanic } from '@/lib/types';

function MechanicDialog({
  open,
  mechanic,
  onClose,
}: {
  open: boolean;
  mechanic: Mechanic | null;
  onClose: () => void;
}) {
  const save = useSaveMechanic();
  const { notify } = useToast();
  const [name, setName] = useState(mechanic?.name ?? '');
  const [certification, setCertification] = useState(mechanic?.certification_number ?? '');
  const [active, setActive] = useState(mechanic?.active ?? true);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    try {
      await save.mutateAsync({
        id: mechanic?.id,
        values: { name, certification_number: certification, active },
      });
      notify(mechanic ? 'Mechanic updated.' : 'Mechanic created.');
      onClose();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <form onSubmit={submit}>
        <DialogTitle>{mechanic ? 'Edit mechanic' : 'New mechanic'}</DialogTitle>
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
              label="Certification number"
              value={certification}
              onChange={(e) => setCertification(e.target.value)}
              required
              fullWidth
            />
            <FormControlLabel
              control={<Switch checked={active} onChange={(e) => setActive(e.target.checked)} />}
              label="Active"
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

export default function MechanicsPage() {
  const { isAuthenticated } = useAuth();
  const { notify } = useToast();
  const [page, setPage] = useState(1);
  const query = useMechanicsList(page);
  const deleteMechanic = useDeleteMechanic();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Mechanic | null>(null);
  const [deleting, setDeleting] = useState<Mechanic | null>(null);

  const confirmDelete = async () => {
    if (!deleting) return;
    try {
      await deleteMechanic.mutateAsync(deleting.id);
      notify('Mechanic deleted.');
      setDeleting(null);
    } catch (error) {
      notify(extractApiError(error), 'error');
    }
  };

  return (
    <Box>
      <PageHeader
        title="Mechanics"
        description="Technicians who perform maintenance work."
        action={
          isAuthenticated ? (
            <Button
              variant="contained"
              onClick={() => {
                setEditing(null);
                setDialogOpen(true);
              }}
            >
              New mechanic
            </Button>
          ) : undefined
        }
      />

      <AsyncBoundary
        query={query}
        isEmpty={(data) => data.results.length === 0}
        empty={<EmptyState title="No mechanics yet" />}
      >
        {(data) => (
          <>
            <TableContainer sx={{ overflowX: 'auto' }}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Name</TableCell>
                    <TableCell>Certification #</TableCell>
                    <TableCell>Status</TableCell>
                    {isAuthenticated ? <TableCell align="right">Actions</TableCell> : null}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {data.results.map((mechanic) => (
                    <TableRow key={mechanic.id} hover>
                      <TableCell>{mechanic.name}</TableCell>
                      <TableCell>{mechanic.certification_number}</TableCell>
                      <TableCell>
                        <StatusChip active={mechanic.active} />
                      </TableCell>
                      {isAuthenticated ? (
                        <TableCell align="right">
                          <Stack direction="row" spacing={1} justifyContent="flex-end">
                            <Button
                              size="small"
                              onClick={() => {
                                setEditing(mechanic);
                                setDialogOpen(true);
                              }}
                            >
                              Edit
                            </Button>
                            <Button
                              size="small"
                              color="error"
                              onClick={() => setDeleting(mechanic)}
                            >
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
        <MechanicDialog open={dialogOpen} mechanic={editing} onClose={() => setDialogOpen(false)} />
      ) : null}
      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete mechanic"
        message={`Delete ${deleting?.name}? Mechanics with maintenance records cannot be deleted.`}
        loading={deleteMechanic.isPending}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </Box>
  );
}
