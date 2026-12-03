/**
 * Herramientas del servidor MCP de búsqueda de propiedades (AE-011).
 * Lectura pública y holds temporarios: el usuario paga en Mercado Pago.
 * Universo: inmobiliarias con opt-in de indexación (AE-002); no publica datos del huésped.
 */
import { backendSsrHeaders } from '@/lib/backend';
import { createHash } from 'node:crypto';
import { rentalApi, RentalApiError, rentalPath, type RentalAvailability, type RentalHold, type RentalBooking, type RentalSettings } from '@/lib/rental-api';
import {
  type PublicProperty,
  type PublicSearchItem,
  fetchIndexableTenants,
  fetchPublicProperty,
  searchPublicProperties,
} from '@/lib/data/public-api';
import { LANDINGS_URL, linkText, portfolioUrl } from '@/lib/markdown/format';
import { buildPropertyMarkdown, summaryParts } from '@/lib/markdown/views';

export interface ToolResult {
  content: { type: 'text'; text: string }[];
  structuredContent?: Record<string, unknown>;
  isError?: boolean;
}

type Args = Record<string, unknown>;

interface ToolDefinition {
  name: string;
  title: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations: Record<string, boolean | string>;
  run: (args: Args) => Promise<ToolResult>;
}

const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

export class ToolInputError extends Error {}

function text(value: string, structured?: Record<string, unknown>): ToolResult {
  return { content: [{ type: 'text', text: value }], ...(structured ? { structuredContent: structured } : {}) };
}

function optionalString(args: Args, key: string, max = 120): string | undefined {
  const value = args[key];
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value !== 'string') throw new ToolInputError(`"${key}" debe ser texto.`);
  return value.trim().slice(0, max) || undefined;
}

function optionalNumber(args: Args, key: string, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) {
  const value = args[key];
  if (value === undefined || value === null || value === '') return undefined;
  const number = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(number) || number < min || number > max) {
    throw new ToolInputError(`"${key}" debe ser un número entre ${min} y ${max}.`);
  }
  return number;
}

function optionalBoolean(args: Args, key: string): boolean | undefined {
  const value = args[key];
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'boolean') throw new ToolInputError(`"${key}" debe ser true o false.`);
  return value;
}

function optionalEnum<T extends string>(args: Args, key: string, allowed: readonly T[]): T | undefined {
  const value = optionalString(args, key);
  if (value === undefined) return undefined;
  if (!(allowed as readonly string[]).includes(value)) {
    throw new ToolInputError(`"${key}" debe ser uno de: ${allowed.join(', ')}.`);
  }
  return value as T;
}

const OPERATIONS = ['sale', 'rent', 'rent_short_term'] as const;
const PROPERTY_TYPES = ['apartment', 'house', 'ph', 'local', 'land', 'garage', 'project'] as const;
const CURRENCIES = ['USD', 'ARS'] as const;

/** El resultado de la búsqueda tiene casi la forma de una propiedad pública. */
function asProperty(item: PublicSearchItem): PublicProperty {
  return { ...item, address: { city: item.city, street: item.street } };
}

function searchItemLine(item: PublicSearchItem): string {
  const parts = summaryParts(asProperty(item));
  if (item.apto_credito) parts.push('apto crédito');
  if (item.has_virtual_tour) parts.push('tour virtual 360°');
  return (
    `- [${linkText(item.name)}](${item.url}) — ${linkText(item.agency_name)}` +
    `${parts.length ? ` · ${parts.join(' · ')}` : ''}. Ficha en Markdown: ${item.markdown_url}`
  );
}

