'use client';

import { useEffect, useState } from 'react';
import { RENTAL_BACKEND } from '@/lib/rental-api';
import { useSearchParams } from 'next/navigation';
const backend = RENTAL_BACKEND.replace(/\/$/, '');
export default function ReviewTakedown({ id }: { id: string }) {
  const token = useSearchParams().get('token') || '';
  const [status, setStatus] = useState<{ removed: boolean; erase_pending: boolean } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const endpoint = `${backend}/api/public/rentals/reviews/${encodeURIComponent(id)}/takedown?token=${encodeURIComponent(token)}`;
  useEffect(() => {
    const controller = new AbortController();
    fetch(endpoint, { cache: 'no-store', referrerPolicy: 'no-referrer', signal: controller.signal }).then(async response => {
      if (!response.ok) throw new Error(response.status === 429 ? 'Esperá unos minutos antes de volver a intentar.' : 'El enlace no es válido. Revisá el link que recibiste por WhatsApp.');
      return response.json();
    }).then(setStatus).catch(e => { if (!controller.signal.aborted) setError(e.message); });
    return () => controller.abort();
  }, [endpoint]);
  async function remove() {
    setBusy(true); setError('');
    try {
      const response = await fetch(endpoint, { method: 'POST', cache: 'no-store', referrerPolicy: 'no-referrer' });
      if (!response.ok) throw new Error('No pudimos confirmar la baja. Volvé a intentarlo en unos minutos.');
      setStatus(await response.json());
    } catch (e) { setError(e instanceof Error ? e.message : 'No pudimos confirmar la baja.'); }
    finally { setBusy(false); }
  }
  return <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-5 px-6 py-12"><h1 className="text-3xl font-semibold">Dar de baja tu reseña</h1>{error && <p role="alert">{error}</p>}{!status && !error && <p role="status">Verificando tu enlace…</p>}{status?.removed ? <p role="status">Tu reseña ya no se muestra.{status.erase_pending ? ' Estamos terminando de borrar los archivos; no necesitás hacer nada más.' : ' El video y la transcripción se borraron.'} El descuento que te prometieron sigue correspondiendo.</p> : status && <><p>Al confirmar, tu video deja de mostrarse y se borran el archivo y la transcripción. Le avisamos a la inmobiliaria. Tu descuento no cambia.</p><button disabled={busy} onClick={remove} className="rounded-xl bg-cyan-700 px-5 py-3 font-semibold text-white disabled:opacity-50">{busy ? 'Confirmando…' : 'Confirmar baja y borrar video'}</button><p className="text-sm opacity-70">Si no querés borrarlo, podés cerrar esta página.</p></>}</main>;
}
