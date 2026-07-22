'use client';

import { Box, Button, Card, CardContent, Stack, Typography } from '@mui/material';
import Link from 'next/link';

const LINKS = [
  {
    href: '/dashboard',
    title: 'Dashboard',
    body: 'Office summary, mechanic workload and vehicles needing maintenance.',
  },
  {
    href: '/vehicles',
    title: 'Vehicles',
    body: 'Search the fleet with shareable, URL-driven filters.',
  },
  { href: '/offices', title: 'Offices', body: 'Manage the locations vehicles are assigned to.' },
  { href: '/mechanics', title: 'Mechanics', body: 'Manage technicians and certifications.' },
  { href: '/maintenance', title: 'Maintenance', body: 'Record and review service history.' },
];

export default function HomePage() {
  return (
    <Box>
      <Stack spacing={1} sx={{ mb: 4 }}>
        <Typography variant="h3" component="h1">
          Fleet Maintenance
        </Typography>
        <Typography color="text.secondary" sx={{ maxWidth: 640 }}>
          Manage a fleet of vehicles and their maintenance history. Browsing is open to everyone;
          log in with the seeded <strong>demo / demo12345</strong> account to create, edit, delete
          and reassign records.
        </Typography>
      </Stack>
      <Box
        sx={{
          display: 'grid',
          gap: 2,
          gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: 'repeat(3, 1fr)' },
        }}
      >
        {LINKS.map((link) => (
          <Card key={link.href} variant="outlined">
            <CardContent>
              <Typography variant="h6" gutterBottom>
                {link.title}
              </Typography>
              <Typography color="text.secondary" sx={{ mb: 2 }}>
                {link.body}
              </Typography>
              <Button component={Link} href={link.href} variant="outlined" size="small">
                Open {link.title}
              </Button>
            </CardContent>
          </Card>
        ))}
      </Box>
    </Box>
  );
}
