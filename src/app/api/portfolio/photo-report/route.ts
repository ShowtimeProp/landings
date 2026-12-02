import { NextRequest, NextResponse } from 'next/server';
import { backendSsrHeaders } from '@/lib/backend';

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'https://agent.showtimeprop.com';

export async function POST(request: NextRequest) {
  try {
    const raw = await request.text();
    if (raw.length > 2048) return new NextResponse(null, { status: 204 });
    const body = JSON.parse(raw);
    if (!body || typeof body.tenant_slug !== 'string' || typeof body.property_id !== 'string') {
      return new NextResponse(null, { status: 204 });
    }
    const headers = new Headers({ 'content-type': 'application/json', ...backendSsrHeaders() });
    // Este fetch sale del servidor de landings y pasa por Cloudflare, que pisa
    // cf-connecting-ip con la IP del VPS: todos los visitantes serían uno solo.
    // Con la clave SSR, el backend cree en esta cabecera (y sólo con la clave).
    const visitor = request.headers.get('cf-connecting-ip')
      || request.headers.get('x-forwarded-for')
      || request.headers.get('x-real-ip');
    if (visitor) headers.set('X-Landings-Visitor-IP', visitor);
    // Sin clave (desarrollo local) el backend usa estas, como antes.
    for (const name of ['cf-connecting-ip', 'true-client-ip', 'x-real-ip', 'x-forwarded-for', 'forwarded']) {
      const value = request.headers.get(name);
      if (value) headers.set(name, value);
    }
    await fetch(`${BACKEND_URL.replace(/\/$/, '')}/api/properties/public/photo-report`, {
      method: 'POST', headers,
      body: JSON.stringify({ tenant_slug: body.tenant_slug, property_id: body.property_id }),
      cache: 'no-store', signal: AbortSignal.timeout(5000),
    });
  } catch {
    // Misma respuesta ante datos inválidos o backend temporalmente inaccesible.
  }
  return new NextResponse(null, { status: 204 });
}
