import { notFound } from 'next/navigation';
import SmartBioClient, { type SmartBioData } from './smart-bio-client';
import { BackendUnavailableError, backendSsrHeaders, isBackendUnavailable } from '@/lib/backend';

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'https://agent.showtimeprop.com';

type SmartBioLoad =
  | { status: 'ok'; data: SmartBioData }
  | { status: 'missing' }
  | { status: 'unavailable'; code: number; url: string };

// Sólo un 404 (u otro 4xx) del backend es «esta Bio no existe». Un 5xx, un 429, un corte de red o una respuesta
// rota es «no pudimos preguntar»: la página no tiene que decir que la Bio no existe. El cache de fetch de Next sólo
// guarda respuestas 200, así que un error del backend no queda guardado como si fuera la Bio.
async function loadSmartBio(slug: string): Promise<SmartBioLoad> {
  if (!slug) return { status: 'missing' };
  const url = `${BACKEND_URL}/api/smart-bios/public/${encodeURIComponent(slug)}`;
  let res: Response;
  try {
    res = await fetch(url, {
      next: { revalidate: 30 },
      headers: backendSsrHeaders(),
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    return { status: 'unavailable', code: 0, url };
  }
  if (isBackendUnavailable(res.status)) return { status: 'unavailable', code: res.status, url };
  if (!res.ok) return { status: 'missing' };
  const data = (await res.json().catch(() => null)) as SmartBioData | null;
  if (!data || typeof data !== 'object') return { status: 'unavailable', code: res.status, url };
  if (!data.profile?.id) return { status: 'missing' };
  return { status: 'ok', data };
}

export default async function SmartBioPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const result = await loadSmartBio(String(slug || '').trim());
  if (result.status === 'missing') notFound();
  // Next responde 500 (nunca 404: un buscador daría de baja la Bio) y error.tsx muestra el aviso con «Probar de nuevo».
  if (result.status === 'unavailable') throw new BackendUnavailableError(result.code, result.url);

  return <SmartBioClient initialData={result.data} backendUrl={BACKEND_URL} />;
}
