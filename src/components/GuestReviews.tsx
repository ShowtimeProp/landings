'use client';

import { useEffect, useState } from 'react';
import { RENTAL_BACKEND } from '@/lib/rental-api';
import { serializeJsonLd } from '@/lib/seo/serialize-json-ld';

type Review = { id: string; video_url: string; poster_url: string | null; name: string; stay_month: string; summary: string; published_at: string };
const backend = RENTAL_BACKEND.replace(/\/$/, '');
export default function GuestReviews({ tenantSlug, propertyId }: { tenantSlug: string; propertyId?: string }) {
  const scope = `${tenantSlug}:${propertyId || ''}`;
  const [result, setResult] = useState<{ scope: string; rows: Review[] }>({ scope: '', rows: [] });
  const reviews = result.scope === scope ? result.rows : [];
  useEffect(() => {
    const controller = new AbortController();
    fetch(`${backend}/api/public/rentals/${encodeURIComponent(tenantSlug)}/reviews${propertyId ? `?property_id=${encodeURIComponent(propertyId)}` : ''}`, { cache: 'no-store', signal: controller.signal })
      .then(response => response.ok ? response.json() : [])
      .then(data => { if (Array.isArray(data) && !controller.signal.aborted) setResult({ scope, rows: data }); })
      .catch(() => { /* Sin reseñas, la sección no se muestra. */ });
    return () => controller.abort();
  }, [tenantSlug, propertyId, scope]);
  if (!reviews.length) return null;
  return <section className="my-10 min-w-0 rounded-2xl border border-current/15 p-4 sm:p-6" aria-label="Reseñas de huéspedes">
    <h2 className="text-2xl font-semibold">Lo que dicen los huéspedes</h2>
    <p className="mt-2 text-sm opacity-75">Los huéspedes que graban su video reciben un descuento para su próxima estadía</p>
    <p className="mt-2 text-xs opacity-60">Deslizá para ver los videos.</p>
    <div className="mt-5 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4">
      {reviews.map(review => <article key={review.id} className="w-full min-w-0 shrink-0 snap-start rounded-xl border border-current/15 p-3 sm:w-80">
        <video controls playsInline preload="none" className="aspect-video w-full rounded-lg bg-black" src={review.video_url} poster={review.poster_url || undefined} aria-label={review.summary || `Reseña de ${review.name}`} />
        <h3 className="mt-3 font-semibold">{review.name}</h3>
        <p className="text-xs opacity-70">{new Date(`${review.stay_month}-01T12:00:00Z`).toLocaleDateString('es-AR', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</p>
        <p className="mt-2 text-sm leading-relaxed">{review.summary}</p>
        {review.poster_url && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd({ '@context': 'https://schema.org', '@type': 'VideoObject', name: `Estadía de ${review.name}`, description: review.summary, thumbnailUrl: review.poster_url, uploadDate: review.published_at, contentUrl: review.video_url }) }} />}
      </article>)}
    </div>
  </section>;
}
