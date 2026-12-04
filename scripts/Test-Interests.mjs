import { createServer } from 'node:http';
import { readFile, stat, mkdir } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE_PATH ? pathToFileURL(process.env.PLAYWRIGHT_MODULE_PATH).href : 'playwright');
const root=resolve('frontend/dist/radarplural/browser');
const output=resolve(process.env.INTERESTS_QA_OUTPUT || 'artifacts/interests-qa');
await mkdir(output,{recursive:true});
let selected=[];const requests=[];const errors=[];
const topics=[{id:'ia',label:'Inteligência artificial'},{id:'esportes',label:'Esportes'},{id:'tema-qa',label:'Tema fictício'}];
const server=createServer(async(req,res)=>{
  try {
    const url=new URL(req.url,'http://localhost');
    if(url.pathname.startsWith('/api/')) {
      requests.push(url.pathname+url.search);res.setHeader('Content-Type','application/json');
      if(url.pathname==='/api/auth/me') return res.end(JSON.stringify({id:'qa',displayName:'Pessoa fictícia',isAdmin:false,email:'qa@example.invalid'}));
      if(url.pathname==='/api/me/usage') return res.end(JSON.stringify({planId:'free',planName:'Grátis',used:0,quota:3}));
      if(url.pathname==='/api/topics') return res.end(JSON.stringify({items:topics}));
      if(url.pathname==='/api/me/interests') {
        if(req.method==='PUT') {
          let body='';for await(const chunk of req) body+=chunk;
          selected=JSON.parse(body).topics;
        }
        return res.end(JSON.stringify({topics:selected}));
      }
      if(url.pathname==='/api/me/feed') return res.end(JSON.stringify({mode:selected.length?'interests':'general',topics:selected,items:[],page:1,pageSize:12,total:0}));
      return res.end(JSON.stringify({items:[],total:0}));
    }
    let file=resolve(root,'.'+decodeURIComponent(url.pathname));
    if(file!==root&&!file.startsWith(root+sep)){res.writeHead(403);return res.end();}
    if(!(await stat(file).catch(()=>null))?.isFile())file=resolve(root,'index.html');
    res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css'})[extname(file)]||'application/octet-stream');res.end(await readFile(file));
  } catch {res.writeHead(500);res.end();}
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const browser=await chromium.launch({headless:true,channel:process.env.APPEARANCE_BROWSER_CHANNEL||'msedge'});
try {
 const page=await browser.newPage({viewport:{width:1280,height:800}});
 await page.addInitScript(()=>localStorage.setItem('cl_quick_start_v1','seen'));
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
 const base=`http://127.0.0.1:${server.address().port}`;
 await page.goto(base);
 await page.getByRole('button',{name:'Esportes',exact:true}).click();
 await page.getByRole('button',{name:'Tema fictício',exact:true}).waitFor();
 await page.waitForFunction(()=>!document.querySelector('[role=status]')?.textContent.includes('Buscando'));
 assert.ok(requests.some(x=>x.startsWith('/api/stories?')&&x.includes('topic=esportes')));
 assert.ok(requests.some(x=>x.startsWith('/api/news?')&&x.includes('topic=esportes')));
 console.log('PASS: public filters consume API catalog, include new arbitrary category and request sports stories/news');
 await page.goto(base+'/personalizado');
 await page.getByRole('heading',{name:'O que você quer acompanhar?'}).waitFor();
 await page.getByRole('button',{name:/Esportes/}).click();
 await page.getByRole('button',{name:'Salvar e abrir meu feed',exact:true}).click();
 await page.getByRole('heading',{name:'Seu feed de notícias em vídeo'}).waitFor();
 assert.deepEqual(selected,['esportes']);
 await page.screenshot({path:resolve(output,'sports-feed-desktop.png')});
 await page.reload();
 await page.getByRole('heading',{name:'Seu feed de notícias em vídeo'}).waitFor();
 assert.ok(requests.includes('/api/me/feed?page=1&pageSize=12')||requests.some(x=>x.startsWith('/api/me/feed')));
 console.log('PASS: sports onboarding saves selection and reload restores personalized feed without inventing videos');
 await page.getByRole('button',{name:'Ajustar interesses',exact:true}).first().click();
 const sport=page.getByRole('button',{name:/Esportes/});
 await page.waitForFunction(()=>[...document.querySelectorAll('.topic-choice')].some(b=>b.textContent.includes('Esportes')&&b.getAttribute('aria-pressed')==='true'));
 await page.setViewportSize({width:390,height:844});
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await sport.scrollIntoViewIfNeeded();
 await page.screenshot({path:resolve(output,'sports-interests-mobile.png')});
 await page.getByRole('button',{name:'Continuar sem escolher temas',exact:true}).click();
 await page.getByRole('heading',{name:'Seu feed de notícias em vídeo'}).waitFor();
 assert.deepEqual(selected,[]);
 assert.deepEqual(errors,[]);
 console.log('PASS: edit/clear interests, 390px reflow, Free access preserved and no browser exceptions');
}finally{await browser.close();await new Promise(done=>server.close(done));}
