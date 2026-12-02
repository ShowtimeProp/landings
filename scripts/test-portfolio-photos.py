"""PV-001: servidor ficticio y pruebas de navegador, sin llamadas a portales.

python3 scripts/test-portfolio-photos.py serve
NEXT_PUBLIC_BACKEND_URL=http://127.0.0.1:3181 npm run dev -- --port 3180
python3 scripts/test-portfolio-photos.py before|after
Requiere Playwright de la herramienta de revisión, no una dependencia de la app.
"""
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import sys
from urllib.parse import parse_qs, urlparse
from urllib.request import Request, urlopen

BASE = 'http://127.0.0.1:3180'
API = 'http://127.0.0.1:3181'
TENANT = {'id': '00000000-0000-0000-0000-000000000001', 'slug': 'inmobiliaria-demo',
          'name': 'Inmobiliaria Demo', 'is_demo': True, 'whatsapp': '5492230000000',
          'portfolio_bio': 'Propiedades ficticias para revisar esta pantalla.'}
PROPERTIES = [
    {'id': f'00000000-0000-0000-0000-{i:012d}', 'slug': slug, 'name': name,
     'images': [f'{API}/media/{name}' for name in images], 'tour_virtual_url': tour,
     'property_type': 'apartment', 'operation_type': 'sale', 'price': 95000, 'currency': 'USD',
     'bedrooms': 2, 'bathrooms': 1, 'area_sqm': 65, 'widget_mode': 'off',
     'description': 'Ficha de prueba de Inmobiliaria Demo.',
     'address': {'street': 'Calle de prueba', 'city': 'Mar del Plata'}, 'amenities': ['Balcón']}
    for i, slug, name, images, tour in [
        (1, 'fotos', 'Departamento con fotos', ['bad-1', 'good-1', 'good-2'], None),
        (2, 'sin-fotos', 'Casa sin fotos', ['bad-2', 'bad-3'], None),
        (3, 'tour', 'Casa con recorrido', ['bad-4'], f'{API}/tour'),
    ]
]


class Handler(BaseHTTPRequestHandler):
    reports = []
    def log_message(self, *args):
        pass

    def reply(self, body, status=200, content_type='application/json'):
        self.send_response(status)
        self.send_header('Content-Type', content_type)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.end_headers()
        self.wfile.write(body if isinstance(body, bytes) else body.encode())

    def do_GET(self):
        url = urlparse(self.path)
        if url.path == '/test/reports':
            return self.reply(json.dumps(self.reports))
        if url.path.startswith('/media/good'):
            return self.reply('<svg xmlns="http://www.w3.org/2000/svg" width="960" height="600"><rect width="960" height="600" fill="#155e75"/><text x="80" y="310" fill="white" font-size="36">Foto ficticia · Inmobiliaria Demo</text></svg>', content_type='image/svg+xml')
        if url.path.startswith('/media/bad'):
            return self.reply('', status=404)
        if url.path == '/tour':
            return self.reply('<html lang="es"><body style="background:#164e63;color:white;font:24px sans-serif">Recorrido ficticio · Inmobiliaria Demo</body></html>', content_type='text/html')
        if url.path.endswith('/public/portfolio'):
            return self.reply(json.dumps({'status': 'ok', 'tenant': TENANT, 'properties': PROPERTIES}))
        if url.path.endswith('/public/by-slug'):
            slug = parse_qs(url.query).get('property_slug', [''])[0]
            prop = next((p for p in PROPERTIES if p['slug'] == slug), PROPERTIES[0])
            return self.reply(json.dumps({'status': 'ok', 'tenant': TENANT, 'property': prop}))
        if url.path.endswith('/tenant-slug-redirect'):
            return self.reply('{}', status=404)
        return self.reply('{}')

    def do_POST(self):
        raw = self.rfile.read(int(self.headers.get('Content-Length', 0)))
        if self.path == '/api/properties/public/photo-report':
            self.reports.append({'body': json.loads(raw), 'ip': self.headers.get('x-forwarded-for')})
        self.send_response(204)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.end_headers()

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Headers', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.end_headers()


