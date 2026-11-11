'use client';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import RentalCaptureWizard from '@/components/smart-bio/RentalCaptureWizard';
import { RENTAL_BACKEND, RentalApiError, argentinaToday, rentalApi, rentalMoney, rentalPath, safePaymentUrl, type BookingMode, type RentalAvailability, type RentalCalendar, type RentalDay, type RentalHold, type RentalQuote } from '@/lib/rental-api';
const subscribeSearch = (notify: () => void) => { window.addEventListener('popstate', notify); return () => window.removeEventListener('popstate', notify); };
const field = 'min-h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-100';
const policies: Record<string, string> = { flexible: 'Devolución total hasta 7 días antes de la entrada.', moderate: 'Devolución total hasta 15 días antes de la entrada y del 50 % hasta 7 días antes.', strict: 'La seña no se devuelve.' };
function monthAt(first: string, offset: number) { const [y, m] = first.split('-').map(Number); return new Date(Date.UTC(y, m - 1 + offset, 1)); }
export default function RentalBookingWidget({ tenantSlug, propertyId, bookingMode }: { tenantSlug: string; propertyId: string; bookingMode: BookingMode }) {
  const today = argentinaToday();
  const search = useSyncExternalStore(subscribeSearch, () => window.location.search, () => '');
  const [couponInput, setCouponCode] = useState<string | null>(null);
  const couponCode = couponInput ?? new URLSearchParams(search).get('cupon')?.slice(0, 40) ?? '';
  const refCode = new URLSearchParams(search).get('ref')?.slice(0, 100) || '';
  const [hidden, setHidden] = useState(false);
  const [offset, setOffset] = useState(0);
  const [calendars, setCalendars] = useState<RentalCalendar[]>([]);
  const [checkIn, setCheckIn] = useState(''); const [checkOut, setCheckOut] = useState('');
  const [guests, setGuests] = useState(1); const [method, setMethod] = useState<'mp' | 'cash'>('mp');
  const [availability, setAvailability] = useState<{ key: string; data: RentalAvailability } | null>(null);
  const [loading, setLoading] = useState(false); const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(''); const [calendarError, setCalendarError] = useState('');
  const [inquiry, setInquiry] = useState(false);
  const pendingRequest = useRef<{ signature?: string; request_key?: string }>({});
  const form = useRef<HTMLFormElement>(null);
  const base = rentalPath(tenantSlug, propertyId);
  const key = `${checkIn}:${checkOut}:${guests}:${couponCode}:${refCode}`;
  const data = availability?.key === key ? availability.data : null;
  const config = calendars[0]?.settings;
  const quote = data?.quote;
  const mode = data?.settings.booking_mode ?? config?.booking_mode ?? bookingMode;
  useEffect(() => {
    if (bookingMode === 'off') return;
    const controller = new AbortController();
    const months = [monthAt(today, offset), monthAt(today, offset + 1)];
    Promise.all(months.map(d => rentalApi<RentalCalendar>(`${base}/calendar?year=${d.getUTCFullYear()}&month=${d.getUTCMonth() + 1}`, { signal: controller.signal })))
      .then(values => { setCalendars(values); setCalendarError(''); }).catch(e => { if (!controller.signal.aborted) { setCalendars([]); if (e instanceof RentalApiError && [403, 404].includes(e.status)) setHidden(true); else setCalendarError(e.message); } });
    return () => controller.abort();
  }, [base, today, offset, bookingMode]);
  useEffect(() => {
    if (!checkIn || !checkOut || checkOut <= checkIn) return;
    const controller = new AbortController();
    const timeout = setTimeout(() => {
      setLoading(true); setError('');
      rentalApi<RentalAvailability>(`${base}/availability?check_in=${checkIn}&check_out=${checkOut}&guests=${guests}&coupon_code=${encodeURIComponent(couponCode)}&ref=${encodeURIComponent(refCode)}`, { signal: controller.signal })
        .then(value => setAvailability({ key, data: value })).catch(e => { if (!controller.signal.aborted) { setAvailability(null); if (e instanceof RentalApiError && [403, 404].includes(e.status)) setHidden(true); else setError(e.message); } })
        .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    }, 250);
    return () => { clearTimeout(timeout); controller.abort(); };
  }, [base, checkIn, checkOut, guests, key, couponCode, refCode]);
  function pick(day: RentalDay) {
    if (!checkIn || checkOut || day.date <= checkIn) { if (day.status === 'free') { setCheckIn(day.date); setCheckOut(''); } }
    else setCheckOut(day.date);
  }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (mode !== 'online' || !data?.available || !quote?.quote_fingerprint || submitting) return;
    setSubmitting(true); setError('');
    try {
      const values = new FormData(event.currentTarget);
      const url = new URL(window.location.href); const utm: Record<string, string> = {};
      for (const k of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term']) { const value = url.searchParams.get(k); if (value) utm[k] = value.slice(0, 200); }
      const payload = { coupon_code: couponCode || null, check_in: checkIn, check_out: checkOut, guests, guest_name: String(values.get('guest_name')).trim(), guest_whatsapp: String(values.get('guest_whatsapp')).trim(), guest_email: String(values.get('guest_email')).trim(), balance_method: method === 'cash' && config?.balance_cash_allowed ? 'cash' : 'mp', source: 'web', quote_fingerprint: quote.quote_fingerprint, utm, ref: url.searchParams.get('ref')?.slice(0, 100) || null };
      const storageKey = `rental-request:${base}`; const signature = JSON.stringify(payload);
      let previous = pendingRequest.current;
      try { previous = JSON.parse(sessionStorage.getItem(storageKey) || '{}'); } catch { /* Un dato local inválido no impide reservar. */ }
      const requestKey = previous.signature === signature && previous.request_key ? previous.request_key : crypto.randomUUID();
      pendingRequest.current = { signature, request_key: requestKey };
      try { sessionStorage.setItem(storageKey, JSON.stringify(pendingRequest.current)); } catch { /* Conserva la clave en memoria para reintentar sin duplicar. */ }
      const result = await rentalApi<RentalHold>(`${base}/holds`, { method: 'POST', body: JSON.stringify({ ...payload, request_key: requestKey, landing_token: data.landing_token }) });
      try { sessionStorage.setItem(`rental-phone:${result.code}`, payload.guest_whatsapp.slice(-4)); } catch { /* La página de retorno también permite ingresar los cuatro números. */ }
      window.location.assign(safePaymentUrl(result.init_point));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No pudimos iniciar la reserva. Reintentá.');
      const correction = e instanceof RentalApiError ? e.detail as { code?: string; quote?: RentalQuote } : null;
      if (e instanceof RentalApiError && e.status === 409 && correction?.code === 'quote_changed' && correction.quote && data) {
        // El hold ya conoce el teléfono: puede retirar el beneficio de primera estadía.
        setAvailability({ key, data: { ...data, quote: correction.quote } });
      } else if (e instanceof RentalApiError && (e.status === 409 || e.status === 403)) {
        try { const fresh = await rentalApi<RentalAvailability>(`${base}/availability?check_in=${checkIn}&check_out=${checkOut}&guests=${guests}&coupon_code=${encodeURIComponent(couponCode)}&ref=${encodeURIComponent(refCode)}`); setAvailability({ key, data: fresh }); }
        catch { setAvailability(null); }
      }
      setSubmitting(false);
    }
  }
  if (bookingMode === 'off' || mode === 'off' || hidden) return null;
  return <section id="reservar" className="mx-auto my-10 max-w-5xl scroll-mt-24 px-4 sm:px-6" aria-labelledby="rental-title">
    <div className="rounded-3xl border border-zinc-200 bg-zinc-50 p-4 text-zinc-900 shadow-sm sm:p-7 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100">
      <p className="text-xs font-semibold uppercase tracking-widest text-amber-600">Tu próxima estadía</p><h2 id="rental-title" className="mt-2 text-2xl font-semibold">{mode === 'inquiry' ? 'Consultá tu próxima estadía' : 'Elegí tus fechas y reservá'}</h2><p className="mt-2 text-sm text-zinc-600 dark:text-zinc-300">{mode === 'online' ? config ? `Pagás el ${config.deposit_pct} % de seña por Mercado Pago a la inmobiliaria. El resto, antes de entrar o al llegar según el medio que elijas.` : 'Elegí tus fechas para cotizar la estadía y la seña.' : 'Consultá estas fechas y la cotización con la inmobiliaria. Esta propiedad todavía no acepta reservas online.'}</p>
      {calendarError && <p role="alert" className="mt-4 text-sm text-red-600">{calendarError} Podés consultar sin reservar.</p>}
      {!config && !calendarError && <p role="status" className="mt-4">Cargando calendario…</p>}
      {config && <><div className="my-4 flex items-center justify-between gap-3"><button type="button" className="min-h-11 rounded-lg border px-3 text-sm disabled:opacity-40" disabled={offset === 0} onClick={() => setOffset(v => v - 1)}>Anterior</button><span className="text-xs text-zinc-500">Salida sin ocupar esa noche</span><button type="button" className="min-h-11 rounded-lg border px-3 text-sm" onClick={() => setOffset(v => v + 1)}>Siguiente</button></div>
        <div className="grid gap-5 md:grid-cols-2">{calendars.map((calendar, index) => <div key={index}><h3 className="mb-3 font-semibold first-letter:uppercase">{new Date(`${calendar.days[0].date}T12:00:00Z`).toLocaleDateString('es-AR', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</h3><div className="mb-1 grid grid-cols-7 text-center text-xs text-zinc-500">{['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'].map(d => <span key={d}>{d}</span>)}</div><div className="grid grid-cols-7 gap-1">{Array.from({ length: (new Date(`${calendar.days[0].date}T12:00:00Z`).getUTCDay() + 6) % 7 }, (_, i) => <span key={`pad${i}`} />)}{calendar.days.map(day => <button key={day.date} type="button" aria-label={`${day.date} · ${day.status === 'free' ? 'Libre' : 'Ocupado'}`} aria-pressed={day.date === checkIn || day.date === checkOut} disabled={day.date < today || (day.status !== 'free' && (!checkIn || Boolean(checkOut) || day.date <= checkIn))} onClick={() => pick(day)} className={`min-h-12 min-w-0 rounded-lg border p-1 text-center text-xs disabled:opacity-40 sm:min-h-14 ${day.date === checkIn || day.date === checkOut ? 'border-amber-500 bg-amber-400 text-zinc-950' : day.status === 'free' ? 'border-zinc-200 bg-white dark:border-zinc-700 dark:bg-zinc-900' : 'border-transparent bg-zinc-200 line-through dark:bg-zinc-800'}`}><span className="block text-sm font-medium">{Number(day.date.slice(-2))}</span>{day.status === 'free' && day.nightly_price_usd_cents != null && <span className="block text-[9px] sm:text-[10px]">USD {day.nightly_price_usd_cents / 100}</span>}</button>)}</div></div>)}</div>
        <p className="my-4 text-xs text-zinc-500">Fechas tachadas: ocupadas. Estadía mínima: {quote?.minimum_nights || config.min_nights} {(quote?.minimum_nights || config.min_nights) === 1 ? 'noche' : 'noches'}. Hasta {config.max_guests} huéspedes.</p>
        <form ref={form} className="space-y-4" onSubmit={submit}><div className="grid gap-3 sm:grid-cols-3"><label className="space-y-1 text-sm">Entrada<input className={field} type="date" min={today} required value={checkIn} onChange={e => setCheckIn(e.target.value)} /></label><label className="space-y-1 text-sm">Salida<input className={field} type="date" min={checkIn || today} required value={checkOut} onChange={e => setCheckOut(e.target.value)} /></label><label className="space-y-1 text-sm">Huéspedes<input className={field} type="number" min={1} max={config.max_guests} required value={guests} onChange={e => setGuests(Number(e.target.value))} /></label></div>
          {loading && <p role="status" className="text-sm">Cotizando tu estadía…</p>}
          {data && !data.available && <div role="status" className="rounded-xl border p-3 text-sm"><p>{data.error || 'Estas fechas no están disponibles.'}</p>{data.alternatives?.map(a => <button type="button" key={a.check_in} className="mr-3 mt-2 min-h-11 underline" onClick={() => { setCheckIn(a.check_in); setCheckOut(a.check_out); }}>{a.check_in} → {a.check_out}</button>)}</div>}
          <label className="block text-sm">¿Tenés un código de descuento?<input className={field} value={couponCode} maxLength={40} placeholder="ABCD-EF23" onChange={e => setCouponCode(e.target.value)} /></label>
          {quote?.coupon_error && <p role="alert" className="text-sm text-red-600">{quote.coupon_error}</p>}
          {quote && <div className="rounded-2xl bg-white p-4 dark:bg-zinc-900"><p className="text-xl font-semibold">{rentalMoney(quote.total_usd_cents)} <span className="text-sm font-normal">· ≈ {rentalMoney(quote.total_ars_cents, 'ARS')} al oficial de hoy</span></p><p className="mt-2 text-sm">{quote.nights} {quote.nights === 1 ? 'noche' : 'noches'} · {mode === 'online' ? 'Seña ahora' : 'Seña'}: <strong>{rentalMoney(quote.deposit_ars_cents, 'ARS')}</strong>. Saldo: {rentalMoney(quote.balance_usd_cents)} al cambio del día de pago.</p>{quote.discount_usd_cents > 0 && <p className="mt-1 text-sm">Descuento incluido: {rentalMoney(quote.discount_usd_cents)}.</p>}{quote.coupon_discount_usd_cents > 0 && <p className="mt-1 text-sm">Cupón: −{rentalMoney(quote.coupon_discount_usd_cents)}.</p>}{quote.ars_error && <p role="alert" className="mt-2 text-sm text-red-600">{quote.ars_error}</p>}</div>}
          <p className="text-sm"><strong>Cancelación:</strong> {quote?.policy_text || policies[config.cancellation_policy]} Entrada {config.check_in_time} · Salida {config.check_out_time}.</p>
          {mode === 'online' && <><div className="grid gap-3 sm:grid-cols-3"><label className="space-y-1 text-sm">Nombre completo<input name="guest_name" autoComplete="name" className={field} required minLength={2} maxLength={200} /></label><label className="space-y-1 text-sm">WhatsApp<input name="guest_whatsapp" type="tel" autoComplete="tel" className={field} required pattern="\+[1-9][0-9]{7,14}" placeholder="+5491123456789" /><span className="block text-xs text-zinc-500">Con + y código de país, sin espacios.</span></label><label className="space-y-1 text-sm">Email<input name="guest_email" type="email" autoComplete="email" className={field} required maxLength={254} /></label></div>
          <fieldset className="space-y-2 text-sm"><legend className="mb-2 font-medium">¿Cómo vas a pagar el saldo?</legend><label className="mr-5 inline-flex min-h-11 items-center gap-2"><input type="radio" name="balance_method" value="mp" checked={method === 'mp'} onChange={() => setMethod('mp')} />Mercado Pago antes de entrar</label>{config.balance_cash_allowed && <label className="inline-flex min-h-11 items-center gap-2"><input type="radio" name="balance_method" value="cash" checked={method === 'cash'} onChange={() => setMethod('cash')} />Efectivo al llegar</label>}</fieldset>
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}<button type="submit" disabled={!data?.available || !quote?.quote_fingerprint || Boolean(quote.ars_error || quote.coupon_error) || loading || submitting} className="min-h-12 w-full rounded-xl bg-amber-400 px-5 py-3 font-semibold text-zinc-950 disabled:opacity-40 sm:w-auto">{submitting ? 'Preparando tu reserva…' : 'Reservar y pagar la seña'}</button><p className="text-xs text-zinc-500">Las fechas quedan en espera de pago por 30 minutos. La reserva se confirma cuando se acredita la seña.</p></>}
        </form></>}
      <button type="button" className="mt-5 min-h-11 text-sm underline underline-offset-4" onClick={() => setInquiry(v => !v)}>{mode === 'inquiry' ? 'Consultar estas fechas' : 'Consultar sin reservar'}</button>
      {inquiry && <div className="mt-4 rounded-2xl border p-4" style={{ '--bio-primary': '#fbbf24', '--bio-primary-fg': '#18181b', '--bio-text': 'inherit', '--bio-muted': '#71717a', '--bio-border': '#a1a1aa', '--bio-bg': 'transparent', '--bio-surface': 'transparent' } as React.CSSProperties}><RentalCaptureWizard backendUrl={RENTAL_BACKEND} slug={tenantSlug} propertyId={propertyId} lang="es" pageUrl={typeof window === 'undefined' ? '' : window.location.href} /></div>}
    </div>
  </section>;
}
