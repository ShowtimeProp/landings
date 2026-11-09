import RentalBookingStatus from '@/components/RentalBookingStatus';
export const metadata = { title: 'Estado de tu reserva', robots: { index: false, follow: false } };
export default async function Page({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ payment?: string | string[] }> }) {
  const { code } = await params;
  const query = await searchParams;
  return <RentalBookingStatus code={code.toUpperCase()} payment={typeof query.payment === 'string' ? query.payment : undefined} />;
}