def screenshots(phase):
    from playwright.sync_api import sync_playwright
    destination = Path('/srv/.worktrees/portfolio-backend/docs/proyecto-portfolio-vivo/capturas/PV-001')
    destination.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch(args=['--no-sandbox'])
        for width in [390, 1440]:
            context = browser.new_context(viewport={'width': width, 'height': 1000}, reduced_motion='reduce')
            context.route('**/*', lambda route: route.continue_() if urlparse(route.request.url).hostname in ['127.0.0.1', 'localhost'] else route.abort())
            for theme in ['light', 'dark']:
                for slug, path in [('portfolio', ''), ('ficha', '/sin-fotos')]:
                    page = context.new_page()
                    page.add_init_script(f"localStorage.setItem('landing-theme-mode', '{theme}')")
                    page.goto(f'{BASE}/p/inmobiliaria-demo{path}?theme={theme}')
                    page.wait_for_timeout(1800)
                    for section in page.locator('[data-reveal-id]').all():
                        section.scroll_into_view_if_needed()
                        page.wait_for_timeout(100)
                    page.evaluate('window.scrollTo(0, 0)')
                    page.wait_for_timeout(750)
                    page.screenshot(path=str(destination / f'{phase}-{slug}-{theme}-{width}.png'), full_page=True)
                    page.close()
            context.close()
        browser.close()


