import { PUBLIC_PROPERTIES_API } from './catalog';

function query(name: string, schema: Record<string, unknown>, description: string, required = false) {
  return { name, in: 'query', required, description, schema };
}
const tenantSlug = query('tenant_slug', { type: 'string' }, 'Slug de la inmobiliaria.', true);
const referral = query('ref', { type: 'string' }, 'Código opcional que personaliza el contacto; omitir al citar URLs canónicas.');
const errors = {
  '422': { description: 'Parámetros inválidos.' },
  '429': { description: 'Límite de consultas alcanzado; reintentar más tarde.' },
  '500': { description: 'Error temporal; no significa que la propiedad no exista.' },
};
const object = { type: 'object', additionalProperties: true };
function jsonResponse(description: string, schema: Record<string, unknown>) {
  return { description, content: { 'application/json': { schema } } };
}

const rentalServer = [{ url: 'https://agent.showtimeprop.com/api/public/rentals' }];
const rentalPathParams = [
  { name: 'tenant_slug', in: 'path', required: true, schema: { type: 'string' } },
  { name: 'property_id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } },
];
const rentalDates = [query('check_in', { type: 'string', format: 'date' }, 'Fecha local de entrada.', true), query('check_out', { type: 'string', format: 'date' }, 'Salida exclusiva.', true), query('guests', { type: 'integer', minimum: 1, maximum: 100 }, 'Cantidad de huéspedes.', true)];
const rentalResponses = { '404': { description: 'Propiedad o reserva no encontrada.' }, '403': { description: 'Temporario no habilitado o token vencido.' }, ...errors };
const rentalPaths = {
  '/property/{property_id}': { servers: rentalServer, get: { operationId: 'resolveRentalProperty', summary: 'Resolver UUID de una propiedad temporaria indexable.', parameters: [rentalPathParams[1]], responses: { '200': jsonResponse('tenant_slug, settings públicas con booking_mode y deposit_pct, y landing_token firmado (30 minutos).', object), ...rentalResponses } } },
  '/{tenant_slug}/{property_id}/availability': { servers: rentalServer, get: { operationId: 'checkRentalAvailability', summary: 'Consultar disponibilidad, alternativas y cotización en centavos USD/ARS.', parameters: [...rentalPathParams, ...rentalDates, { name: 'coupon_code', in: 'query', schema: { type: 'string', maxLength: 40 } }, { name: 'ref', in: 'query', schema: { type: 'string', maxLength: 100 } }], responses: { '200': jsonResponse('available, quote, minimum_nights, alternatives y settings; sin datos del huésped ni origen de ocupaciones.', object), ...rentalResponses } } },
  '/{tenant_slug}/{property_id}/calendar': { servers: rentalServer, get: { operationId: 'getRentalCalendar', summary: 'Días libres/ocupados y precio por noche.', parameters: [...rentalPathParams, query('year', { type: 'integer', minimum: 2000, maximum: 2100 }, 'Año.', true), query('month', { type: 'integer', minimum: 1, maximum: 12 }, 'Mes.', true)], responses: { '200': jsonResponse('days, settings con booking_mode y deposit_pct, y landing_token firmado para el formulario.', object), ...rentalResponses } } },
  '/{tenant_slug}/{property_id}/holds': { servers: rentalServer, post: {
    operationId: 'requestRentalHold', summary: 'Crear hold de 30 minutos y enlace de seña. El usuario debe pagar; la API no paga.', parameters: rentalPathParams,
    requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', additionalProperties: false,
      required: ['check_in', 'check_out', 'guests', 'guest_name', 'guest_whatsapp', 'guest_email', 'balance_method', 'quote_fingerprint', 'request_key', 'landing_token'],
      properties: { coupon_code: { type: ['string', 'null'], maxLength: 40 }, check_in: { type: 'string', format: 'date' }, check_out: { type: 'string', format: 'date' }, guests: { type: 'integer', minimum: 1, maximum: 100 }, guest_name: { type: 'string', minLength: 2, maxLength: 200 }, guest_whatsapp: { type: 'string', pattern: '^\\+[1-9][0-9]{7,14}$' }, guest_email: { type: 'string', format: 'email', maxLength: 254 }, balance_method: { type: 'string', enum: ['mp', 'cash'], description: 'cash sólo si settings.balance_cash_allowed.' }, quote_fingerprint: { type: 'string', pattern: '^[a-f0-9]{64}$' }, request_key: { type: 'string', format: 'uuid', description: 'Reutilizar el mismo UUID al reintentar los mismos datos.' }, landing_token: { type: 'string', description: 'Obtener de calendar o property; firmado, vence a los 30 minutos.' }, source: { type: 'string', enum: ['web', 'mcp'], default: 'web' }, utm: { type: 'object', maxProperties: 8, additionalProperties: { type: 'string', maxLength: 200 } }, ref: { type: ['string', 'null'], maxLength: 100 } },
    } } } },
    responses: { ...rentalResponses, '201': jsonResponse('code, init_point, expires_at, deposit_ars, total_usd, policy_text y montos canónicos en centavos. No confirma la reserva.', object), '409': { description: 'Cambió la cotización, las fechas se ocuparon o request_key fue reutilizado con otros datos.' }, '429': { description: 'Rate limit por IP o 3 holds vigentes por teléfono y tenant.' } },
  } },
  '/booking/{code}': { servers: rentalServer, get: { operationId: 'getRentalBooking', summary: 'Estado actual de la reserva; nunca confiar en parámetros del retorno de Mercado Pago.', parameters: [{ name: 'code', in: 'path', required: true, schema: { type: 'string', minLength: 8, maxLength: 10 } }, query('phone_last4', { type: 'string', pattern: '^[0-9]{4}$' }, 'Últimos cuatro números del WhatsApp.', true)], responses: { '200': jsonResponse('Estado, fechas, importes, política y payment_url (sólo hold vigente con seña pendiente), sin nombre, teléfono ni email del huésped.', object), ...rentalResponses } } },
};

