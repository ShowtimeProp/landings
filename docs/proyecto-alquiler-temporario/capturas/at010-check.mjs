/* Aplicación real + PostgreSQL local; MP y mensajería simulados en el fixture. */
import { chromium } from '/srv/.agent-tools/playwright/node_modules/playwright/index.mjs';
import { expect } from '/srv/.agent-tools/playwright/node_modules/playwright/test.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const base = process.env.AT010_LANDINGS_URL || 'http://127.0.0.1:34026';
const api = 'http://127.0.0.1:34025';
const out = path.dirname(fileURLToPath(import.meta.url));
const browser = await chromium.launch({ args: ['--no-sandbox'] });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1080 }, locale: 'es-AR', colorScheme: 'light' });
  const page = await context.newPage(); const errors = []; const holdRequests = [];
  let result; let firstCode; let expectedQuoteConflict = false; let expectedReadDenied = false;
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.hostname === '127.0.0.1') {
      if (url.pathname.endsWith('/holds') && route.request().method() === 'POST') {
        const upstream = await route.fetch(); const payload = await upstream.json();
        if (upstream.status() === 201) result = payload;
        return route.fulfill({ response: upstream, json: payload });
      }
      return route.continue();
    }
    if (url.hostname.endsWith('mercadopago.com.ar') && route.request().isNavigationRequest()) return route.fulfill({ status: 200, contentType: 'text/html', body: '<h1>Mercado Pago simulado</h1>' });
    return route.fulfill({ status: 200, body: '' });
  });
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !(expectedQuoteConflict && m.text().includes('409 (Conflict)')) && !(expectedReadDenied && /40[34]/.test(m.text()))) errors.push(m.text()); });
  page.on('request', r => { if (r.url().endsWith('/holds') && r.method() === 'POST') holdRequests.push(JSON.parse(r.postData())); });
  page.on('response', r => { if (r.status() >= 500) errors.push(`${r.status()} ${r.url()}`); });
  async function screen(name, locator) {
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBeTruthy();
    await locator.screenshot({ path: path.join(out, name), style: 'header { visibility: hidden !important; }' });
  }
  await expect.poll(async () => { try { return (await context.request.get(`${api}/api/public/rentals/prueba-local/11111111-1111-4111-8111-111111111113/calendar?year=2026&month=12`)).status(); } catch { return 0; } }, { timeout: 60000 }).toBe(200);
  const url = `${base}/p/prueba-local/11111111-1111-4111-8111-111111111113`;
  const runId = Date.now();
  await page.goto(`${url}?ref=fixture-online-${runId}`, { waitUntil: 'networkidle', timeout: 120000 });
  const widget = page.locator('#reservar');
  const contrast = await widget.locator(':scope > div').evaluate(node => {
    const style = getComputedStyle(node);
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1; const ctx = canvas.getContext('2d');
    const luminance = value => { ctx.fillStyle = value; ctx.fillRect(0, 0, 1, 1); const channels = Array.from(ctx.getImageData(0, 0, 1, 1).data).slice(0, 3).map(v => v / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722; };
    const foreground = luminance(style.color), background = luminance(style.backgroundColor);
    return (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05);
  });
  expect(contrast).toBeGreaterThanOrEqual(4.5);
  await expect(widget.getByRole('heading', { name: 'Elegí tus fechas y reservá' })).toBeVisible();
  await expect(widget.getByText('Estadía mínima:', { exact: false })).toBeVisible();
  const now = new Date(); const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 10));
  const start = next.toISOString().slice(0, 10); next.setUTCDate(13); const end = next.toISOString().slice(0, 10);
  await widget.getByLabel('Entrada', { exact: true }).fill(start); await widget.getByLabel('Salida', { exact: true }).fill(end); await widget.getByLabel('Huéspedes', { exact: true }).fill('2');
  await expect(widget.getByText(/Seña ahora:/)).toBeVisible();
  await expect(widget.getByRole('radio', { name: 'Mercado Pago antes de entrar' })).toBeChecked();
  await screen('at010-widget-desktop.png', widget);
  await page.setViewportSize({ width: 390, height: 844 }); await screen('at010-widget-mobile.png', widget); await page.setViewportSize({ width: 1440, height: 1080 });
  // La consulta no crea holds y usa el wizard existente con el endpoint de consultas.
  await widget.getByRole('button', { name: 'Consultar sin reservar' }).click();
  const wizard = widget.locator('div.w-full.py-1');
  await wizard.getByPlaceholder('Tu nombre completo').fill('Ana de prueba'); await wizard.getByPlaceholder('tu@email.com').fill('ana@example.com'); await wizard.getByPlaceholder('+54 9 ...').fill('+5491187654321');
  await wizard.getByRole('button', { name: 'Siguiente' }).click(); await wizard.getByRole('button', { name: 'Alquiler vacacional o temporal', exact: true }).click(); await wizard.getByRole('button', { name: 'Siguiente' }).click();
  await wizard.locator('input[type=date]').nth(0).fill(start); await wizard.locator('input[type=date]').nth(1).fill(end); await wizard.getByRole('button', { name: 'Vacaciones / Turismo' }).click();
  const inquiry = page.waitForResponse(r => r.url().endsWith('/api/properties/public/contact-email'));
  await wizard.getByRole('button', { name: 'Enviar', exact: true }).click(); expect((await inquiry).status()).toBe(200); await expect(wizard.getByRole('heading', { name: '¡Gracias!' })).toBeVisible(); expect(holdRequests.length).toBe(0);
  await widget.getByRole('button', { name: 'Consultar sin reservar' }).click();
  await widget.getByLabel('Nombre completo', { exact: true }).fill('Ana de prueba'); await widget.getByLabel(/^WhatsApp/).fill('+5491187654321'); await widget.getByLabel('Email', { exact: true }).fill('ana@example.com');
  expectedQuoteConflict = true;
  await context.request.post(`${api}/__fixture/fx`);
  await widget.getByRole('button', { name: 'Reservar y pagar la seña' }).click();
  await expect(widget.getByRole('alert')).toHaveText(/Cambió la cotización/);
  await expect(widget.getByText(/al oficial de hoy/)).toContainText(/561.000/);
  await expect(widget.getByRole('button', { name: 'Reservar y pagar la seña' })).toBeEnabled();
  expectedQuoteConflict = false;
  const paidLink = page.waitForURL(/mercadopago\.com\.ar/);
  await widget.getByRole('button', { name: 'Reservar y pagar la seña' }).click(); await paidLink;
  firstCode = result.code;
  expect(result.code).toBeTruthy(); expect(holdRequests[0].balance_method).toBe('mp');
  expect(holdRequests[0].quote_fingerprint).toHaveLength(64); expect(holdRequests[0].landing_token).toBeTruthy();
  await page.goto(`${base}/reserva/${result.code}?payment=success&status=approved`, { waitUntil: 'networkidle' });
  await expect(page.getByRole('heading', { name: 'Estamos verificando el pago de tu seña' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Tu reserva está confirmada' })).toHaveCount(0);
  await screen('at010-retorno-desktop.png', page.locator('main'));
  await page.setViewportSize({ width: 390, height: 844 }); await screen('at010-retorno-mobile.png', page.locator('main'));
  const status = await context.request.get(`${api}/api/public/rentals/booking/${result.code}?phone_last4=4321`); expect((await status.json()).status).toBe('hold');
  const wrong = await context.request.get(`${api}/api/public/rentals/booking/${result.code}?phone_last4=0000`); expect(wrong.status()).toBe(404);
  // Otra reserva elige efectivo explícitamente, sin efectuar ningún pago desde el navegador.
  await page.setViewportSize({ width: 1440, height: 1080 }); await page.goto(url, { waitUntil: 'networkidle' });
  next.setUTCDate(4); const cashStart = next.toISOString().slice(0, 10); next.setUTCDate(7); const cashEnd = next.toISOString().slice(0, 10);
  await widget.getByLabel('Entrada', { exact: true }).fill(cashStart); await widget.getByLabel('Salida', { exact: true }).fill(cashEnd); await widget.getByLabel('Huéspedes', { exact: true }).fill('2'); await expect(widget.getByText(/Seña ahora:/)).toBeVisible();
  await widget.getByRole('radio', { name: 'Efectivo al llegar' }).check(); await widget.getByLabel('Nombre completo', { exact: true }).fill('Ana de prueba'); await widget.getByLabel(/^WhatsApp/).fill('+5491187654321'); await widget.getByLabel('Email', { exact: true }).fill('ana@example.com');
  const cashNav = page.waitForURL(/mercadopago\.com\.ar/); await widget.getByRole('button', { name: 'Reservar y pagar la seña' }).click(); await cashNav; expect(holdRequests.at(-1).balance_method).toBe('cash');
  const properties = await (await context.request.get(`${api}/api/properties/`)).json();
  const sale = properties.find(p => p.operation_type === 'both' && !p.rental_settings.enabled);
  await page.goto(`${base}/p/prueba-local/${sale.id}`, { waitUntil: 'networkidle' });
  await expect(page.locator('#reservar')).toHaveCount(0);
  // El modo de la ficha lo decide el backend: apagado, consulta u online.
  await context.request.post(`${api}/__fixture/mode/off`);
  await page.goto(`${url}?ref=fixture-off-${runId}`, { waitUntil: 'networkidle' });
  await expect(page.locator('#reservar')).toHaveCount(0);
  await expect(page.getByText(/Esta herramienta es un módulo adicional/)).toHaveCount(0);
  await context.request.post(`${api}/__fixture/mode/inquiry`);
  await page.goto(`${url}?ref=fixture-inquiry-${runId}`, { waitUntil: 'networkidle' });
  await expect(widget.getByRole('button', { name: 'Consultar estas fechas' })).toBeVisible();
  await expect(widget.getByRole('button', { name: 'Reservar y pagar la seña' })).toHaveCount(0);
  await expect(widget.locator('input[name=guest_name]')).toHaveCount(0);
  await expect(widget.getByText(/Estadía mínima: 1 noche\./)).toBeVisible();
  next.setUTCDate(23); const inquiryStart = next.toISOString().slice(0, 10); next.setUTCDate(29); const inquiryEnd = next.toISOString().slice(0, 10);
  await widget.getByLabel('Entrada', { exact: true }).fill(inquiryStart); await widget.getByLabel('Salida', { exact: true }).fill(inquiryEnd);
  await expect(widget.getByText(/al oficial de hoy/)).toBeVisible();
  await screen('at010-inquiry-desktop.png', widget);
  await widget.getByRole('button', { name: 'Consultar estas fechas' }).click();
  await expect(widget.getByRole('heading', { name: 'Información de contacto' })).toBeVisible();
  await context.request.post(`${api}/__fixture/mode/online`);
  // Un 403/404 del calendario se oculta incluso con una ficha previamente online.
  const calendarPattern = '**/api/public/rentals/**/calendar?*'; let deniedStatus = 403;
  const deny = route => route.request().method() === 'OPTIONS' ? route.continue() : route.fulfill({ status: deniedStatus, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': base }, body: JSON.stringify({ detail: 'Esta herramienta es un módulo adicional: rentals. Escribinos para activarlo.' }) });
  await context.route(calendarPattern, deny); expectedReadDenied = true;
  for (const status of [403, 404]) { deniedStatus = status; await page.goto(`${url}?ref=fixture-denied-${status}-${runId}`, { waitUntil: 'networkidle' }); await expect(page.locator('#reservar')).toHaveCount(0); await expect(page.getByText(/Escribinos para activarlo/)).toHaveCount(0); }
  await context.unroute(calendarPattern, deny); expectedReadDenied = false;
  await page.goto(`${base}/reserva/${firstCode}?payment=failure`, { waitUntil: 'networkidle' });
  await expect(page.getByRole('heading', { name: 'El pago no se completó' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Volver a intentar el pago' })).toHaveAttribute('href', /mercadopago/);
  await expect(page.getByText(/Tus fechas siguen reservadas hasta/)).toBeVisible();
  await expect(page.locator('main')).toContainText(start.split('-').reverse().join('/'));
  await screen('at010-failure-desktop.png', page.locator('main'));
  await page.setViewportSize({ width: 390, height: 844 }); await screen('at010-failure-mobile.png', page.locator('main')); await page.setViewportSize({ width: 1440, height: 1080 });
  await page.goto(`${base}/reserva/${firstCode}?payment=pending`, { waitUntil: 'networkidle' });
  await expect(page.getByRole('heading', { name: 'Mercado Pago está procesando tu pago' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Volver a intentar el pago' })).toHaveCount(0);
  await context.request.post(`${api}/__fixture/booking/${firstCode}/confirmed`);
  await page.goto(`${base}/reserva/${firstCode}?payment=failure`, { waitUntil: 'networkidle' });
  await expect(page.getByRole('heading', { name: 'Tu reserva está confirmada' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Volver a intentar el pago' })).toHaveCount(0);
  if (errors.length) throw Error(JSON.stringify(errors));
  console.log('AT-010 OK: widget desktop/móvil, consulta sin hold, mp/cash persistidos, redirección simulada y retorno sin confirmación falsa; sin overflow ni errores de consola.');
} finally { await browser.close(); }
