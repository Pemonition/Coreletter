import { createServer } from 'node:http';
import { readFile, stat, mkdir } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const { chromium }=await import(process.env.PLAYWRIGHT_MODULE_PATH?pathToFileURL(process.env.PLAYWRIGHT_MODULE_PATH).href:'playwright');
const root=resolve('frontend/dist/radarplural/browser');
const output=resolve(process.env.QUICK_START_QA_OUTPUT||'artifacts/quick-start-qa');
await mkdir(output,{recursive:true});
let signedIn=false;
let topicsUnavailable=false;
const server=createServer(async(req,res)=>{
 try {
  const url=new URL(req.url,'http://localhost');
  if(url.pathname.startsWith('/api/')){
   res.setHeader('Content-Type','application/json');
   if(url.pathname==='/api/auth/me'){
    if(!signedIn){res.statusCode=401;return res.end('{}');}
    return res.end(JSON.stringify({id:'qa',displayName:'Pessoa fictícia',email:'qa@example.invalid',isAdmin:false}));
   }
   if(url.pathname==='/api/me/usage')return res.end(JSON.stringify({planId:'free',planName:'Grátis',used:0,quota:3}));
   if(url.pathname==='/api/topics'){if(topicsUnavailable){res.statusCode=503;return res.end('{}');}return res.end(JSON.stringify({items:[{id:'esportes',label:'Esportes'},{id:'ia',label:'Inteligência artificial'}]}));}
   if(url.pathname==='/api/me/interests')return res.end(JSON.stringify({topics:[]}));
   return res.end(JSON.stringify({items:[],total:0}));
  }
  let file=resolve(root,'.'+decodeURIComponent(url.pathname));
  if(file!==root&&!file.startsWith(root+sep)){res.writeHead(403);return res.end();}
  if(!(await stat(file).catch(()=>null))?.isFile())file=resolve(root,'index.html');
  res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css'})[extname(file)]||'application/octet-stream');res.end(await readFile(file));
 }catch{res.writeHead(500);res.end();}
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const browser=await chromium.launch({headless:true,channel:process.env.APPEARANCE_BROWSER_CHANNEL||'msedge'});
const errors=[];
async function newPage(options={}){
 const page=await browser.newPage(options);
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
 return page;
}
const base=`http://127.0.0.1:${server.address().port}`;
try{
 const page=await newPage({viewport:{width:1280,height:800}});
 await page.goto(base);
 const guide=page.getByRole('dialog',{name:'Seu radar começa aqui',exact:true});
 await guide.waitFor();
 assert.equal(await guide.evaluate(d=>d.matches(':modal')),true);
 assert.equal(await page.evaluate(()=>document.activeElement.getAttribute('aria-label')),'Fechar guia');
 assert.equal(await guide.evaluate(d=>{document.querySelector('header a').focus();return d.contains(document.activeElement);}),true);
 assert.equal(await guide.locator('video,audio,iframe').count(),0);
 for(let i=0;i<18;i++){
  await page.keyboard.press(i%3?'Tab':'Shift+Tab');
  assert.equal(await page.evaluate(()=>document.activeElement===document.body||!!document.activeElement.closest('dialog')),true);
 }
 await page.screenshot({path:resolve(output,'guide-desktop.png')});
 await page.keyboard.press('Escape');await guide.waitFor({state:'detached'});
 assert.equal(await page.evaluate(()=>localStorage.getItem('cl_quick_start_v1')),'seen');
 // A closed native dialog leaves the accessibility tree before Angular destroys its host and restores focus.
 await page.waitForFunction(()=>document.activeElement?.id==='quick-start-trigger');
 assert.equal(await page.evaluate(()=>document.activeElement.textContent.trim()),'Como usar');
 await page.getByRole('button',{name:'Esportes',exact:true}).waitFor();
 await page.reload();await page.getByRole('button',{name:'Esportes',exact:true}).waitFor();
 assert.equal(await guide.count(),0);
 console.log('PASS: first visit, native focus/keyboard/inert background, no autoplay, Escape, persistent dismissal, restored sports filter');

 await page.getByRole('button',{name:'Como usar',exact:true}).click();
 await guide.getByRole('heading',{name:'Seu radar começa aqui',exact:true}).click();
 assert.equal(await guide.isVisible(),true);
 await page.mouse.click(1,1);await guide.waitFor({state:'detached'});
 await page.getByRole('button',{name:'Como usar',exact:true}).click();
 await guide.getByRole('link',{name:'Criar conta ou entrar',exact:true}).click();
 await page.waitForURL('**/entrar');assert.equal(await guide.count(),0);
 console.log('PASS: manual reopening, inside/backdrop behavior and anonymous CTA navigates to login');

 const direct=await newPage();await direct.goto(base+'/entrar');
 await direct.getByRole('heading',{name:'Entrar',exact:true}).waitFor();
 assert.equal(await direct.getByRole('dialog').count(),0);
 await direct.close();
 signedIn=true;
 const member=await newPage();await member.goto(base);
 const memberGuide=member.getByRole('dialog',{name:'Seu radar começa aqui'});
 await memberGuide.getByRole('link',{name:'Abrir Meu radar',exact:true}).click();
 await member.waitForURL('**/personalizado');
 await member.getByRole('heading',{name:'O que você quer acompanhar?'}).waitFor();
 assert.equal(await member.getByRole('dialog').count(),0);
 await member.close();signedIn=false;
 console.log('PASS: direct login stays uninterrupted and signed-in CTA opens real interests journey');

 await page.goto(base);await page.getByRole('button',{name:'Como usar',exact:true}).click();
 await page.emulateMedia({reducedMotion:'reduce'});
 for(const width of [390,320]){
  await page.setViewportSize({width,height:700});
  assert.equal(await guide.evaluate(d=>d.scrollWidth<=d.clientWidth+1),true);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 }
 await guide.getByRole('heading',{name:'Seu radar começa aqui'}).scrollIntoViewIfNeeded();
 await page.evaluate(()=>document.documentElement.classList.add('dark'));
 await page.screenshot({path:resolve(output,'guide-mobile-dark.png')});
 await guide.getByRole('button',{name:'Agora não',exact:true}).click();await guide.waitFor({state:'detached'});
 assert.equal(await page.locator('html').evaluate(h=>getComputedStyle(h).overflowY),'scroll');
 await page.close();
 console.log('PASS: 320/390px reflow, dark mode, reduced-motion and dismiss restores page scrolling');

 const restricted=await newPage();
 await restricted.addInitScript(()=>{
  const get=Storage.prototype.getItem,set=Storage.prototype.setItem;
  Storage.prototype.getItem=function(key){if(key==='cl_quick_start_v1')throw new DOMException('Preference unavailable');return get.call(this,key);};
  Storage.prototype.setItem=function(key,value){if(key==='cl_quick_start_v1')throw new DOMException('Preference unavailable');return set.call(this,key,value);};
 });
 await restricted.goto(base);
 await restricted.getByRole('dialog',{name:'Seu radar começa aqui'}).getByRole('button',{name:'Agora não',exact:true}).click();
 await restricted.getByRole('button',{name:'Esportes',exact:true}).click();
 await restricted.getByRole('link',{name:'Guardadas (0)',exact:true}).click();
 await restricted.getByRole('navigation',{name:'Principal'}).getByRole('link',{name:'Hoje',exact:true}).click();
 await restricted.getByRole('button',{name:'Esportes',exact:true}).waitFor();
 assert.equal(await restricted.getByRole('dialog').count(),0);
 assert.deepEqual(errors,[]);
 await restricted.close();
 console.log('PASS: unavailable guide preference does not prevent dismissing/using app or repeat offer within session; no browser exceptions');
 topicsUnavailable=true;
 const retry=await newPage();await retry.addInitScript(()=>localStorage.setItem('cl_quick_start_v1','seen'));
 await retry.goto(base);
 await retry.getByText('Não foi possível carregar os filtros.',{exact:false}).waitFor();
 await retry.getByRole('heading',{name:'Linha do tempo',exact:true}).waitFor();
 topicsUnavailable=false;await retry.getByRole('button',{name:'Tentar novamente',exact:true}).click();
 await retry.getByRole('button',{name:'Esportes',exact:true}).waitFor();
 assert.equal(await retry.getByText('Não foi possível carregar os filtros.',{exact:false}).count(),0);
 await retry.close();assert.deepEqual(errors,[]);
 console.log('PASS: unavailable catalog preserves the general feed and retry restores topic filters');
}finally{await browser.close();await new Promise(done=>server.close(done));}
