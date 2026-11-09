import RentalBookingStatus from '@/components/RentalBookingStatus';
export const metadata = { title: 'Estado de tu reserva', robots: { index: false, follow: false } };
export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <RentalBookingStatus code={code.toUpperCase()} />;
}
