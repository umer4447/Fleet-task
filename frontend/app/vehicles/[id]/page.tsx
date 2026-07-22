import { VehicleDetailView } from './VehicleDetailView';

// params is async in Next.js 16 -> await before use.
export default async function VehicleDetailPage(props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  return <VehicleDetailView id={id} />;
}
