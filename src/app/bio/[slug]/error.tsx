'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import PublicNotice from '@/components/PublicNotice';

// El backend no respondió (5xx, 429, red): page.tsx tira BackendUnavailableError y Next responde 500. No es «esta
// página no existe» (eso es not-found.tsx); «Probar de nuevo» vuelve a pedir la misma Bio, con su ?lang= y demás.
export default function SmartBioError() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  return (
    <PublicNotice
      title="No pudimos abrir esta página"
      message="Probá de nuevo en unos minutos."
      retryHref={`${pathname}${search ? `?${search}` : ''}`}
    />
  );
}
