import { createServer } from 'node:http';
import { readFile, mkdir, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

// Runs against the real Angular build with a synthetic API. No production access.
const modulePath = process.env.PLAYWRIGHT_MODULE_PATH;
const { chromium } = await import(modulePath ? pathToFileURL(modulePath).href : 'playwright');
const root = resolve('frontend/dist/radarplural/browser');
const output = resolve(process.env.APPEARANCE_QA_OUTPUT || 'artifacts/appearance-qa');
await mkdir(output, { recursive: true });
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/api/')) {
      res.setHeader('Content-Type', 'application/json');
      if (url.pathname === '/api/auth/me') return res.end(JSON.stringify({ id:'qa-fictional',displayName:'QA fictício',email:'qa@example.invalid',isAdmin:false }));
      if (url.pathname === '/api/me/usage') return res.end(JSON.stringify({ planId:'plus',planName:'Plus',used:0,quota:60 }));
      if (url.pathname === '/api/plans') return res.end(JSON.stringify({ plans:[] }));
      return res.end(JSON.stringify({ items:[],total:0 }));
    }
    let file = resolve(root, '.' + decodeURIComponent(url.pathname));
    if (file !== root && !file.startsWith(root + sep)) { res.writeHead(403); return res.end(); }
    if (!(await stat(file).catch(() => null))?.isFile()) file = resolve(root, 'index.html');
    const mime = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'};
    res.setHeader('Content-Type',mime[extname(file)] || 'application/octet-stream');
    res.end(await readFile(file));
  } catch { res.writeHead(500); res.end(); }
});
await new Promise(done => server.listen(0,'127.0.0.1',done));
const browser = await chromium.launch({ headless:true, channel:process.env.APPEARANCE_BROWSER_CHANNEL || 'msedge' });
const errors = [];
try {
  const page = await browser.newPage({ viewport:{width:1280,height:800} });
  await page.addInitScript(()=>localStorage.setItem('cl_quick_start_v1','seen'));
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', async route => {
    if (new URL(route.request().url()).hostname !== '127.0.0.1') return route.abort();
    return route.continue();
  });
  await page.goto(`http://127.0.0.1:${server.address().port}`);
  await page.getByRole('button',{name:'Aparência',exact:true}).click();
  const dialog = page.getByRole('dialog',{name:'Aparência',exact:true});
  await dialog.waitFor();
  assert.equal(await dialog.evaluate(d=>d.matches(':modal')),true);
  assert.equal(await page.evaluate(()=>document.activeElement?.textContent.trim()),'Fechar');
  assert.equal(await dialog.evaluate(d => { document.querySelector('header a').focus(); return d.contains(document.activeElement); }),true,'background must be inert');
  for (let i=0;i<35;i++) {
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(()=>document.activeElement===document.body || !!document.activeElement.closest('dialog')),true,'Tab must not focus the background');
  }
  for (let i=0;i<8;i++) await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Escape');
  await dialog.waitFor({state:'detached'});
  assert.equal(await page.evaluate(()=>document.activeElement?.textContent.trim()),'Aparência');
  console.log('PASS: native modal, initial focus, inert background, Tab/Shift+Tab and Escape focus restoration');

  await page.getByRole('button',{name:'Aparência',exact:true}).click();
  await dialog.getByRole('heading',{name:'Aparência',exact:true}).click();
  assert.equal(await dialog.isVisible(),true,'inside click must not close');
  await page.mouse.click(10,400);
  await dialog.waitFor({state:'detached'});
  assert.equal(await page.evaluate(()=>document.activeElement?.textContent.trim()),'Aparência');
  console.log('PASS: content click keeps open; backdrop closes and restores focus');

  const themes=['Padrão','Jornal antigo','Editorial','Streaming','Aurora','Oceano','Pôr do sol'];
  await page.getByRole('button',{name:'Aparência',exact:true}).click();
  for (const theme of themes) {
    await dialog.getByRole('button',{name:new RegExp('^'+theme)}).click();
    for (const mode of ['Claro','Escuro']) {
      const control = dialog.getByRole('button',{name:new RegExp('^'+mode)});
      await control.click();
      await page.waitForFunction(mode => [...document.querySelectorAll('dialog button')].some(b=>b.textContent.trim().startsWith(mode) && b.getAttribute('aria-pressed')==='true'),mode);
      assert.equal(await control.getAttribute('aria-pressed'),'true');
      assert.match(await control.textContent(),/Selecionado/);
      assert.equal(await dialog.evaluate(d=>d.matches(':modal')),true);
    }
  }
  await page.screenshot({path:resolve(output,'desktop-dark.png')});
  console.log('PASS: seven themes and both modes stay usable with textual selection');

  await page.emulateMedia({reducedMotion:'reduce',forcedColors:'active'});
  await dialog.getByRole('button',{name:'Fechar',exact:true}).focus();
  await page.keyboard.press('Tab');
  await page.waitForFunction(()=>document.activeElement.matches(':focus-visible'));
  assert.notEqual(await page.evaluate(()=>getComputedStyle(document.activeElement).outlineStyle),'none');
  await page.emulateMedia({forcedColors:'none'});
  for (const width of [390,320]) {
    await page.setViewportSize({width,height:700});
    assert.equal(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1),true,'dialog must reflow without horizontal scrolling');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await dialog.getByRole('button',{name:'Fechar',exact:true}).scrollIntoViewIfNeeded();
  }
  await page.screenshot({path:resolve(output,'mobile-dark.png')});
  console.log('PASS: 390px/320px reflow, reduced-motion and forced-color focus styles');
  await page.setViewportSize({width:1280,height:800});
  await page.evaluate(()=>document.documentElement.style.zoom='2');
  assert.equal(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1),true);
  assert.equal(await dialog.evaluate(d=>d.getBoundingClientRect().width<=innerWidth),true);
  await dialog.getByRole('button',{name:'Fechar',exact:true}).scrollIntoViewIfNeeded();
  console.log('PASS: 200% CSS zoom preserves dialog reflow and close control (browser zoom still requires manual QA)');
  await page.evaluate(()=>document.documentElement.style.zoom='');
  await dialog.getByRole('button',{name:'Fechar',exact:true}).click();
  await dialog.waitFor({state:'detached'});

  await page.route('**/api/me/usage',route=>route.fulfill({json:{planId:'free',planName:'Grátis',used:0,quota:3}}));
  await page.reload();
  await page.getByRole('button',{name:'Aparência',exact:true}).click();
  await dialog.getByText('Free: tema Padrão, modos e filtros disponíveis').waitFor();
  assert.equal(await dialog.getByRole('button',{name:/^Aurora/}).count(),0);
  await dialog.getByText('Conhecer temas do Plus').click();
  await dialog.getByRole('link',{name:'Comparar planos e limites'}).click();
  await page.waitForURL('**/planos');
  assert.equal(await page.getByRole('dialog').count(),0);
  assert.equal(await page.locator('html').evaluate(h=>getComputedStyle(h).overflowY),'scroll');
  assert.deepEqual(errors,[]);
  console.log('PASS: Free restrictions preserved; plans link closes modal and unlocks scrolling; no browser errors');
} finally {
  await browser.close();
  await new Promise(done=>server.close(done));
}