const searchProperties: ToolDefinition = {
  name: 'search_properties',
  title: 'Buscar propiedades',
  description:
    'Busca propiedades en venta o alquiler publicadas por inmobiliarias y desarrolladoras de ' +
    'Mar del Plata y la zona que usan ShowtimeProp. Devuelve hasta 20 resultados con precio, ' +
    'superficie, ambientes y link a la ficha. Los datos los publica cada inmobiliaria; para ' +
    'consultar o visitar, usar el contacto de la ficha (get_property). / Search real-estate ' +
    'listings (sale or rent) published by agencies in Mar del Plata, Argentina.',
  inputSchema: {
    type: 'object',
    properties: {
      q: { type: 'string', description: 'Texto libre: nombre del edificio, calle, código o palabra de la descripción.' },
      operation: { type: 'string', enum: OPERATIONS, description: 'sale = venta, rent = alquiler, rent_short_term = alquiler temporario.' },
      property_type: { type: 'string', enum: PROPERTY_TYPES, description: 'project = emprendimiento en pozo.' },
      city: { type: 'string', description: 'Ciudad o localidad, p. ej. "Mar del Plata".' },
      agency: { type: 'string', description: 'Slug de una inmobiliaria (ver list_agencies) para buscar sólo en su cartera.' },
      currency: { type: 'string', enum: CURRENCIES, description: 'Moneda de min_price/max_price. Por defecto USD.' },
      min_price: { type: 'number', minimum: 0 },
      max_price: { type: 'number', minimum: 0 },
      min_area: { type: 'number', minimum: 0, description: 'Superficie mínima en m².' },
      min_bedrooms: { type: 'integer', minimum: 0 },
      min_ambientes: { type: 'integer', minimum: 0, description: 'Ambientes mínimos (en Argentina, living + dormitorios).' },
      apto_credito: { type: 'boolean', description: 'true: sólo aptas para crédito hipotecario. false: sólo las que la inmobiliaria marcó como no aptas. Las que no tienen el dato no aparecen con ningún valor.' },
      available_from: { type: 'string', format: 'date', description: 'Entrada para buscar temporarios disponibles; usar junto a available_to.' },
      available_to: { type: 'string', format: 'date', description: 'Salida exclusiva; usar junto a available_from.' },
      limit: { type: 'integer', minimum: 1, maximum: 20, default: 10 },
      offset: { type: 'integer', minimum: 0, default: 0 },
    },
    additionalProperties: false,
  },
  annotations: { title: 'Buscar propiedades', ...READ_ONLY },
  async run(args) {
    const minPrice = optionalNumber(args, 'min_price');
    const maxPrice = optionalNumber(args, 'max_price');
    const currency = optionalEnum(args, 'currency', CURRENCIES) ?? (minPrice || maxPrice ? 'USD' : undefined);
    const limit = optionalNumber(args, 'limit', { min: 1, max: 20 }) ?? 10;
    const offset = optionalNumber(args, 'offset', { min: 0, max: 2000 }) ?? 0;
    const result = await searchPublicProperties({
      available_from: optionalString(args, 'available_from', 10),
      available_to: optionalString(args, 'available_to', 10),
      q: optionalString(args, 'q'),
      operation: optionalEnum(args, 'operation', OPERATIONS),
      property_type: optionalEnum(args, 'property_type', PROPERTY_TYPES),
      city: optionalString(args, 'city', 80),
      tenant_slug: optionalString(args, 'agency', 100),
      currency,
      min_price: minPrice,
      max_price: maxPrice,
      min_area: optionalNumber(args, 'min_area'),
      min_bedrooms: optionalNumber(args, 'min_bedrooms', { max: 20 }),
      min_ambientes: optionalNumber(args, 'min_ambientes', { max: 30 }),
      apto_credito: optionalBoolean(args, 'apto_credito'),
      limit: Math.trunc(limit),
      offset: Math.trunc(offset),
    });
    if (!result.items.length) {
      return text(
        'No hay propiedades publicadas que cumplan esos criterios. Probá ampliar el rango de precio, ' +
          'quitar filtros o buscar por ciudad.',
        { total: result.total, items: [] }
      );
    }
    const shown = `${result.offset + 1}–${result.offset + result.items.length} de ${result.total}`;
    const more =
      result.offset + result.items.length < result.total
        ? `\n\nHay más resultados: repetir con offset=${result.offset + result.items.length}.`
        : '';
    return text(
      `Resultados ${shown}:\n\n${result.items.map(searchItemLine).join('\n')}${more}`,
      { total: result.total, offset: result.offset, items: result.items }
    );
  },
};

