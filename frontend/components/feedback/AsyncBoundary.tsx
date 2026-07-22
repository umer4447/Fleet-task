'use client';

import { Alert, AlertTitle, Box, Button, Paper, Skeleton, Stack, Typography } from '@mui/material';
import { UseQueryResult } from '@tanstack/react-query';
import { ReactNode } from 'react';

import { extractApiError } from '@/lib/api-client';

export function LoadingRows({ rows = 5 }: { rows?: number }) {
  return (
    <Stack spacing={1} sx={{ py: 1 }}>
      {Array.from({ length: rows }).map((_, index) => (
        <Skeleton key={index} variant="rounded" height={44} />
      ))}
    </Stack>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <Alert
      severity="error"
      action={
        onRetry ? (
          <Button color="inherit" size="small" onClick={onRetry}>
            Retry
          </Button>
        ) : undefined
      }
    >
      <AlertTitle>Something went wrong</AlertTitle>
      {message}
    </Alert>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <Paper variant="outlined" sx={{ p: 5, textAlign: 'center' }}>
      <Typography variant="h6" gutterBottom>
        {title}
      </Typography>
      {description ? (
        <Typography color="text.secondary" sx={{ mb: action ? 2 : 0 }}>
          {description}
        </Typography>
      ) : null}
      {action ? <Box sx={{ mt: 1 }}>{action}</Box> : null}
    </Paper>
  );
}

interface AsyncBoundaryProps<T> {
  query: Pick<UseQueryResult<T>, 'isPending' | 'isError' | 'error' | 'data' | 'refetch'>;
  children: (data: T) => ReactNode;
  isEmpty?: (data: T) => boolean;
  empty?: ReactNode;
  loading?: ReactNode;
}

/**
 * Renders the four canonical async states (loading / error / empty / data) so
 * every list and detail view behaves identically.
 */
export function AsyncBoundary<T>({
  query,
  children,
  isEmpty,
  empty,
  loading,
}: AsyncBoundaryProps<T>) {
  if (query.isPending) {
    return <>{loading ?? <LoadingRows />}</>;
  }
  if (query.isError) {
    return <ErrorState message={extractApiError(query.error)} onRetry={() => query.refetch()} />;
  }
  const data = query.data as T;
  if (isEmpty?.(data)) {
    return <>{empty ?? <EmptyState title="Nothing to show yet" />}</>;
  }
  return <>{children(data)}</>;
}