/** Contrato mínimo escrito a mano: lectura de propiedades y reserva pública temporaria. */
export const propertiesOpenApi = {
  openapi: '3.1.0',
  info: {
    title: 'ShowtimeProp — propiedades públicas', version: '1.1.0',
    description: 'Búsqueda entre inmobiliarias con indexación activada y lectura de fichas/portfolios públicos. Sin sesión. Los holds temporarios exigen token firmado del formulario, elección del saldo e idempotencia.',
  },
  servers: [{ url: PUBLIC_PROPERTIES_API }],
  security: [],
  paths: {
    ...rentalPaths,
    '/search': {
      get: {
        operationId: 'searchPublicProperties', summary: 'Buscar propiedades de inmobiliarias con opt-in.',
        description: 'GET ' + PUBLIC_PROPERTIES_API + '/search. Sin inmobiliarias indexables devuelve items vacío.',
        parameters: [
          query('available_from', { type: 'string', format: 'date' }, 'Entrada para temporarios; usar junto a available_to.'),
          query('available_to', { type: 'string', format: 'date' }, 'Salida exclusiva para temporarios; usar junto a available_from.'),
          query('q', { type: 'string', maxLength: 120 }, 'Texto libre: nombre, descripción o código.'),
          query('operation', { type: 'string', enum: ['sale', 'rent', 'rent_short_term'] }, 'Venta, alquiler o alquiler temporario.'),
          query('property_type', { type: 'string', maxLength: 40 }, 'apartment, house, ph, local, land, garage o project.'),
          query('city', { type: 'string', maxLength: 80 }, 'Ciudad o localidad.'),
          query('tenant_slug', { type: 'string', maxLength: 100 }, 'Limitar a una inmobiliaria indexable.'),
          query('currency', { type: 'string', maxLength: 3 }, 'Moneda de min_price/max_price, por ejemplo USD o ARS; indicar al filtrar precios.'),
          query('min_price', { type: 'number', exclusiveMinimum: 0 }, 'Precio mínimo.'),
          query('max_price', { type: 'number', exclusiveMinimum: 0 }, 'Precio máximo.'),
          query('min_area', { type: 'number', exclusiveMinimum: 0 }, 'Superficie mínima en m².'),
          query('min_bedrooms', { type: 'integer', minimum: 0, maximum: 20 }, 'Dormitorios mínimos.'),
          query('min_ambientes', { type: 'integer', minimum: 0, maximum: 30 }, 'Ambientes mínimos.'),
          query('apto_credito', { type: 'boolean' }, 'Filtrar por el valor publicado de apto crédito. Las propiedades sin ese dato no coinciden ni con true ni con false.'),
          query('limit', { type: 'integer', minimum: 1, maximum: 20, default: 10 }, 'Resultados por página.'),
          query('offset', { type: 'integer', minimum: 0, maximum: 2000, default: 0 }, 'Desplazamiento para paginar.'),
        ],
        responses: {
          '200': jsonResponse('Resultados públicos, con enlaces a HTML y Markdown.', {
            type: 'object', required: ['total', 'offset', 'limit', 'items'],
            properties: {
              total: { type: 'integer' }, offset: { type: 'integer' }, limit: { type: 'integer' },
              items: { type: 'array', items: {
                type: 'object', required: ['id', 'name', 'url', 'markdown_url', 'agency_slug', 'agency_name'],
                properties: {
                  id: { type: 'string' }, name: { type: 'string' },
                  url: { type: 'string', format: 'uri' }, markdown_url: { type: 'string', format: 'uri' },
                  agency_slug: { type: 'string' }, agency_name: { type: 'string' },
                }, additionalProperties: true,
              } },
            },
          }), ...errors,
        },
      },
    },
    '/by-slug': {
      get: {
        operationId: 'getPublicProperty', summary: 'Leer una ficha pública por inmobiliaria y slug o UUID.',
        parameters: [tenantSlug, query('property_slug', { type: 'string' }, 'Slug SEO o UUID de la propiedad.', true), referral],
        responses: {
          '200': jsonResponse('Inmobiliaria y ficha; se omiten o son null los datos no disponibles.', {
            type: 'object', required: ['tenant', 'property'], properties: { tenant: object, property: object },
          }),
          '301': { description: 'Slug renombrado: Location apunta a la ficha HTML canónica.', headers: { Location: { schema: { type: 'string', format: 'uri' } } } },
          '404': { description: 'Inmobiliaria o propiedad no encontrada.' }, ...errors,
        },
      },
    },
    '/portfolio': {
      get: {
        operationId: 'getPublicPortfolio', summary: 'Leer el portfolio público de una inmobiliaria, sin exigir opt-in.',
        parameters: [tenantSlug, referral],
        responses: {
          '200': jsonResponse('Inmobiliaria y propiedades públicas.', {
            type: 'object', required: ['tenant', 'properties'],
            properties: { tenant: object, properties: { type: 'array', items: object } },
          }),
          '404': { description: 'Inmobiliaria no encontrada.' }, ...errors,
        },
      },
    },
  },
};
