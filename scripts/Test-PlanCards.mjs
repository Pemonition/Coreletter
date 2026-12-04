import { createServer } from 'node:http';
import { readFile, mkdir, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

// Built Angular app with fictional API data. Never accesses production.
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE_PATH ? pathToFileURL(process.env.PLAYWRIGHT_MODULE_PATH).href : 'playwright');
const root = resolve('frontend/dist/radarplural/browser');
const output = resolve(process.env.PLAN_QA_OUTPUT || 'artifacts/plan-cards-qa');
await mkdir(output, { recursive: true });
let identity = 'visitor';
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/api/')) {
      res.setHeader('Content-Type', 'application/json');
      if (url.pathname === '/api/auth/me') {
        if (identity === 'visitor') { res.writeHead(401); return res.end('{}'); }
        return res.end(JSON.stringify({ id: 'fictional', displayName: 'QA fictício', email: 'qa@example.invalid', isAdmin: false }));
      }
      if (url.pathname === '/api/me/usage') return res.end(JSON.stringify({ planId: identity, planName: identity === 'plus' ? 'Plus' : 'Grátis', used: 0, quota: identity === 'plus' ? 60 : 3 }));
      if (url.pathname === '/api/plans') return res.end(JSON.stringify({ plans: [{ id: 'free', name: 'Grátis', monthlyPrice: 0, monthlyComparisons: 3 }, { id: 'plus', name: 'Plus', monthlyPrice: 9.90, monthlyComparisons: 60 }] }));
      return res.end(JSON.stringify({ items: [], total: 0 }));
    }
    let file = resolve(root, '.' + decodeURIComponent(url.pathname));
    if (file !== root && !file.startsWith(root + sep)) { res.writeHead(403); return res.end(); }
    if (!(await stat(file).catch(() => null))?.isFile()) file = resolve(root, 'index.html');
    res.setHeader('Content-Type', ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' })[extname(file)] || 'application/octet-stream');
    res.end(await readFile(file));
  } catch { res.writeHead(500); res.end(); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const browser = await chromium.launch({ headless: true, channel: process.env.APPEARANCE_BROWSER_CHANNEL || 'msedge' });
const errors = [];
try {
  for (identity of ['visitor', 'free', 'plus']) {
    const page = await browser.newPage();
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem('cl_quick_start_v1', 'seen'));
    await page.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
    for (const width of [1280, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`http://127.0.0.1:${server.address().port}/planos`);
      const plans = page.locator('app-plans');
      await plans.getByRole('heading', { name: 'Plus', exact: true }).waitFor();
      await page.waitForTimeout(100);
      const cards = plans.locator('section');
      assert.equal(await cards.count(), 2);
      const free = cards.nth(0), plus = cards.nth(1);
      assert.match(await plus.innerText(), /R\$\s*9,90/);
      assert.equal(await plus.getByText('Tudo o que está incluso no Free +', { exact: true }).count(), 1);
      assert.equal(await plus.locator('li').count(), 3);
      await plus.getByText('Gerador de referências ABNT com cópia e avisos para revisão', {exact:true}).waitFor();
      assert.match(await plus.innerText(), /60 comparações novas/);
      assert.match(await plans.innerText(), /sem cobrança ou contratação/);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${identity}/${width}: overflow`);
      if (identity === 'visitor') assert.equal(await plans.getByRole('link', { name: 'Criar conta', exact: true }).count(), 2);
      if (identity === 'free') {
        assert.match(await free.innerText(), /Seu plano atual/);
        assert.match(await plus.innerText(), /pagamento ainda não está disponível/);
      }
      if (identity === 'plus') assert.match(await plus.innerText(), /Seu plano atual/);
      const bounds = await cards.evaluateAll(elements => elements.map(e => { const r = e.getBoundingClientRect(); const action = e.lastElementChild.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, actionBottom: action.bottom }; }));
      if (width === 1280) {
        assert.ok(Math.abs(bounds[0].top - bounds[1].top) < 1);
        assert.ok(Math.abs(bounds[0].bottom - bounds[1].bottom) < 1);
        assert.ok(Math.abs(bounds[0].actionBottom - bounds[1].actionBottom) < 1);
      } else assert.ok(bounds[1].top >= bounds[0].bottom, 'mobile cards must stack');
      if (identity === 'free' && width !== 320) await page.screenshot({ path: resolve(output, `plans-free-${width}.png`), fullPage: true });
    }
    await page.close();
  }
  assert.deepEqual(errors, []);
  console.log('PASS: price, concise benefits, no billing, visitor/Free/Plus status, aligned desktop cards and 390/320px mobile layout.');
} finally { await browser.close(); await new Promise(done => server.close(done)); }
