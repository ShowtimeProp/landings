"""PV-003: capturas y contrato HTTP con datos ficticios; sin consultas a producción.

python3 scripts/test-portfolio-unavailable.py serve
NEXT_PUBLIC_BACKEND_URL=http://127.0.0.1:3201 NEXT_PUBLIC_LANDINGS_URL=http://127.0.0.1:3200 npm run dev -- --port 3200
python3 scripts/test-portfolio-unavailable.py despues
También funciona contra npm run start -- --port 3200, después de un build con las mismas URLs.
Requiere Playwright del entorno de revisión, no agrega dependencias a la app.
"""
import json,sys,asyncio
from http.server import ThreadingHTTPServer,BaseHTTPRequestHandler
from pathlib import Path
from urllib.parse import urlparse,parse_qs
API='http://127.0.0.1:3201';BASE='http://127.0.0.1:3200'
TENANT={'id':'00000000-0000-4000-8000-000000000001','name':'Inmobiliaria Demo','slug':'inmobiliaria-demo','logo_url':API+'/media/logo.svg','is_demo':False}
PROPS=[dict(id=f'00000000-0000-4000-8000-{i:012d}',slug=f'casa-{i}',name=name,price=95000+i*2000,currency='USD',property_type='apartment',operation_type='sale',images=[API+'/media/foto.svg'],address={'city':'Mar del Plata'},is_active=True,widget_mode='off') for i,name in enumerate(['Departamento con balcón','Casa junto al parque','PH con patio'],2)]
class Handler(BaseHTTPRequestHandler):
 active=False
 def do_POST(self):
  if self.path=='/test/activate':Handler.active=True
  elif self.path=='/test/pause':Handler.active=False
  else:self.send_response(404);self.end_headers();return
  self.send_response(204);self.end_headers()
 def log_message(self,*args):pass
 def do_GET(self):
  path=urlparse(self.path).path;data={};status=200;content='application/json'
  if path.endswith('/by-slug'):
   slug=parse_qs(urlparse(self.path).query).get('property_slug',[''])[0]
   if slug=='pausada' and Handler.active:status=200;data={'status':'ok','tenant':TENANT,'property':dict(PROPS[0],slug='pausada',widget_mode='off')}
   elif slug in ['pausada','sin-alternativas']:status=404;data={'detail':{'reason':'unavailable','portfolio_url':BASE+'/p/inmobiliaria-demo','tenant':TENANT,'similar_properties':PROPS if slug=='pausada' else []}}
   elif slug=='fallo':status=503;data={'detail':'Servicio no disponible'}
   else:status=404;data={'detail':'Propiedad no encontrada'}
  elif path.endswith('/public/portfolio'):data={'status':'ok','tenant':TENANT,'properties':PROPS}
  elif path.endswith('/tenant-slug-redirect'):status=404
  elif path.startswith('/media/'):
   content='image/svg+xml';data='<svg xmlns="http://www.w3.org/2000/svg" width="800" height="480"><rect width="800" height="480" fill="#155e75"/><text x="45" y="240" font-family="sans-serif" font-size="36" fill="white">Inmobiliaria Demo</text></svg>'
  body=data if isinstance(data,str) else json.dumps(data)
  self.send_response(status);self.send_header('Content-Type',content);self.end_headers();self.wfile.write(body.encode())
