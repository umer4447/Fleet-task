'use client';

import { AppBar, Box, Button, Container, Toolbar, Tooltip, Typography } from '@mui/material';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { PropsWithChildren } from 'react';

import { useAuth } from '@/lib/auth/AuthProvider';

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Dashboard' },
  { href: '/vehicles', label: 'Vehicles' },
  { href: '/offices', label: 'Offices' },
  { href: '/mechanics', label: 'Mechanics' },
  { href: '/maintenance', label: 'Maintenance' },
];

export function AppShell({ children }: PropsWithChildren) {
  const pathname = usePathname();
  const { isAuthenticated, status, logout } = useAuth();

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <AppBar
        position="sticky"
        elevation={0}
        color="default"
        sx={{ borderBottom: 1, borderColor: 'divider' }}
      >
        <Toolbar sx={{ gap: 1, flexWrap: 'wrap' }}>
          <Typography
            component={Link}
            href="/"
            variant="h6"
            sx={{ fontWeight: 700, color: 'primary.main', textDecoration: 'none', mr: 2 }}
          >
            Fleet Maintenance
          </Typography>
          <Box sx={{ display: 'flex', gap: 0.5, flexGrow: 1, flexWrap: 'wrap' }}>
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Button
                  key={item.href}
                  component={Link}
                  href={item.href}
                  color={active ? 'primary' : 'inherit'}
                  variant={active ? 'outlined' : 'text'}
                  size="small"
                >
                  {item.label}
                </Button>
              );
            })}
          </Box>
          {status === 'loading' ? null : isAuthenticated ? (
            <Tooltip title="You can create, edit and delete records">
              <Button color="inherit" onClick={logout}>
                Log out
              </Button>
            </Tooltip>
          ) : (
            <Button component={Link} href="/login" variant="contained" size="small">
              Log in
            </Button>
          )}
        </Toolbar>
      </AppBar>
      <Container maxWidth="lg" component="main" sx={{ py: 4, flexGrow: 1 }}>
        {children}
      </Container>
    </Box>
  );
}
