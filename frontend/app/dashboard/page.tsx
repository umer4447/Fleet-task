'use client';

import {
  Box,
  Card,
  CardContent,
  Chip,
  Link as MuiLink,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  Typography,
} from '@mui/material';
import Link from 'next/link';
import { useState } from 'react';

import { PageHeader } from '@/components/PageHeader';
import { AsyncBoundary, EmptyState } from '@/components/feedback/AsyncBoundary';
import { useOfficeSummary } from '@/lib/hooks/useOffices';
import { useMechanicWorkload } from '@/lib/hooks/useMechanics';
import { useVehiclesNeedingMaintenance } from '@/lib/hooks/useVehicles';
import { formatCurrency, formatDate } from '@/lib/format';

function OfficeSummaryTab() {
  const query = useOfficeSummary();
  return (
    <AsyncBoundary
      query={query}
      isEmpty={(data) => data.length === 0}
      empty={<EmptyState title="No offices yet" />}
    >
      {(rows) => (
        <Box
          sx={{
            display: 'grid',
            gap: 2,
            gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: 'repeat(3, 1fr)' },
          }}
        >
          {rows.map((office) => (
            <Card key={office.id} variant="outlined">
              <CardContent>
                <Typography variant="h6">{office.name}</Typography>
                <Typography color="text.secondary" gutterBottom>
                  {office.city}
                </Typography>
                <Stat label="Active vehicles" value={String(office.active_vehicle_count)} />
                <Stat
                  label="Maintenance cost (12 mo)"
                  value={formatCurrency(office.maintenance_cost_last_year)}
                />
                <Stat label="Last maintenance" value={formatDate(office.last_maintenance)} />
              </CardContent>
            </Card>
          ))}
        </Box>
      )}
    </AsyncBoundary>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 1 }}>
      <Typography color="text.secondary" variant="body2">
        {label}
      </Typography>
      <Typography variant="body2" fontWeight={600}>
        {value}
      </Typography>
    </Box>
  );
}

function WorkloadTab() {
  const query = useMechanicWorkload();
  return (
    <AsyncBoundary
      query={query}
      isEmpty={(data) => data.length === 0}
      empty={<EmptyState title="No mechanics yet" />}
    >
      {(rows) => (
        <TableContainer sx={{ overflowX: 'auto' }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Mechanic</TableCell>
                <TableCell>Certification #</TableCell>
                <TableCell align="right">Records this year</TableCell>
                <TableCell align="right">Cost this year</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((mechanic) => (
                <TableRow key={mechanic.id} hover>
                  <TableCell>{mechanic.name}</TableCell>
                  <TableCell>{mechanic.certification_number}</TableCell>
                  <TableCell align="right">{mechanic.records_this_year}</TableCell>
                  <TableCell align="right">{formatCurrency(mechanic.cost_this_year)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </AsyncBoundary>
  );
}

function NeedsMaintenanceTab() {
  const query = useVehiclesNeedingMaintenance();
  return (
    <AsyncBoundary
      query={query}
      isEmpty={(data) => data.length === 0}
      empty={<EmptyState title="Every active vehicle is up to date" />}
    >
      {(rows) => (
        <TableContainer sx={{ overflowX: 'auto' }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>VIN</TableCell>
                <TableCell>Make / Model</TableCell>
                <TableCell>Office</TableCell>
                <TableCell>Last maintenance</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((vehicle) => (
                <TableRow key={vehicle.id} hover>
                  <TableCell>
                    <MuiLink component={Link} href={`/vehicles/${vehicle.id}`} underline="hover">
                      {vehicle.vin}
                    </MuiLink>
                  </TableCell>
                  <TableCell>
                    {vehicle.make} {vehicle.model}
                  </TableCell>
                  <TableCell>{vehicle.office_name}</TableCell>
                  <TableCell>
                    {vehicle.last_maintenance_date ? (
                      formatDate(vehicle.last_maintenance_date)
                    ) : (
                      <Chip size="small" label="Never serviced" color="warning" />
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </AsyncBoundary>
  );
}

export default function DashboardPage() {
  const [tab, setTab] = useState(0);

  return (
    <Box>
      <PageHeader
        title="Fleet dashboard"
        description="Operational snapshot across offices, mechanics and overdue vehicles."
      />
      <Tabs value={tab} onChange={(_, value) => setTab(value)} sx={{ mb: 3 }}>
        <Tab label="Office summary" />
        <Tab label="Mechanic workload" />
        <Tab label="Needs maintenance" />
      </Tabs>
      {tab === 0 ? <OfficeSummaryTab /> : null}
      {tab === 1 ? <WorkloadTab /> : null}
      {tab === 2 ? <NeedsMaintenanceTab /> : null}
    </Box>
  );
}
