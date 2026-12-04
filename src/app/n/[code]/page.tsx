import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import PublicNotice, { safeHttpUrl } from '@/components/PublicNotice';
import { backendSsrHeaders } from '@/lib/backend';

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'https://agent.showtimeprop.com';

type Notice = {
  title: string;
  message: string;
  portfolioUrl?: string | null;
  retry?: boolean;
};

const NOT_FOUND: Notice = {
  title: 'Esta tarjeta no existe',
  message: 'Revisá el link o pedile a la inmobiliaria uno nuevo.',
};

const TOO_MANY: Notice = {
  title: 'Hubo muchos intentos seguidos',
  message: 'Esperá un minuto y probá de nuevo.',
  retry: true,
};

const UNREACHABLE: Notice = {
  title: 'No pudimos abrir la página',
  message: 'Probá de nuevo en un rato.',
  retry: true,
};

// Respuesta 200 que no trae ni destino ni aviso: no debería pasar, pero nunca mandamos a la portada de ShowtimeProp.
const UNAVAILABLE: Notice = {
  title: 'Esta tarjeta no está disponible',
  message: 'Puede que la inmobiliaria la haya dejado de usar.',
};

type CardResolution = { redirectTo: string } | { notice: Notice };

function cleanCode(raw: string | undefined): string {
  return String(raw || '').trim();
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

// El destino lo arma el backend: una ruta de esta app (/bio/<slug>) o una URL http(s) del dominio de la inmobiliaria.
function safeRedirect(value: unknown): string | null {
  const target = text(value);
  if (!target) return null;
  if (target.startsWith('/')) {
    return target.startsWith('//') || target.startsWith('/\\') ? null : target;
  }
  return safeHttpUrl(target);
}

// Una sola llamada por visita aunque la pidan generateMetadata y la página: el backend cuenta cada resolve como un
// acercamiento de la tarjeta.
const resolveCard = cache(async (code: string): Promise<CardResolution> => {
  if (!code) return { notice: NOT_FOUND };
  let res: Response;
  try {
    res = await fetch(`${BACKEND_URL}/api/smart-bios/public/cards/${encodeURIComponent(code)}/resolve`, {
      cache: 'no-store',
      headers: backendSsrHeaders(),
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    return { notice: UNREACHABLE };
  }
  if (res.status === 429) return { notice: TOO_MANY };
  if (res.status >= 500) return { notice: UNREACHABLE };
  if (!res.ok) return { notice: NOT_FOUND };

  const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!data || typeof data !== 'object') return { notice: UNREACHABLE };

  // Tarjeta pausada, sin asignar o con la Bio sin publicar: el backend manda el texto del aviso.
  if (data.status === 'unavailable') {
    return {
      notice: {
        title: text(data.title) || UNAVAILABLE.title,
        message: text(data.message) || UNAVAILABLE.message,
        portfolioUrl: safeHttpUrl(data.portfolio_url),
      },
    };
  }
  const target = safeRedirect(data.redirect_url);
  return target ? { redirectTo: target } : { notice: UNAVAILABLE };
});

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  const { code } = await params;
  const result = await resolveCard(cleanCode(code));
  return {
    title: 'notice' in result ? result.notice.title : undefined,
    robots: { index: false, follow: false },
  };
}

export default async function SmartBioNfcResolverPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const clean = cleanCode(code);
  const result = await resolveCard(clean);
  if ('redirectTo' in result) redirect(result.redirectTo);

  const { notice } = result;
  return (
    <PublicNotice
      title={notice.title}
      message={notice.message}
      portfolioUrl={notice.portfolioUrl}
      retryHref={notice.retry && clean ? `/n/${encodeURIComponent(clean)}` : null}
    />
  );
}