/** Acepta una URL de ficha (con o sin .md) o agency + slug. */
function parsePropertyRef(args: Args): { tenant: string; slug: string } {
  const url = optionalString(args, 'url', 500);
  if (url) {
    let path: string;
    try {
      path = new URL(url, LANDINGS_URL).pathname;
    } catch {
      throw new ToolInputError('"url" no es una URL válida.');
    }
    const match = path.match(/^\/p\/([^/]+)\/([^/]+?)(?:\.md)?\/?$/);
    if (!match) throw new ToolInputError('"url" debe ser una ficha: https://landings.showtimeprop.com/p/{inmobiliaria}/{propiedad}');
    return { tenant: decodeURIComponent(match[1]), slug: decodeURIComponent(match[2]) };
  }
  const tenant = optionalString(args, 'agency', 100);
  const slug = optionalString(args, 'slug', 200);
  if (!tenant || !slug) throw new ToolInputError('Indicar "url", o "agency" y "slug".');
  return { tenant, slug };
}

const getProperty: ToolDefinition = {
  name: 'get_property',
  title: 'Ver ficha de una propiedad',
  description:
    'Devuelve la ficha completa de una propiedad en Markdown: precio, superficie, ambientes, ' +
    'ubicación, descripción, tour virtual, fotos y contacto de la inmobiliaria (WhatsApp, ' +
    'teléfono, email). Usar la URL que devuelve search_properties. / Full listing details.',
  inputSchema: {
    type: 'object',
    properties: {
      url: { type: 'string', description: 'URL de la ficha (la que devuelve search_properties).' },
      agency: { type: 'string', description: 'Slug de la inmobiliaria, si no se pasa url.' },
      slug: { type: 'string', description: 'Slug de la propiedad, si no se pasa url.' },
    },
    additionalProperties: false,
  },
  annotations: { title: 'Ver ficha de una propiedad', ...READ_ONLY },
  async run(args) {
    const ref = parsePropertyRef(args);
    let data = await fetchPublicProperty(ref.tenant, ref.slug);
    if (data && 'movedTo' in data) data = await fetchPublicProperty(ref.tenant, data.movedTo);
    if (!data || 'movedTo' in data || data.tenant.seo_indexing !== true) {
      return { ...text('No se encontró esa propiedad entre las publicadas para búsqueda.'), isError: true };
    }
    return text(buildPropertyMarkdown(data.tenant, data.property));
  },
};

const listAgencies: ToolDefinition = {
  name: 'list_agencies',
  title: 'Listar inmobiliarias',
  description:
    'Lista las inmobiliarias y desarrolladoras cuyas propiedades se pueden buscar con ' +
    'search_properties, con el link a su portfolio. / List the agencies whose listings are searchable.',
  inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  annotations: { title: 'Listar inmobiliarias', ...READ_ONLY },
  async run() {
    const agencies = await fetchIndexableTenants();
    if (!agencies.length) return text('Todavía no hay inmobiliarias publicadas para búsqueda.', { agencies: [] });
    const lines = agencies.map(
      (a) => `- ${linkText(a.name)} (agency: \`${a.slug}\`): ${portfolioUrl(a.slug)} — Markdown: ${portfolioUrl(a.slug)}.md`
    );
    return text(`Inmobiliarias (${agencies.length}):\n\n${lines.join('\n')}`, {
      agencies: agencies.map((a) => ({ ...a, url: portfolioUrl(a.slug) })),
    });
  },
};

