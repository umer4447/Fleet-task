'use client';

import { Pagination, Stack } from '@mui/material';

export function PaginationControls({
  count,
  page,
  pageSize = 10,
  onChange,
}: {
  count: number;
  page: number;
  pageSize?: number;
  onChange: (page: number) => void;
}) {
  const pageCount = Math.ceil(count / pageSize);
  if (pageCount <= 1) return null;
  return (
    <Stack alignItems="center" sx={{ mt: 3 }}>
      <Pagination
        count={pageCount}
        page={page}
        onChange={(_, value) => onChange(value)}
        color="primary"
      />
    </Stack>
  );
}
