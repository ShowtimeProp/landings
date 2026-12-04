import type { Metadata } from 'next';
import PublicNotice from '@/components/PublicNotice';

// Bio inexistente, en borrador o pausada: el backend responde 404 y la página llama a notFound().
export const metadata: Metadata = {
  title: 'Esta página no está disponible',
  robots: { index: false, follow: false },
};

export default function SmartBioNotFound() {
  return (
    <PublicNotice
      title="Esta página no está disponible"
      message="Puede que todavía no esté publicada o que la inmobiliaria la haya pausado."
    />
  );
}