async def capture(phase):
 from playwright.async_api import async_playwright
 out=Path('/srv/.worktrees/portfolio-backend/docs/proyecto-portfolio-vivo/capturas/PV-003');out.mkdir(parents=True,exist_ok=True)
 async with async_playwright() as p:
  b=await p.chromium.launch(headless=True,args=['--no-sandbox'])
  for width in [390,1440]:
   for theme in ['light','dark']:
    ctx=await b.new_context(viewport={'width':width,'height':900},reduced_motion='reduce')
    await ctx.route('**/*',lambda route:route.continue_() if route.request.url.startswith((BASE,API)) else route.abort())
    page=await ctx.new_page();response=await page.goto(BASE+'/p/inmobiliaria-demo/pausada?theme='+theme,wait_until='networkidle')
    await page.add_style_tag(content='nextjs-portal{display:none!important}')
    await page.get_by_role('heading',name='Esta propiedad ya no está disponible',exact=True).wait_for()
    assert response.status==404
    assert await page.get_by_text('Inmobiliaria Demo',exact=True).count()>=1
    robots=await page.locator('meta[name="robots"]').evaluate_all('(els)=>els.map(e=>e.content)')
    assert any('noindex' in value for value in robots)
    action=page.get_by_role('link',name='Ver propiedades disponibles',exact=True)
    assert '/p/inmobiliaria-demo?theme='+theme in await action.get_attribute('href')
    assert await page.get_by_role('link',name=__import__('re').compile('Ver detalle de ')).count()==3
    assert await page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert 'pv003-test-only' not in await page.content()
    await action.focus()
    assert await action.evaluate('(e)=>e===document.activeElement && getComputedStyle(e).outlineStyle!=="none"')
    await page.screenshot(path=str(out/f'{phase}-{width}-{theme}.png'),full_page=True)
    audit=await page.locator('div.min-h-screen').evaluate("""(e)=>{
      const canvas=document.createElement('canvas');canvas.width=canvas.height=1;const context=canvas.getContext('2d');
      const rgb=(color)=>{context.clearRect(0,0,1,1);context.fillStyle=color;context.fillRect(0,0,1,1);return 'rgb('+[...context.getImageData(0,0,1,1).data].slice(0,3).join(',')+')'};
      const button=e.querySelector('main a');
      return {background:rgb(getComputedStyle(e).backgroundColor),paragraph:rgb(getComputedStyle(e.querySelector('main p')).color),buttonHeight:button.getBoundingClientRect().height,buttonBackground:rgb(getComputedStyle(button).backgroundColor),buttonText:rgb(getComputedStyle(button).color),focusColor:rgb(getComputedStyle(button).outlineColor),detailText:rgb(getComputedStyle([...e.querySelectorAll('span')].find(e=>e.textContent.trim()==='Ver detalle')).color)};
    }""")
    assert audit['buttonHeight']>=44
    assert await page.evaluate('matchMedia("(prefers-reduced-motion: reduce)").matches')
    await page.add_style_tag(content='html{font-size:200%}')
    assert await page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    (out/f'audit-{width}-{theme}.json').write_text(json.dumps(audit,ensure_ascii=False,indent=2)+'\n')
    print(width,theme,response.status,'marca, 3 alternativas, noindex, foco, 200% y sin desborde: OK',flush=True);await ctx.close()
  for slug,expected,title in [('sin-alternativas',404,'Esta propiedad ya no está disponible'),('inexistente',404,'No encontramos esta propiedad')]:
   ctx=await b.new_context();page=await ctx.new_page()
   await ctx.route('**/*',lambda route:route.continue_() if route.request.url.startswith((BASE,API)) else route.abort())
   response=await page.goto(BASE+'/p/inmobiliaria-demo/'+slug)
   assert response.status==expected
   await page.get_by_role('heading',name=title,exact=True).wait_for()
   assert await page.get_by_role('heading',name='Otras propiedades disponibles',exact=True).count()==0
   await ctx.close()
  ctx=await b.new_context();page=await ctx.new_page()
  await page.request.post(API+'/test/activate')
  active=await page.request.get(BASE+'/p/inmobiliaria-demo/pausada?cache-check=1')
  assert active.status==200
  await page.request.post(API+'/test/pause')
  paused=await page.request.get(BASE+'/p/inmobiliaria-demo/pausada?cache-check=1')
  assert paused.status==404
  outage=await page.request.get(BASE+'/p/inmobiliaria-demo/fallo')
  assert outage.status>=500
  await ctx.close()
  (out/'pruebas-landings.json').write_text(json.dumps({'http_status':404,'viewports':[390,1440],'themes':['light','dark'],'noindex':True,'keyboard_focus':True,'zoom_200_without_overflow':True,'similar_properties':3,'empty_similar_hidden':True,'unknown_still_404':True,'active_then_paused_no_stale_cache':True,'outage_is_not_404':True,'reduced_motion':True,'external_network':'blocked'},ensure_ascii=False,indent=2)+'\n')
  await b.close()
if __name__=='__main__':
 if sys.argv[1]=='serve':ThreadingHTTPServer(('127.0.0.1',3201),Handler).serve_forever()
 else:asyncio.run(capture(sys.argv[1]))
