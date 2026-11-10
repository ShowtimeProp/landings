import { Suspense } from 'react';
import type { Metadata } from 'next';
import ReviewTakedown from '@/components/ReviewTakedown';
export const metadata: Metadata = { title: 'Dar de baja tu reseña', robots: { index: false, follow: false }, referrer: 'no-referrer' };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Suspense fallback={<p>Verificando tu enlace…</p>}><ReviewTakedown id={id} /></Suspense>;
}