const rentalFields = {
  property_id: { type: 'string', format: 'uuid', description: 'ID de la propiedad devuelto por search_properties.' },
  check_in: { type: 'string', format: 'date' }, check_out: { type: 'string', format: 'date', description: 'Salida exclusiva.' },
  guests: { type: 'integer', minimum: 1, maximum: 100 },
};
function required(args: Args, key: string, max = 254) {
  const value = args[key];
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw new ToolInputError(`Completá "${key}" con texto válido.`);
  return value.trim();
}
async function rentalRef(args: Args) {
  const id = required(args, 'property_id', 36);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) throw new ToolInputError('property_id debe ser UUID.');
  const ref = await rentalApi<{ tenant_slug: string; landing_token: string; settings: RentalSettings }>(`property/${id}`, { headers: backendSsrHeaders() });
  return { path: rentalPath(ref.tenant_slug, id), token: ref.landing_token, settings: ref.settings };
}
function rentalDates(args: Args) {
  const check_in = required(args, 'check_in', 10), check_out = required(args, 'check_out', 10);
  const guests = optionalNumber(args, 'guests', { min: 1, max: 100 });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(check_in) || !/^\d{4}-\d{2}-\d{2}$/.test(check_out) || !Number.isInteger(guests)) throw new ToolInputError('Indicá fechas YYYY-MM-DD y cantidad entera de huéspedes.');
  return { check_in, check_out, guests: guests as number };
}
async function availabilityFor(args: Args): Promise<RentalAvailability & { booking_mode: RentalSettings['booking_mode'] }> {
  const ref = await rentalRef(args), dates = rentalDates(args);
  if (ref.settings.booking_mode === 'off') return { booking_mode: 'off', available: false, quote: null, minimum_nights: 0, alternatives: [], settings: ref.settings, landing_token: ref.token };
  const data = await rentalApi<RentalAvailability>(`${ref.path}/availability?${new URLSearchParams({ check_in: dates.check_in, check_out: dates.check_out, guests: String(dates.guests), coupon_code: String(args.coupon_code || '').slice(0, 40), ref: String(args.ref || '').slice(0, 100) })}`, { headers: backendSsrHeaders() });
  return { ...data, booking_mode: data.settings.booking_mode };
}
const RENTAL_INQUIRY = 'Esta propiedad todavía no acepta reservas online. Consultá las fechas con la inmobiliaria; usá get_property para obtener su contacto.';
const checkRental: ToolDefinition = {
  name: 'check_rental_availability', title: 'Consultar disponibilidad temporaria',
  description: 'Consulta noches libres, alternativas, cotización USD/ARS, política y estadía mínima. No reserva fechas.',
  inputSchema: { type: 'object', properties: { ...rentalFields, coupon_code: { type: 'string', maxLength: 40 }, ref: { type: 'string', maxLength: 100 } }, required: Object.keys(rentalFields), additionalProperties: false }, annotations: READ_ONLY,
  async run(args) { const data = await availabilityFor(args); return text(data.booking_mode !== 'online' ? RENTAL_INQUIRY : data.available ? 'Disponible. Revisá cotización y política antes de pedir un hold.' : data.error || 'No disponible. Consultá las alternativas.', data as unknown as Record<string, unknown>); },
};
const quoteRental: ToolDefinition = {
  name: 'quote_rental', title: 'Cotizar alquiler temporario', description: 'Devuelve desglose por noche, descuento, seña, saldo, política y quote_fingerprint. Precio USD; Mercado Pago cobra ARS al cambio indicado.',
  inputSchema: checkRental.inputSchema, annotations: READ_ONLY,
  async run(args) { const data = await availabilityFor(args); return { ...text(data.booking_mode !== 'online' ? RENTAL_INQUIRY : data.quote ? 'Cotización actual. No confirma ni reserva fechas.' : data.error || 'No se pudo cotizar.', data as unknown as Record<string, unknown>), ...(!data.quote ? { isError: true } : {}) }; },
};
const requestRental: ToolDefinition = {
  name: 'request_rental_hold', title: 'Reservar fechas y obtener enlace de seña',
  description: 'Crea un hold de 30 minutos y un enlace de Mercado Pago. Mostrá SIEMPRE el enlace al usuario para que pague él. El MCP nunca paga ni confirma la reserva. Pedí nombre, WhatsApp E.164, email y elección del saldo; efectivo sólo si la propiedad lo permite. Reutilizá request_key al reintentar el mismo pedido. Si el pedido anterior ya terminó, mandá un request_key UUID nuevo para volver a intentarlo.',
  inputSchema: { type: 'object', properties: { ...rentalFields, coupon_code: { type: 'string', maxLength: 40 }, ref: { type: 'string', maxLength: 100 }, guest_name: { type: 'string', minLength: 2, maxLength: 200 }, guest_whatsapp: { type: 'string', pattern: '^\\+[1-9][0-9]{7,14}$' }, guest_email: { type: 'string', format: 'email' }, balance_method: { type: 'string', enum: ['mp', 'cash'] }, quote_fingerprint: { type: 'string', pattern: '^[a-f0-9]{64}$' }, request_key: { type: 'string', format: 'uuid', description: 'Opcional. Reutilizar para reintentos; omitir genera una clave estable a partir del pedido.' } }, required: [...Object.keys(rentalFields), 'guest_name', 'guest_whatsapp', 'guest_email', 'balance_method', 'quote_fingerprint'], additionalProperties: false },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
  async run(args) {
    const ref = await rentalRef(args), dates = rentalDates(args);
    if (ref.settings.booking_mode !== 'online') return { ...text(RENTAL_INQUIRY, { booking_mode: ref.settings.booking_mode }), isError: true };
    const body = { ...dates, coupon_code: args.coupon_code ? String(args.coupon_code).slice(0, 40) : null, ref: args.ref ? String(args.ref).slice(0, 100) : null, guest_name: required(args, 'guest_name', 200), guest_whatsapp: required(args, 'guest_whatsapp', 16), guest_email: required(args, 'guest_email'), balance_method: optionalEnum(args, 'balance_method', ['mp', 'cash']), quote_fingerprint: required(args, 'quote_fingerprint', 64), source: 'mcp' };
    if (!body.balance_method) throw new ToolInputError('Elegí balance_method: mp o cash.');
    const hash = createHash('sha256').update(JSON.stringify({ property_id: args.property_id, ...body })).digest('hex');
    const request_key = optionalString(args, 'request_key', 36) || `${hash.slice(0, 8)}-${hash.slice(8, 12)}-5${hash.slice(13, 16)}-a${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
    let result: RentalHold;
    try { result = await rentalApi<RentalHold>(`${ref.path}/holds`, { method: 'POST', body: JSON.stringify({ ...body, request_key, landing_token: ref.token }) }); }
    catch (error) {
      if (error instanceof RentalApiError && error.status === 409 && error.message.includes('Este pedido ya terminó') && !error.message.includes('request_key')) throw new ToolInputError(`${error.message} Mandá un request_key UUID nuevo para volver a intentarlo.`);
      throw error;
    }
    return text(`Mostrale este enlace al usuario para que pague la seña: ${result.init_point}\nReserva ${result.code}. Fechas en espera hasta ${result.expires_at}. Todavía no está confirmada; el MCP no paga.`, { ...result, request_key });
  },
};
const getRental: ToolDefinition = {
  name: 'get_rental_booking', title: 'Consultar estado de una reserva', description: 'Consulta el estado real con código y últimos 4 dígitos del WhatsApp. El retorno de Mercado Pago por sí solo no confirma.',
  inputSchema: { type: 'object', properties: { code: { type: 'string', minLength: 8, maxLength: 10 }, phone_last4: { type: 'string', pattern: '^[0-9]{4}$' } }, required: ['code', 'phone_last4'], additionalProperties: false }, annotations: READ_ONLY,
  async run(args) { const data = await rentalApi<RentalBooking>(`booking/${encodeURIComponent(required(args, 'code', 10))}?phone_last4=${encodeURIComponent(required(args, 'phone_last4', 4))}`); return text(`Reserva ${data.code}: ${data.status}.`, data as unknown as Record<string, unknown>); },
};

export const TOOLS: ToolDefinition[] = [searchProperties, getProperty, listAgencies, checkRental, quoteRental, requestRental, getRental];

export function toolDescriptors() {
  return TOOLS.map(({ name, title, description, inputSchema, annotations }) => ({
    name,
    title,
    description,
    inputSchema,
    annotations,
  }));
}
