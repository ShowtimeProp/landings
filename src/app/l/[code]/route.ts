import { NextResponse } from 'next/server';
import { backendSsrHeaders } from '@/lib/backend';

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'https://agent.showtimeprop.com';

export async function GET(_request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  let target = '/';
  try {
    const res = await fetch(`${BACKEND_URL}/api/public/short-links/${encodeURIComponent(code)}/resolve`, {
      cache: 'no-store',
      headers: backendSsrHeaders(),
    });
    if (res.ok) {
      const data = (await res.json()) as { redirect_url?: string };
      target = data.redirect_url || '/';
    }
  } catch {
    // Si el backend no responde, el visitante vuelve al inicio.
  }
  // Mantener el fallback relativo también detrás de proxies y dominios propios.
  const response = new NextResponse(null, { status: 302, headers: { Location: target } });
  response.headers.set('Cache-Control', 'no-store');
  response.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return response;
}
