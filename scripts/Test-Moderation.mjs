import { createServer } from 'node:http';
import { readFile, stat, mkdir } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const { chromium }=await import(process.env.PLAYWRIGHT_MODULE_PATH?pathToFileURL(process.env.PLAYWRIGHT_MODULE_PATH).href:'playwright');
const root=resolve('frontend/dist/radarplural/browser');
const output=resolve(process.env.QUICK_START_QA_OUTPUT||'artifacts/moderation-qa');
await mkdir(output,{recursive:true});
let signedIn=true;
const submission={id:'11111111-1111-1111-1111-111111111111',authorId:'qa',authorName:'Pessoa fictícia',title:'Descoberta para revisão',url:'https://example.org/article',topic:'Esportes',type:'article',comment:'Conteúdo sintético de QA',createdAt:'2026-12-03T12:00:00Z',moderationStatus:'pending',isSaved:false};
let admin=false;

const server=createServer(async(req,res)=>{
 try {
  const url=new URL(req.url,'http://localhost');
  if(url.pathname.startsWith('/api/')){
   res.setHeader('Content-Type','application/json');
   if(url.pathname==='/api/auth/me'){
    if(!signedIn){res.statusCode=401;return res.end('{}');}
    return res.end(JSON.stringify({id:'qa',displayName:'Pessoa fictícia',email:'qa@example.invalid',isAdmin:admin}));
   }
   if(url.pathname==='/api/posts/mine')return res.end(JSON.stringify({items:[submission],total:1}));
   if(url.pathname==='/api/moderation/reports')return res.end('[]');
   if(url.pathname==='/api/moderation/submissions')return res.end(JSON.stringify({items:submission.moderationStatus==='pending'?[submission]:[],total:1}));
   if(url.pathname.endsWith('/decision')){
    let body='';for await(const part of req)body+=part;
    const decision=JSON.parse(body);submission.moderationStatus=decision.decision;submission.moderationReason=decision.reason;
    res.statusCode=204;return res.end();
   }
   if(url.pathname==='/api/me/usage')return res.end(JSON.stringify({planId:'free',planName:'Grátis',used:0,quota:3}));
   if(url.pathname==='/api/topics')return res.end(JSON.stringify({items:[{id:'esportes',label:'Esportes'},{id:'ia',label:'Inteligência artificial'}]}));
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
 await page.addInitScript(()=>localStorage.setItem('cl_quick_start_v1','seen'));
 await page.goto(base+'/personalizado');
 await page.getByRole('button',{name:'Minhas publicações'}).click();
 await page.getByText('Descoberta para revisão',{exact:false}).first().waitFor();
 await page.getByText('Pendente de revisão',{exact:true}).waitFor();
 assert.equal(await page.getByRole('button',{name:'Denunciar',exact:true}).count(),0);
 assert.equal(await page.getByRole('button',{name:'Moderação',exact:false}).count(),0);
 await page.screenshot({path:resolve(output,'author-pending.png')});
 admin=true;await page.reload();
 await page.getByRole('button',{name:'Moderação',exact:false}).click();
 await page.getByRole('button',{name:'Aprovar publicação'}).waitFor();
 await page.getByLabel('Motivo da recusa').fill('Link sem contexto suficiente para a comunidade.');
 await page.getByRole('button',{name:'Recusar publicação'}).click();
 await page.getByText('Nenhuma publicação pendente.',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Minhas publicações'}).click();
 await page.getByText('Link sem contexto suficiente para a comunidade.',{exact:false}).waitFor();
 await page.setViewportSize({width:390,height:844});
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await page.screenshot({path:resolve(output,'author-rejected-mobile.png')});
 assert.deepEqual(errors,[]);
 console.log('PASS: author status, private review feedback, admin rejection action, no pending social actions, mobile no overflow (synthetic API; real authorization in .NET tests).');
}finally{await browser.close();await new Promise(done=>server.close(done));}
