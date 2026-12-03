import { createServer } from 'node:http';
import { readFile, stat, mkdir } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE_PATH ? pathToFileURL(process.env.PLAYWRIGHT_MODULE_PATH).href : 'playwright');
const root = resolve('frontend/dist/radarplural/browser');
const output = resolve('artifacts/abnt-reference-qa');
await mkdir(output, { recursive: true });
let plan = 'plus', signedIn = true, lastAccessDate;
const item = { id: '00000000-0000-0000-0000-000000000001', sourceId: 'fixture', sourceName: 'Jornal Exemplo', topic: 'tecnologia', title: 'O futuro da ciência', url: 'https://example.invalid/noticia', summary: 'Notícia fictícia para verificar referências.', publishedAt: '2026-11-21T10:00:00Z', collectedAt: '2026-12-03T10:00:00Z' };
const reference = 'O FUTURO da ciência. Jornal Exemplo, [S. l.], 21 nov. 2026. Disponível em: https://example.invalid/noticia. Acesso em: 3 dez. 2026.';
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/api/')) {
      res.setHeader('Content-Type', 'application/json');
      if (url.pathname === '/api/auth/me') {
        if (!signedIn) { res.statusCode = 401; return res.end('{}'); }
        return res.end(JSON.stringify({ id: 'qa', displayName: 'Pessoa fictícia', email: 'qa@example.invalid', isAdmin: false }));
      }
      if (url.pathname === '/api/me/usage') return res.end(JSON.stringify({ planId: plan, planName: plan === 'plus' ? 'Plus' : 'Grátis', used: 0, quota: 20 }));
      if (url.pathname === '/api/topics') return res.end(JSON.stringify({ items: [{ id: 'tecnologia', label: 'Tecnologia' }] }));
      if (url.pathname === '/api/news') return res.end(JSON.stringify({ items: [item], total: 1 }));
      if (url.pathname === '/api/me/interests') return res.end(JSON.stringify({ topics: ['tecnologia'] }));
      if (url.pathname === '/api/me/feed') return res.end(JSON.stringify({ mode: 'interests', topics: ['tecnologia'], items: [{ ...item, sourceCount: 1, itemCount: 1, lastPublishedAt: item.publishedAt, sources: [item], video: { status: 'not_generated', url: null } }], total: 1, page: 1, pageSize: 12 }));
      if (url.pathname.endsWith('/reference')) {
        if (plan !== 'plus') { res.statusCode = 403; return res.end(JSON.stringify({ error: 'Referências ABNT estão disponíveis no plano Plus.' })); }
        lastAccessDate = url.searchParams.get('accessedOn');
        return res.end(JSON.stringify({ text: reference, standard: 'ABNT NBR 6023:2025', needsReview: true, missingFields: ['authorship'], warnings: ['Autoria não coletada: confira a assinatura na fonte.'] }));
      }
      return res.end(JSON.stringify({ items: [], total: 0 }));
    }
    let file = resolve(root, '.' + decodeURIComponent(url.pathname));
    if (file !== root && !file.startsWith(root + sep)) { res.writeHead(403); return res.end(); }
    if (!(await stat(file).catch(() => null))?.isFile()) file = resolve(root, 'index.html');
    res.setHeader('Content-Type', ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' })[extname(file)] || 'application/octet-stream');
    res.end(await readFile(file));
  } catch { res.writeHead(500); res.end(); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ headless: true, channel: process.env.APPEARANCE_BROWSER_CHANNEL || 'msedge' });
const errors = [];
async function pageFor(options = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 850 }, ...options });
  await context.addInitScript(() => localStorage.setItem('cl_quick_start_v1', 'seen'));
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
  return { page, context };
}
async function generate(page) {
  await page.getByRole('button', { name: 'Referência ABNT · Plus', exact: true }).first().click();
  const panel = page.getByRole('region', { name: 'Gerar referência da notícia' }).first();
  await panel.getByLabel('Data de acesso à fonte', { exact: true }).fill('2026-12-03');
  await panel.getByRole('button', { name: 'Gerar referência', exact: true }).click();
  await panel.getByText('Rascunho para revisão', { exact: false }).waitFor();
  assert.equal(await panel.locator('textarea').inputValue(), reference);
  return panel;
}
try {
  const { page, context } = await pageFor();
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base });
  await page.goto(base);
  const panel = await generate(page);
  assert.equal(lastAccessDate, '2026-12-03');
  await panel.getByRole('button', { name: 'Copiar referência', exact: true }).click();
  await page.getByText('Referência copiada.', { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), reference);
  await page.screenshot({ path: resolve(output, 'plus-desktop.png') });
  console.log('PASS: Plus generation uses confirmed access date, shows metadata warnings, copies exact text to real browser clipboard');

  // The browser can have stale plan UI; the server remains authoritative.
  plan = 'free';
  await panel.getByRole('button', { name: 'Gerar referência', exact: true }).click();
  await page.getByRole('link', { name: 'Referências ABNT disponíveis no Plus: conhecer planos' }).first().waitFor();
  assert.equal(await page.locator('app-abnt-reference textarea').count(), 0);
  await page.getByRole('link', { name: 'Referências ABNT disponíveis no Plus: conhecer planos' }).first().click();
  await page.waitForURL('**/planos');
  await context.close();
  console.log('PASS: plan revocation clears generated reference and Free CTA opens real plans page');

  plan = 'plus';
  const mobile = await pageFor({ viewport: { width: 320, height: 850 } });
  await mobile.context.addInitScript(() => {
    localStorage.setItem('cl_dark', '1');
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => { throw new Error('Permission denied'); } } });
  });
  await mobile.page.goto(base);
  const mobilePanel = await generate(mobile.page);
  await mobilePanel.getByRole('button', { name: 'Copiar referência', exact: true }).click();
  await mobile.page.getByText('Não foi possível copiar automaticamente.', { exact: false }).waitFor();
  assert.equal(await mobilePanel.locator('textarea').getAttribute('readonly'), '');
  assert.equal(await mobile.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await mobilePanel.screenshot({ path: resolve(output, 'plus-mobile-dark-manual-copy.png') });
  await mobile.context.close();
  console.log('PASS: 320px dark reflow, denied clipboard leaves readable/selectable manual copy');

  const radar = await pageFor();
  await radar.page.goto(base + '/personalizado');
  try { await radar.page.locator('.video-sources summary').click(); }
  catch (error) { console.log(await radar.page.locator('body').innerText(), errors); throw error; }
  await generate(radar.page);
  await radar.context.close();
  console.log('PASS: reference component also generates from source headlines inside personalized radar');

  signedIn = false;
  const guest = await pageFor();
  await guest.page.goto(base);
  await guest.page.getByRole('link', { name: 'Referências ABNT disponíveis no Plus: conhecer planos' }).first().waitFor();
  assert.equal(await guest.page.getByRole('button', { name: 'Gerar referência', exact: true }).count(), 0);
  await guest.context.close();
  assert.deepEqual(errors, []);
  console.log('PASS: anonymous visitors see Plus indicator without generator; zero browser exceptions');
} finally {
  await browser.close();
  await new Promise(done => server.close(done));
}
