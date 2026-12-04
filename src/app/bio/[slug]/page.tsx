import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import SmartBioClient, { type SmartBioData } from './smart-bio-client';
import { safeHttpUrl } from '@/components/PublicNotice';
import { BackendUnavailableError, backendSsrHeaders, isBackendUnavailable } from '@/lib/backend';

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'https://agent.showtimeprop.com';
const NO_INDEX = { index: false, follow: false } as const;

type SmartBioLoad =
  | { status: 'ok'; data: SmartBioData }
  | { status: 'missing' }
  | { status: 'unavailable'; code: number; url: string };

// Cuando la página falla, Next arma la de error en otro render (fuera del cache() de la visita) y vuelve a pedir la
// metadata: sin este recuerdo corto, con el backend caído cada visita le pegaba dos veces y, si no contestaba,
// esperaba dos timeouts (20 s) antes de ver el aviso.
const RECENT_FAILURE_MS = 5_000;
const recentFailures = new Map<string, { at: number; load: SmartBioLoad }>();

function rememberFailure(slug: string, load: SmartBioLoad): SmartBioLoad {
  const now = Date.now();
  for (const [key, entry] of recentFailures) {
    if (now - entry.at >= RECENT_FAILURE_MS) recentFailures.delete(key);
  }
  recentFailures.set(slug, { at: now, load });
  return load;
}

// Sólo un 404 (u otro 4xx) del backend es «esta Bio no existe». Un 5xx, un 429, un corte de red o una respuesta
// rota es «no pudimos preguntar»: la página no tiene que decir que la Bio no existe. El cache de fetch de Next sólo
// guarda respuestas 200, así que un error del backend no queda guardado como si fuera la Bio.
// cache(): generateMetadata y la página comparten un solo pedido al backend por visita.
const loadSmartBio = cache(async (slug: string): Promise<SmartBioLoad> => {
  if (!slug) return { status: 'missing' };
  const failed = recentFailures.get(slug);
  if (failed && Date.now() - failed.at < RECENT_FAILURE_MS) return failed.load;
  const url = `${BACKEND_URL}/api/smart-bios/public/${encodeURIComponent(slug)}`;
  let res: Response;
  try {
    res = await fetch(url, {
      next: { revalidate: 30 },
      headers: backendSsrHeaders(),
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    return rememberFailure(slug, { status: 'unavailable', code: 0, url });
  }
  if (isBackendUnavailable(res.status)) return rememberFailure(slug, { status: 'unavailable', code: res.status, url });
  if (!res.ok) return { status: 'missing' };
  const data = (await res.json().catch(() => null)) as SmartBioData | null;
  if (!data || typeof data !== 'object') return rememberFailure(slug, { status: 'unavailable', code: res.status, url });
  if (!data.profile?.id) return { status: 'missing' };
  return { status: 'ok', data };
});

function cleanSlug(raw: string | undefined): string {
  return String(raw || '').trim();
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
}

// Hasta ~160 caracteres sin cortar una palabra al medio.
function clip(value: string, max = 160): string {
  if (value.length <= max) return value;
  const cut = value.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 80 ? cut.slice(0, lastSpace) : cut).replace(/[\s.,;:·-]+$/, '')}…`;
}

// La página se renderiza en español (el ?lang= se aplica en el navegador): el título y la descripción salen de los
// textos en español de la Bio, igual que lo primero que se ve.
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const result = await loadSmartBio(cleanSlug(slug));
  if (result.status === 'missing') return { title: 'Esta página no está disponible', robots: NO_INDEX };
  if (result.status === 'unavailable') return { title: 'No pudimos abrir esta página', robots: NO_INDEX };

  const { profile, tenant } = result.data;
  const es = (profile.language_config?.es || {}) as Record<string, unknown>;
  const tenantName = text(tenant.name);
  const name = text(es.display_name) || text(profile.display_name) || tenantName;
  const title =
    name && tenantName && name.toLocaleLowerCase('es') !== tenantName.toLocaleLowerCase('es')
      ? `${name} · ${tenantName}`
      : name || tenantName || 'Smart Bio';

  const headline = text(es.title) || text(profile.title);
  const bio = text(es.bio) || text(profile.bio);
  const sameAsName = headline && headline.toLocaleLowerCase('es') === name.toLocaleLowerCase('es');
  const lead = headline && !sameAsName ? (/[.!?…]$/.test(headline) ? headline : `${headline}.`) : '';
  const description = clip([lead, bio].filter(Boolean).join(' ')) || `Contacto y propiedades de ${tenantName || name}.`;

  const image = safeHttpUrl(profile.profile_photo_url) || safeHttpUrl(profile.logo_url) || safeHttpUrl(tenant.logo_url);
  return {
    title,
    description,
    openGraph: { title, description, type: 'profile', ...(image ? { images: [image] } : {}) },
    // Cuenta demo: sin indexar, como el portfolio (PU-016). La respuesta pública de la Bio todavía no manda
    // tenant.is_demo; el portfolio sí, con ese nombre. Mientras no llegue, esto no cambia nada.
    ...(tenant.is_demo ? { robots: NO_INDEX } : {}),
  };
}

export default async function SmartBioPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const result = await loadSmartBio(cleanSlug(slug));
  if (result.status === 'missing') notFound();
  // Next responde 500 (nunca 404: un buscador daría de baja la Bio) y error.tsx muestra el aviso con «Probar de nuevo».
  if (result.status === 'unavailable') throw new BackendUnavailableError(result.code, result.url);

  return <SmartBioClient initialData={result.data} backendUrl={BACKEND_URL} />;
}
