'use client';
import { useEffect, useState } from 'react';
import { rentalApi, rentalMoney, rentalDate, rentalReturnTitle, safePaymentUrl, type RentalBooking } from '@/lib/rental-api';
export default function RentalBookingStatus({ code, payment }: { code: string; payment?: string }) {
  const [refreshKey, setRefreshKey] = useState(0);
  const [phone, setPhone] = useState(''); const [lookup, setLookup] = useState('');
  const [booking, setBooking] = useState<RentalBooking | null>(null); const [error, setError] = useState('');
  useEffect(() => { const timer = setTimeout(() => { try { const saved = sessionStorage.getItem(`rental-phone:${code}`); if (saved && /^\d{4}$/.test(saved)) { setPhone(saved); setLookup(saved); } } catch { /* Se puede consultar ingresando los cuatro números. */ } }, 0); return () => clearTimeout(timer); }, [code]);
  useEffect(() => {
    if (!lookup) return;
    const controller = new AbortController(); let timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      try {
        const value = await rentalApi<RentalBooking>(`booking/${encodeURIComponent(code)}?phone_last4=${lookup}`, { signal: controller.signal });
        setBooking(value); setError(''); if (value.status === 'hold') timer = setTimeout(refresh, 5000);
      } catch (e) { if (!controller.signal.aborted) { setBooking(null); setError(e instanceof Error ? e.message : 'No pudimos consultar tu reserva.'); } }
    }
    void refresh(); return () => { controller.abort(); clearTimeout(timer); };
  }, [code, lookup, refreshKey]);
  return <main className="mx-auto min-h-screen max-w-2xl px-5 py-16"><p className="text-xs font-semibold uppercase tracking-widest text-amber-600">Reserva {code}</p><h1 className="mt-3 text-3xl font-semibold">{booking ? rentalReturnTitle(booking.status, payment) : 'Consultá tu reserva'}</h1><p className="mt-4 text-sm text-zinc-600 dark:text-zinc-300">El resultado que muestra Mercado Pago puede tardar en acreditarse. Esta pantalla consulta el estado actual de la reserva.</p>
    <form className="my-6 flex flex-wrap items-end gap-3" onSubmit={e => { e.preventDefault(); setLookup(phone); setRefreshKey(value => value + 1); }}><label className="space-y-2 text-sm">Últimos 4 números de tu WhatsApp<input type="text" inputMode="numeric" autoComplete="off" pattern="[0-9]{4}" maxLength={4} minLength={4} required value={phone} onChange={e => setPhone(e.target.value.replace(/\D/g, ''))} className="block min-h-11 rounded-xl border px-3 text-zinc-900 dark:bg-zinc-900 dark:text-white" /></label><button className="min-h-11 rounded-xl bg-amber-400 px-5 font-semibold text-zinc-950">Ver estado</button></form>
    {error && <p role="alert" className="text-sm text-red-600">{error}</p>}{booking && <section className="space-y-3 rounded-2xl border p-5" aria-label="Resumen de la reserva"><h2 className="text-xl font-semibold">{booking.property_name}</h2><p>{rentalDate(booking.check_in)} → {rentalDate(booking.check_out)} · {booking.guests} huéspedes</p><p>Total: <strong>{rentalMoney(booking.total_usd_cents)}</strong> · Seña: {rentalMoney(booking.deposit_ars_cents, 'ARS')}</p><p>Saldo: {booking.balance_method === 'cash' ? 'en efectivo al llegar' : 'por Mercado Pago antes de entrar'}.</p><p className="text-sm">{booking.policy_text}</p>{booking.status === 'hold' && payment === 'failure' && booking.payment_url && <div className="space-y-3"><p className="text-sm">Tus fechas siguen reservadas hasta el {new Date(booking.expires_at).toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })} (hora de Argentina).</p><a className="inline-flex min-h-11 items-center rounded-xl bg-amber-400 px-4 font-semibold text-zinc-950" href={safePaymentUrl(booking.payment_url)}>Volver a intentar el pago</a></div>}{booking.status === 'hold' && payment !== 'failure' && <p className="text-sm">Las fechas están en espera de pago. No vuelvas a pagar si ya hiciste la seña; aguardá la acreditación.</p>}</section>}
  </main>;
}
