import { NextRequest, NextResponse } from 'next/server';

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'https://agent.showtimeprop.com';

export async function POST(request: NextRequest) {
  try {
    const raw = await request.text();
    if (raw.length > 2048) return new NextResponse(null, { status: 204 });
    const body = JSON.parse(raw);
    if (!body || typeof body.tenant_slug !== 'string' || typeof body.property_id !== 'string') {
      return new NextResponse(null, { status: 204 });
    }
    const headers = new Headers({ 'content-type': 'application/json' });
    // Misma extracción que el backend, conservando el visitante a través del proxy.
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
