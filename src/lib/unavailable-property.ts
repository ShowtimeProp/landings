import { backendSsrHeaders, BackendUnavailableError, isBackendUnavailable } from './backend';

export const PROPERTY_PATH_HEADER = 'x-landings-property-path';
export type UnavailableProperty = {
  reason: 'unavailable'; portfolio_url: string;
  tenant: { name: string; slug: string; logo_url?: string | null };
  similar_properties: Array<{ id: string; slug?: string | null; name: string; price?: number | null; currency?: string | null; images?: unknown[]; property_type?: string | null; operation_type?: string | null }>;
};

export async function fetchUnavailableProperty(path: string): Promise<{ data: UnavailableProperty; theme: 'light' | 'soft' | 'dark' } | null> {
  const url = new URL(path, 'http://landings.invalid');
  const match = url.pathname.match(/^\/p\/([^/]+)\/([^/]+)\/?$/);
  if (!match) return null;
  let tenant: string, property: string;
  try { tenant = decodeURIComponent(match[1]); property = decodeURIComponent(match[2]); } catch { return null; }
  const backend = process.env.NEXT_PUBLIC_BACKEND_URL || 'https://agent.showtimeprop.com';
  const response = await fetch(`${backend}/api/properties/public/by-slug?${new URLSearchParams({ tenant_slug: tenant, property_slug: property })}`, { cache: 'no-store', headers: backendSsrHeaders() });
  if (isBackendUnavailable(response.status)) throw new BackendUnavailableError(response.status, response.url);
  if (response.status !== 404) return null;
  const payload = await response.json().catch(() => null);
  const data = payload?.detail;
  if (data?.reason !== 'unavailable' || data?.tenant?.slug !== tenant || typeof data?.tenant?.name !== 'string') return null;
  // El destino viene del backend. Nunca dejar que una URL no navegable llegue al enlace.
  if (typeof data.portfolio_url !== 'string') return null;
  try {
    const destination = new URL(data.portfolio_url, 'http://landings.invalid');
    if (!['http:', 'https:'].includes(destination.protocol)) return null;
  } catch { return null; }
  const theme = url.searchParams.get('theme');
  return { data: { ...data, similar_properties: Array.isArray(data.similar_properties) ? data.similar_properties.slice(0, 3) : [] }, theme: theme === 'light' || theme === 'soft' ? theme : 'dark' };
}
