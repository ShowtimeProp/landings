// AT-018: local SSR API on 3138; review endpoints, media, tracking all simulated.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict';
const require = createRequire('/srv/.agent-tools/playwright/package.json');
const { chromium } = require('playwright');
const base=process.env.AT018_LANDINGS_URL||'http://127.0.0.1:3049';
const fakeVideo = execFileSync('ffmpeg', ['-v','error','-f','lavfi','-i','color=c=teal:s=320x180:d=1','-c:v','libx264','-threads','1','-pix_fmt','yuv420p','-movflags','frag_keyframe+empty_moov','-f','mp4','pipe:1'])
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
try {
 for(const mobile of [false,true]){
  const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:1100}});
  const page=await context.newPage();const errors=[];let count=0;let posts=0;let removed=false;
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{
   const url=new URL(route.request().url());
   if(url.origin===base||url.origin==='http://127.0.0.1:3138')return route.fallback();
   return route.abort();
  });
  await page.route('**/api/**',async route=>{
   const url=new URL(route.request().url());
   const reply=data=>route.fulfill({contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify(data)});
   if(url.pathname.includes('/reviews/')&&url.pathname.endsWith('/takedown')){
    if(route.request().method()==='POST'){posts++;removed=true}
    return reply({removed,erase_pending:false});
   }
   if(url.pathname.endsWith('/reviews'))return reply(Array.from({length:count},(_,i)=>({id:`review-${i}`,video_url:`${base}/mock-review.mp4`,poster_url:`${base}/mock-poster.svg`,name:`Ana ${String.fromCharCode(80+i)}.`,stay_month:'2026-11',summary:'Una linda estadía con la familia.',language:'es',published_at:'2026-11-10T14:00:00Z'})));
   return reply({});
  });
  await page.route('**/mock-review.mp4',route=>route.fulfill({contentType:'video/mp4',body:fakeVideo}));
  await page.route('**/mock-poster.svg',route=>route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="800" height="450"><rect width="800" height="450" fill="#164e63"/><text x="100" y="240" fill="white" font-size="34">Video artificial de prueba</text></svg>'}));
  for(const route of ['/p/prueba','/p/prueba/casa']) for(const number of [0,1,3]){
   count=number;await page.goto(base+route);
   await page.waitForResponse(r=>r.url().includes('/api/public/rentals/prueba/reviews')).catch(()=>{});
   if(number===0){assert.equal(await page.getByRole('heading',{name:'Lo que dicen los huéspedes',exact:true}).count(),0)}else{
    const section=page.getByRole('region',{name:'Reseñas de huéspedes'});await section.waitFor();assert.equal(await section.locator('video').count(),number);
    assert.equal(await section.getByText('Los huéspedes que graban su video reciben un descuento para su próxima estadía',{exact:true}).isVisible(),true);
    const json=await section.locator('script[type="application/ld+json"]').allTextContents();assert.equal(json.length,number);
    await section.locator('video').first().evaluate(async v=>{v.muted=true;await v.play();v.pause()});
    json.forEach(value=>{const data=JSON.parse(value);assert.equal(data['@type'],'VideoObject');assert.equal('aggregateRating' in data,false);assert.equal('reviewRating' in data,false)});
    if(number===3&&route==='/p/prueba'){await section.locator('video').first().evaluate(async v=>{v.preload='metadata';v.load();await new Promise((resolve,reject)=>{v.onloadedmetadata=resolve;v.onerror=reject})});await section.scrollIntoViewIfNeeded();await page.screenshot({path:`/tmp/at018-landings-${mobile?'mobile':'desktop'}.png`,fullPage:true})}
   }
  }
  await page.goto(`${base}/resenas/baja/00000000-0000-0000-0000-000000000018?token=mock-32-byte-random-token-not-real`);
  const button=page.getByRole('button',{name:'Confirmar baja y borrar video',exact:true});await button.waitFor();assert.equal(posts,0);
  assert.equal(await page.locator('meta[name="robots"]').getAttribute('content'),'noindex, nofollow');
  await button.click();await page.getByRole('status').filter({hasText:'Tu reseña ya no se muestra.'}).waitFor();assert.equal(posts,1);
  await page.reload();await page.getByRole('status').filter({hasText:'Tu reseña ya no se muestra.'}).waitFor();assert.equal(posts,1);
  assert.deepEqual(errors,[]);
  console.log(`Landings ${mobile?'móvil':'escritorio'}: 0/1/3 videos, portfolio/propiedad, VideoObject, baja GET/POST OK`);
  await context.close();
 }
}finally{await browser.close()}
