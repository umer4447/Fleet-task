import { VehiclesView } from './VehiclesView';
import { parseVehicleFilters } from './filters';

// Server Component: await searchParams (async in Next.js 16) and hand typed,
// cleaned filters to the client view. Reading searchParams opts this route into
// dynamic rendering, which is what we want for shareable, reload-safe filters.
export default async function VehiclesPage(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const searchParams = await props.searchParams;
  return <VehiclesView filters={parseVehicleFilters(searchParams)} />;
}