def check_browser():
    from playwright.sync_api import sync_playwright, expect
    payload = {'tenant_slug': TENANT['slug'], 'property_id': '00000000-0000-0000-0000-000000000999', 'ignored': 'private'}
    request = Request(BASE + '/api/portfolio/photo-report', data=json.dumps(payload).encode(),
                      headers={'Content-Type': 'application/json', 'x-forwarded-for': '186.10.10.10'})
    assert urlopen(request).status == 204
    forwarded = json.load(urlopen(API + '/test/reports'))[-1]
    assert forwarded == {'body': {k: payload[k] for k in ['tenant_slug', 'property_id']}, 'ip': '186.10.10.10'}
    count = len(json.load(urlopen(API + '/test/reports')))
    assert urlopen(Request(BASE + '/api/portfolio/photo-report', data=b'not-json')).status == 204
    assert len(json.load(urlopen(API + '/test/reports'))) == count
    print('PV-001 proxy: JSON, IP del visitante, 204 y datos inválidos OK')
    with sync_playwright() as p:
        browser = p.chromium.launch(args=['--no-sandbox'])
        for width in [390, 1440]:
            context = browser.new_context(viewport={'width': width, 'height': 1000}, reduced_motion='reduce')
            context.route('**/*', lambda r: r.continue_() if urlparse(r.request.url).hostname in ['127.0.0.1', 'localhost'] else r.abort())
            page = context.new_page()
            errors, reports = [], []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.on('console', lambda message: errors.append(message.text) if message.type == 'error' and ('hydrated' in message.text or 'Uncaught' in message.text) else None)
            page.add_init_script("localStorage.setItem('landing-theme-mode','light')")
            page.on('request', lambda request: reports.append(json.loads(request.post_data)) if request.url.endswith('/api/portfolio/photo-report') else None)
            page.goto(BASE + '/p/inmobiliaria-demo?theme=light')
            good = page.locator('[data-portfolio-card-id]').nth(0)
            bad = page.locator('[data-portfolio-card-id]').nth(1)
            tour = page.locator('[data-portfolio-card-id]').nth(2)
            expect(good.locator('img')).to_have_attribute('src', API + '/media/good-1')
            expect(bad).to_be_hidden()
            expect(tour).to_be_visible()
            expect(good.get_by_role('button', name='Imagen siguiente')).to_be_visible()
            good.get_by_role('button', name='Imagen siguiente').click()
            expect(good.locator('img')).to_have_attribute('src', API + '/media/good-2')
            # Contadores del servidor intactos aunque una tarjeta no se muestre.
            assert '3' in page.locator('body').inner_text()
            assert page.evaluate("document.querySelectorAll('[data-portfolio-card-id]:not([hidden])').length") == 2
            page.goto(BASE + '/p/inmobiliaria-demo/sin-fotos')
            fallback = page.get_by_role('heading', name='Fotos no disponibles por el momento')
            expect(fallback).to_be_visible()
            contact = page.get_by_role('link', name='Consultar por esta propiedad', exact=True)
            expect(contact).to_be_visible()
            assert fallback.bounding_box()['y'] >= page.locator('header').bounding_box()['height']
            assert contact.get_attribute('href').startswith('https://wa.me/')
            assert page.locator('[data-reveal-id="gallery"]').count() == 0
            assert page.get_by_role('dialog', name='Galería de fotos').count() == 0
            for _ in range(10):
                page.reload()
                expect(fallback).to_be_visible()
            assert sum(r['property_id'] == PROPERTIES[1]['id'] for r in reports) == 1
            # Un cambio de URL/ficha recupera fotos; las fallidas siguen descartadas.
            page.goto(BASE + '/p/inmobiliaria-demo/fotos')
            gallery = page.locator('[data-reveal-id="gallery"]')
            gallery.scroll_into_view_if_needed()
            expect(gallery.locator('img')).to_have_count(2)
            opener = gallery.get_by_role('button').first
            opener.click()
            dialog = page.get_by_role('dialog', name='Galería de fotos')
            expect(dialog).to_be_visible()
            expect(dialog.get_by_role('button', name='Cerrar galería')).to_be_focused()
            page.keyboard.press('Shift+Tab')
            expect(dialog.get_by_role('button', name='Imagen siguiente')).to_be_focused()
            page.keyboard.press('Tab')
            expect(dialog.get_by_role('button', name='Cerrar galería')).to_be_focused()
            page.keyboard.press('ArrowRight')
            expect(dialog.locator('img')).to_have_attribute('src', API + '/media/good-2')
            # Error tardío dentro del visor: se elimina también de portada/galería.
            dialog.locator('img').evaluate("img => img.dispatchEvent(new Event('error'))")
            expect(dialog.locator('img')).to_have_attribute('src', API + '/media/good-1')
            expect(dialog.get_by_role('button', name='Imagen siguiente')).to_have_count(0)
            page.keyboard.press('Escape')
            expect(dialog).to_have_count(0)
            expect(opener).to_be_focused()
            opener.click()
            dialog.locator('img').evaluate("img => img.dispatchEvent(new Event('error'))")
            expect(page.get_by_role('heading', name='Fotos no disponibles por el momento')).to_be_visible()
            expect(page.locator('#photos-unavailable-contact')).to_be_focused()
            expect(dialog).to_have_count(0)
            # Error antes de hidratar: las imágenes SSR ya están completas al montar.
            page.route('**/_next/**/*.js*', lambda r: r.abort())
            page.goto(BASE + '/p/inmobiliaria-demo/sin-fotos')
            page.wait_for_timeout(500)
            broken_imgs = page.locator('img').evaluate_all("imgs => imgs.filter(i => i.src.includes('/media/bad')).map(i => ({complete:i.complete,width:i.naturalWidth,opacity:getComputedStyle(i).opacity}))")
            assert broken_imgs and all(i['complete'] and i['width'] == 0 and i['opacity'] == '0' for i in broken_imgs)
            # Recarga normal vuelve a demostrar recuperación durante hidratación.
            page.unroute('**/_next/**/*.js*')
            page.reload()
            expect(fallback).to_be_visible()
            assert not errors, errors
            context.close()
            print(f'PV-001 {width}px: fotos, tarjeta, tour, galería, visor, teclado, hidratación y 10 recargas OK')
        # Storage bloqueado y sendBeacon no disponible no deben romper la ficha.
        for blocked in ['storage', 'beacon']:
            context = browser.new_context()
            context.route('**/*', lambda r: r.continue_() if urlparse(r.request.url).hostname in ['127.0.0.1', 'localhost'] else r.abort())
            page = context.new_page()
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            if blocked == 'storage':
                page.add_init_script("Object.defineProperty(window, 'sessionStorage', {get: () => {throw new Error('blocked')}})")
            else:
                page.add_init_script("navigator.sendBeacon = undefined")
            page.goto(BASE + '/p/inmobiliaria-demo/sin-fotos')
            expect(page.get_by_role('heading', name='Fotos no disponibles por el momento')).to_be_visible()
            assert not errors, errors
            context.close()
        browser.close()


if __name__ == '__main__':
    if sys.argv[1] == 'serve':
        ThreadingHTTPServer(('127.0.0.1', 3181), Handler).serve_forever()
    elif sys.argv[1] == 'check':
        check_browser()
    else:
        screenshots(sys.argv[1])
