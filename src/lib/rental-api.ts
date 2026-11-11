/** Consultas de reserva sin caché: nunca reutilizar disponibilidad ni estados de pago. */
export const RENTAL_BACKEND = process.env.NEXT_PUBLIC_BACKEND_URL || 'https://agent.showtimeprop.com';
export type BookingMode = 'off' | 'inquiry' | 'online';
export type RentalSettings = { booking_mode: BookingMode; deposit_pct: number; enabled: boolean; nightly_price_usd: number | null; min_nights: number; max_guests: number; balance_cash_allowed: boolean; cancellation_policy: string; check_in_time: string; check_out_time: string };
export type RentalDay = { date: string; status: 'free' | 'occupied'; nightly_price_usd_cents: number | null };
export type RentalCalendar = { days: RentalDay[]; settings: RentalSettings; landing_token: string };
export type RentalQuote = { coupon_code: string | null; coupon_kind: string | null; coupon_discount_usd_cents: number; coupon_error: string | null; check_in: string; check_out: string; guests: number; nights: number; minimum_nights: number; nightly_prices_usd_cents: number[]; subtotal_usd_cents: number; discount_usd_cents: number; total_usd_cents: number; total_ars_cents: number | null; deposit_usd_cents: number; deposit_ars_cents: number | null; balance_usd_cents: number; balance_ars_cents: number | null; quote_fingerprint: string | null; ars_error: string | null; policy_text: string };
export type RentalAvailability = { available: boolean; quote: RentalQuote | null; error?: string; minimum_nights: number; alternatives: { check_in: string; check_out: string }[]; settings: RentalSettings; landing_token: string };
export type RentalHold = { code: string; init_point: string; expires_at: string; deposit_ars_cents: number; total_usd_cents: number; policy_text: string };
export type RentalBooking = { payment_url: string | null; code: string; status: string; payment_status: string; property_name: string; check_in: string; check_out: string; guests: number; total_usd_cents: number; deposit_ars_cents: number; policy_text: string; balance_method: 'mp' | 'cash'; expires_at: string };
export class RentalApiError extends Error {
  constructor(readonly status: number, readonly detail: unknown) {
    const d = detail as { message?: string };
    super(typeof detail === 'string' ? detail : d?.message || 'No pudimos consultar la reserva. Reintentá en un momento.');
  }
}
export async function rentalApi<T>(path: string, options: RequestInit = {}): Promise<T> {
  let response: Response;
  try { response = await fetch(`${RENTAL_BACKEND}/api/public/rentals/${path}`, { ...options, cache: 'no-store', headers: { 'Content-Type': 'application/json', ...options.headers } }); }
  catch (error) { if (options.signal?.aborted) throw error; throw new RentalApiError(503, 'No pudimos conectar con las reservas. Reintentá en un momento.'); }
  let payload;
  try { payload = await response.json(); } catch { throw new RentalApiError(502, 'No pudimos consultar la reserva. Reintentá en un momento.'); }
  if (!response.ok) throw new RentalApiError(response.status, payload.detail);
  return payload as T;
}
export function rentalPath(tenant: string, id: string) { return `${encodeURIComponent(tenant)}/${encodeURIComponent(id)}`; }
export function rentalMoney(cents: number | null | undefined, currency = 'USD') { return cents == null ? 'A cotizar' : new Intl.NumberFormat('es-AR', { style: 'currency', currency, currencyDisplay: 'code' }).format(cents / 100); }
export function argentinaToday() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }
export function safePaymentUrl(value: string): string {
  const url = new URL(value);
  if (url.protocol !== 'https:' || !['www.mercadopago.com.ar', 'www.mercadopago.com', 'sandbox.mercadopago.com.ar', 'sandbox.mercadopago.com', 'sandbox.www.mercadopago.com.ar', 'sandbox.www.mercadopago.com'].includes(url.hostname) || url.username || url.password) throw new Error('El enlace de pago no es válido. Consultá a la inmobiliaria.');
  return url.href;
}

export function rentalDate(value: string) { const [year, month, day] = value.split('-'); return `${day}/${month}/${year}`; }
export function rentalReturnTitle(status: string, payment?: string) {
  if (status === 'confirmed') return 'Tu reserva está confirmada';
  if (status === 'completed') return 'Tu estadía finalizó';
  if (status === 'cancelled') return 'La reserva está cancelada o venció el plazo de pago';
  if (status === 'hold' && payment === 'failure') return 'El pago no se completó';
  if (status === 'hold' && payment === 'pending') return 'Mercado Pago está procesando tu pago';
  return status === 'hold' ? 'Estamos verificando el pago de tu seña' : 'Estado de tu reserva';
}
