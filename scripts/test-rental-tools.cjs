/* Handlers MCP reales, HTTP simulado; no se cobra ni se envía nada. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const cache = new Map();
function load(file) {
  const absolute = path.resolve(__dirname, '..', file);
  if (cache.has(absolute)) return cache.get(absolute).exports;
  const mod = { exports: {} }; cache.set(absolute, mod);
  const code = ts.transpileModule(fs.readFileSync(absolute, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const req = name => name.startsWith('@/') ? load('src/' + name.slice(2) + '.ts') : name.startsWith('.') ? load(path.relative(path.resolve(__dirname, '..'), path.resolve(path.dirname(absolute), name + '.ts'))) : require(name);
  new Function('require', 'module', 'exports', code)(req, mod, mod.exports);
  return mod.exports;
}
const { safePaymentUrl } = load('src/lib/rental-api.ts');
const { handleMessage } = load('src/lib/mcp/protocol.ts');
const { propertiesOpenApi } = load('src/lib/discovery/properties-openapi.ts');
const { isShortTermRental, buildPropertyStructuredData } = load('src/lib/seo/property-structured-data.ts');
const id = '11111111-1111-4111-8111-111111111111';
const dates = { property_id: id, check_in: '2027-01-01', check_out: '2027-01-04', guests: 2 };
const calls = [];
let forcedStatus = 200;
let bookingMode = 'online';
let finished = false;
global.fetch = async (url, options = {}) => {
  calls.push({ url, options });
  if (forcedStatus !== 200) return new Response(JSON.stringify({ detail: 'Cambió la cotización.' }), { status: forcedStatus });
  let value;
  if (url.includes('/property/')) value = { tenant_slug: 'local', landing_token: 'token-fixture', settings: { booking_mode: bookingMode } };
  else if (url.includes('/availability?')) value = { settings: { booking_mode: bookingMode }, available: true, minimum_nights: 2, quote: { total_usd_cents: 54000, total_ars_cents: 84780000, deposit_ars_cents: 42390000, balance_usd_cents: 27000, quote_fingerprint: 'a'.repeat(64), nightly_prices_usd_cents: [18000, 18000, 18000], policy_text: 'Política de prueba.' }, alternatives: [] };
  else if (url.endsWith('/holds') && finished) return new Response(JSON.stringify({ detail: 'Este pedido ya terminó.' }), { status: 409 });
  else if (url.endsWith('/holds')) value = { code: 'ABCDEFGH', init_point: 'https://www.mercadopago.com.ar/checkout/v1/redirect?pref_id=fixture', expires_at: '2027-01-01T12:30:00Z' };
  else if (url.includes('/booking/')) value = { code: 'ABCDEFGH', status: 'hold', balance_method: 'mp' };
  else value = { items: [], total: 0, offset: 0, limit: 10 };
  return new Response(JSON.stringify(value));
};
function call(name, args) { return handleMessage({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }); }

test('las cuatro tools consultan cotización, crean hold y leen estado sin pagar', async () => {
  for (const name of ['check_rental_availability', 'quote_rental']) {
    const r = await call(name, dates); assert.equal(r.result.structuredContent.quote.total_usd_cents, 54000);
  }
  const args = { ...dates, guest_name: 'Ana Pérez', guest_whatsapp: '+5491112345678', guest_email: 'ana@example.test', balance_method: 'cash', quote_fingerprint: 'a'.repeat(64) };
  let r = await call('request_rental_hold', args); assert.match(r.result.content[0].text, /Mostrale este enlace al usuario/);
  assert.match(r.result.content[0].text, /Todavía no está confirmada/);
  const firstKey = r.result.structuredContent.request_key;
  r = await call('request_rental_hold', args); assert.equal(r.result.structuredContent.request_key, firstKey);
  const requests = calls.filter(c => c.url.endsWith('/holds'));
  assert.equal(requests.length, 2);
  const sent = JSON.parse(requests[0].options.body);
  assert.equal(sent.balance_method, 'cash'); assert.equal(sent.source, 'mcp'); assert.equal(sent.landing_token, 'token-fixture'); assert.equal(sent.quote_fingerprint, args.quote_fingerprint);
  assert.equal((await call('get_rental_booking', { code: 'ABCDEFGH', phone_last4: '5678' })).result.structuredContent.status, 'hold');
  assert(calls.filter(c => c.url.includes('/api/public/rentals/')).every(c => c.options.cache === 'no-store'));
  assert(!calls.some(c => /\/payments\b|\/refunds\b/.test(c.url)));
});
test('errores del backend son errores de tool y no una reserva inventada', async () => {
  forcedStatus = 409;
  try { const r = await call('quote_rental', dates); assert.equal(r.result.isError, true); assert.match(r.result.content[0].text, /Cambió la cotización/); }
  finally { forcedStatus = 200; }
  const r = await call('request_rental_hold', dates); assert.equal(r.result.isError, true);
});
test('search_properties transmite fechas y conserva filtros', async () => {
  await call('search_properties', { operation: 'rent_short_term', available_from: '2027-01-01', available_to: '2027-01-04' });
  assert.equal(calls.at(-1).options.cache, 'no-store');
  assert.match(calls.at(-1).url, /available_from=2027-01-01/); assert.match(calls.at(-1).url, /available_to=2027-01-04/);
});
test('descriptores: sólo pedir hold escribe; se declara consentimiento de pago humano', async () => {
  const list = await handleMessage({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
  const hold = list.result.tools.find(t => t.name === 'request_rental_hold');
  assert.equal(hold.annotations.readOnlyHint, false); assert.equal(hold.annotations.idempotentHint, true);
  assert(hold.inputSchema.required.includes('balance_method'));
  assert.match(hold.description, /El MCP nunca paga/);
  assert.equal(list.result.tools.length, 7);
});
test('temporario: operación explícita o enabled; both solo no alcanza; schema sin inventar precio', () => {
  assert(isShortTermRental({ operation_type: 'rent_short_term' })); assert(isShortTermRental({ operation_type: 'both', rental_settings: { enabled: true } })); assert(!isShortTermRental({ operation_type: 'both' }));
  const graph = buildPropertyStructuredData({ property: { name: 'Casa', operation_type: 'rent_short_term', rental_settings: { booking_mode: 'online', nightly_price_usd: 180, check_in_time: '15:00', check_out_time: '10:00' } }, tenant: { name: 'Agencia' }, canonicalUrl: 'https://example.test/p/local/casa', portfolioUrl: 'https://example.test/p/local' })['@graph'];
  const lodging = graph.find(x => x['@type'] === 'LodgingBusiness'); assert.equal(lodging.containsPlace['@type'], 'Accommodation'); assert.equal(lodging.priceRange, 'USD 180 por noche'); assert.equal(lodging.potentialAction['@type'], 'ReserveAction'); assert.equal(lodging.checkinTime, '15:00');
});
test('OpenAPI: rutas, parámetros, medios de pago y token requeridos coherentes', () => {
  assert.equal(propertiesOpenApi.openapi, '3.1.0');
  const ids = new Set();
  for (const [route, item] of Object.entries(propertiesOpenApi.paths)) {
    for (const verb of ['get', 'post']) {
      const op = item[verb]; if (!op) continue;
      assert(!ids.has(op.operationId)); ids.add(op.operationId);
      assert(op.responses && Object.keys(op.responses).length);
      for (const name of route.matchAll(/\{([^}]+)\}/g)) assert(op.parameters.some(p => p.name === name[1] && p.in === 'path' && p.required));
      if (route.includes('/holds')) { const schema = op.requestBody.content['application/json'].schema; for (const name of ['landing_token', 'request_key', 'balance_method']) assert(schema.required.includes(name)); assert.deepEqual(schema.properties.balance_method.enum, ['mp', 'cash']); }
    }
  }
});

test('sólo redirige a Mercado Pago, incluido sandbox; rechaza URLs ajenas', () => {
  assert.match(safePaymentUrl('https://sandbox.mercadopago.com.ar/checkout/v1/redirect?pref_id=mock'), /sandbox.mercadopago/);
  assert.throws(() => safePaymentUrl('javascript:alert(1)'));
  assert.throws(() => safePaymentUrl('https://mercadopago.com.ar.evil.test/checkout'));
});

test('una caída de red devuelve un error claro en español y no confirma', async () => {
  const previous = global.fetch; global.fetch = async () => { throw new TypeError('network unavailable'); };
  try { const result = await call('quote_rental', dates); assert.equal(result.result.isError, true); assert.match(result.result.content[0].text, /No pudimos conectar con las reservas/); }
  finally { global.fetch = previous; }
});


test('MCP agrega SSR key sólo a lecturas de propiedad/disponibilidad, no a holds ni estado', async () => {
  process.env.LANDINGS_SSR_KEY = 'fixture-ssr-key'; calls.length = 0;
  try {
    await call('check_rental_availability', dates);
    await call('request_rental_hold', { ...dates, guest_name: 'Ana', guest_whatsapp: '+5491112345678', guest_email: 'ana@example.test', balance_method: 'mp', quote_fingerprint: 'a'.repeat(64) });
    await call('get_rental_booking', { code: 'ABCDEFGH', phone_last4: '5678' });
    for (const c of calls) {
      const header = new Headers(c.options.headers).get('X-Landings-SSR-Key');
      if (c.url.includes('/property/') || c.url.includes('/availability?')) assert.equal(header, 'fixture-ssr-key');
      else assert.equal(header, null);
    }
  } finally { delete process.env.LANDINGS_SSR_KEY; }
});
test('MCP informa modo off/inquiry y deriva a get_property sin intentar holds', async () => {
  for (const mode of ['off', 'inquiry']) {
    bookingMode = mode; calls.length = 0;
    try {
      for (const tool of ['check_rental_availability', 'quote_rental']) { const r = await call(tool, dates); assert.equal(r.result.structuredContent.booking_mode, mode); assert.match(r.result.content[0].text, /get_property/); }
      const r = await call('request_rental_hold', dates); assert.equal(r.result.isError, true); assert.match(r.result.content[0].text, /no acepta reservas online/);
      assert(!calls.some(c => c.url.endsWith('/holds')));
    } finally { bookingMode = 'online'; }
  }
});
test('un hold terminado pide UUID nuevo, sin reintentar automáticamente', async () => {
  finished = true;
  try { const r = await call('request_rental_hold', { ...dates, guest_name: 'Ana', guest_whatsapp: '+5491112345678', guest_email: 'ana@example.test', balance_method: 'mp', quote_fingerprint: 'a'.repeat(64) }); assert.equal(r.result.isError, true); assert.match(r.result.content[0].text, /request_key UUID nuevo/); }
  finally { finished = false; }
});
test('retorno usa el resultado real sobre el parámetro; fechas argentinas', () => {
  const { rentalReturnTitle, rentalDate } = load('src/lib/rental-api.ts');
  assert.equal(rentalReturnTitle('hold', 'failure'), 'El pago no se completó');
  assert.equal(rentalReturnTitle('hold', 'pending'), 'Mercado Pago está procesando tu pago');
  assert.equal(rentalReturnTitle('confirmed', 'failure'), 'Tu reserva está confirmada');
  assert.equal(rentalReturnTitle('confirmed', 'pending'), 'Tu reserva está confirmada');
  assert.equal(rentalDate('2026-12-01'), '01/12/2026');
});

test('Schema.org no ofrece ReserveAction si la reserva online está apagada', () => {
  for (const mode of ['off', 'inquiry']) {
    const graph = buildPropertyStructuredData({ property: { name: 'Casa', operation_type: 'rent_short_term', rental_settings: { booking_mode: mode } }, tenant: { name: 'Agencia' }, canonicalUrl: 'https://example.test/p/local/casa', portfolioUrl: 'https://example.test/p/local' })['@graph'];
    assert.equal(graph.find(x => x['@type'] === 'LodgingBusiness').potentialAction, undefined);
  }
});

test('AT-019: cupón y ref opcionales viajan en quote/hold y cambian la idempotencia', async () => {
  calls.length = 0;
  await call('quote_rental', { ...dates, coupon_code: 'ABCD-EF23', ref: 'opaque-ref' });
  const url = new URL(calls.find(c => c.url.includes('/availability?')).url);
  assert.equal(url.searchParams.get('coupon_code'), 'ABCD-EF23');
  assert.equal(url.searchParams.get('ref'), 'opaque-ref');
  const args = { ...dates, guest_name: 'Ana', guest_whatsapp: '+5491112345678', guest_email: 'ana@example.test', balance_method: 'mp', quote_fingerprint: 'a'.repeat(64), coupon_code: 'ABCD-EF23', ref: 'opaque-ref' };
  const first = await call('request_rental_hold', args);
  const second = await call('request_rental_hold', { ...args, coupon_code: 'WXYZ-2345' });
  assert.notEqual(first.result.structuredContent.request_key, second.result.structuredContent.request_key);
  const body = JSON.parse(calls.filter(c => c.url.endsWith('/holds'))[0].options.body);
  assert.equal(body.coupon_code, 'ABCD-EF23'); assert.equal(body.ref, 'opaque-ref');
});
