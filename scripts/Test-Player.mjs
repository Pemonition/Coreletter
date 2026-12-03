import { createServer } from 'node:http';
import { readFile, stat, mkdir } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
const { chromium }=await import(process.env.PLAYWRIGHT_MODULE_PATH?pathToFileURL(process.env.PLAYWRIGHT_MODULE_PATH).href:'playwright');
const root=resolve('frontend/dist/radarplural/browser'), output=resolve('artifacts/player-qa');
await mkdir(output,{recursive:true});
// Local synthetic media: no news, third-party media, narration or user data.
const media=resolve(output,'synthetic.mp4');
execFileSync(process.env.FFMPEG_PATH||'ffmpeg',['-y','-f','lavfi','-i','color=c=navy:s=180x320:d=4','-c:v','libx264','-pix_fmt','yuv420p','-movflags','+faststart',media],{stdio:'ignore'});
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://localhost');
  if(url.pathname==='/qa-video.mp4'){
   const bytes=await readFile(media);res.setHeader('Content-Type','video/mp4');res.setHeader('Accept-Ranges','bytes');
   const range=/bytes=(\d+)-(\d*)/.exec(req.headers.range||'');
   if(range){const start=Number(range[1]),end=range[2]?Math.min(Number(range[2]),bytes.length-1):bytes.length-1;res.statusCode=206;res.setHeader('Content-Range',`bytes ${start}-${end}/${bytes.length}`);res.setHeader('Content-Length',end-start+1);return res.end(bytes.subarray(start,end+1));}
   res.setHeader('Content-Length',bytes.length);return res.end(bytes);
  }
  if(url.pathname.startsWith('/api/')){
   res.setHeader('Content-Type','application/json');
   if(url.pathname==='/api/auth/me'){res.statusCode=401;return res.end('{}');}
   return res.end(JSON.stringify({items:[],total:0}));
  }
  let file=resolve(root,'.'+decodeURIComponent(url.pathname));
  if(file!==root&&!file.startsWith(root+sep)){res.statusCode=403;return res.end();}
  if(!(await stat(file).catch(()=>null))?.isFile())file=resolve(root,'index.html');
  res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'})[extname(file)]||'application/octet-stream');res.end(await readFile(file));
 }catch{res.statusCode=500;res.end();}
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const browser=await chromium.launch({headless:true,channel:process.env.APPEARANCE_BROWSER_CHANNEL||'msedge'});
const page=await browser.newPage({viewport:{width:1280,height:900}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));
await page.addInitScript(()=>localStorage.setItem('cl_quick_start_v1','seen'));
const base=`http://127.0.0.1:${server.address().port}`;
try{
 await page.goto(base);
 await page.waitForFunction(()=>globalThis.ng?.getComponent(document.querySelector('app-video-modal')));
 const icon=page.locator('link[rel="icon"]');assert.equal(await icon.getAttribute('href'),'/favicon.svg');
 const svg=await (await page.request.get(base+'/favicon.svg')).text();assert.ok(svg.includes('prefers-color-scheme:dark'));
 await page.evaluate(()=>ng.getComponent(document.querySelector('app-video-modal')).player.open({title:'Vídeo fictício de QA',url:'/qa-video.mp4',transcript:'Texto fictício para testar a transcrição.'}));
 const dialog=page.getByRole('dialog',{name:'Vídeo fictício de QA'});await dialog.waitFor();
 await page.waitForFunction(()=>document.querySelector('video')?.duration===4);
 await dialog.getByRole('button',{name:'Pausar vídeo',exact:true}).click();
 assert.equal(await page.locator('video').evaluate(v=>v.paused),true);
 await dialog.getByRole('slider',{name:'Posição do vídeo',exact:true}).fill('2');
 await page.waitForFunction(()=>Math.abs(document.querySelector('video').currentTime-2)<.2);
 await dialog.getByRole('button',{name:'Silenciar vídeo',exact:true}).click();assert.equal(await page.locator('video').evaluate(v=>v.muted),true);
 await dialog.getByRole('slider',{name:'Volume',exact:true}).fill('0.5');assert.equal(await page.locator('video').evaluate(v=>v.volume),.5);
 await dialog.getByRole('combobox',{name:'Velocidade de reprodução'}).selectOption('1.5');assert.equal(await page.locator('video').evaluate(v=>v.playbackRate),1.5);
 await dialog.getByText('Ler transcrição da narração').click();assert.equal(await dialog.getByText('Texto fictício para testar a transcrição.').isVisible(),true);
 for(const theme of ['padrao','jornal','editorial','streaming','aurora','oceano','por-do-sol'])for(const dark of [false,true]){
  await page.evaluate(({theme,dark})=>{document.documentElement.dataset.theme=theme;document.documentElement.classList.toggle('dark',dark);},{theme,dark});
  const css=await dialog.locator('.vm-controls').evaluate(e=>({color:getComputedStyle(e).color,ink:getComputedStyle(document.documentElement).getPropertyValue('--ink').trim(),radius:parseFloat(getComputedStyle(document.querySelector('.vm-frame')).borderTopLeftRadius)}));
  assert.ok(css.color);assert.ok(css.radius<=12,`${theme} must not become oval`);
 }
 for(const width of [1280,390,320]){
  await page.setViewportSize({width,height:900});
  assert.equal(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1),true);
  await page.screenshot({path:resolve(output,`player-${width}.png`)});
 }
 const close=dialog.getByRole('button',{name:'Fechar vídeo'});await close.focus();await page.keyboard.press('Shift+Tab');assert.equal(await page.evaluate(()=>!!document.activeElement.closest('[role="dialog"]')),true);
 await page.keyboard.press('Tab');assert.equal(await close.evaluate(e=>document.activeElement===e),true);
 await page.keyboard.press('Escape');await dialog.waitFor({state:'detached'});
 assert.equal(await page.locator('html').evaluate(e=>e.classList.contains('modal-open')),false);
 assert.deepEqual(errors,[]);
 console.log('PASS: synthetic media play/pause/seek/mute/volume/rate/transcript; 14 theme/mode pairs; 320/390/1280 reflow; focus/Escape; SVG favicon HTTP integration');
 // Check internal SVG media adaptation at 16/32px in an isolated document.
 const visual=await browser.newPage();await visual.setContent(svg);
 for(const mode of ['light','dark']){
  await visual.emulateMedia({colorScheme:mode});
  const fill=await visual.locator('.paper').evaluate(e=>getComputedStyle(e).fill);
  assert.equal(fill,mode==='dark'?'rgb(156, 194, 255)':'rgb(18, 38, 63)');
  for(const size of [16,32]){await visual.locator('svg').evaluate((e,s)=>{e.style.width=s+'px';e.style.height=s+'px';},size);await visual.locator('svg').screenshot({path:resolve(output,`favicon-${mode}-${size}.png`)});}
 }
 await visual.close();console.log('PASS: favicon actual CSS switches light/dark, screenshots at 16/32px');
}finally{await browser.close();await new Promise(done=>server.close(done));}
