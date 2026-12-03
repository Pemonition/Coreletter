import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE_PATH ? pathToFileURL(process.env.PLAYWRIGHT_MODULE_PATH).href : 'playwright');

const output = resolve('artifacts/offline-presentation-qa');
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true, channel: 'msedge' });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
  const requests = [], errors = [];
  page.on('request', r => { if (!r.url().startsWith('file:')) requests.push(r.url()); });
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(pathToFileURL(resolve('docs/presentation-2026-12-03/coreletter-presentation.html')).href);
  assert.equal(await page.locator('.slide').count(), 10);
  assert.equal(await page.locator('.slide:visible').count(), 1);
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.keyboard.press('Home');
    for (let i = 0; i < 10; i++) {
      assert.equal(await page.locator('.slide:visible').getAttribute('id'), `slide-${i + 1}`);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      if (i < 9) await page.keyboard.press('ArrowRight');
    }
  }
  await page.keyboard.press('Home');
  assert.equal(await page.getByRole('button', { name: 'Slide anterior', exact: true }).isDisabled(), true);
  await page.keyboard.press('PageDown');
  assert.equal(await page.locator('.slide:visible').getAttribute('id'), 'slide-2');
  await page.keyboard.press('PageUp');
  await page.keyboard.press('End');
  assert.equal(await page.getByRole('button', { name: 'Próximo slide', exact: true }).isDisabled(), true);
  await page.keyboard.press('n');
  assert.equal(await page.getByRole('button', { name: 'Notas', exact: true }).getAttribute('aria-expanded'), 'true');
  assert.equal(await page.locator('.notes:visible').count(), 1);
  await page.keyboard.press('n');
  assert.equal(await page.locator('.notes:visible').count(), 0);
  await page.keyboard.press('Home');
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.tagName), 'BUTTON');
  assert.equal(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches), true);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.keyboard.press('End');
  await page.screenshot({ path: resolve(output, 'closing-desktop.png'), fullPage: true });
  await page.keyboard.press('Home');
  await page.screenshot({ path: resolve(output, 'cover-desktop.png'), fullPage: true });
  await page.emulateMedia({ media: 'print' });
  assert.equal(await page.locator('.slide:visible').count(), 10);
  assert.equal(await page.locator('.notes:visible').count(), 10);
  await page.pdf({ path: resolve(output, 'print-review.pdf'), preferCSSPageSize: true });
  assert.deepEqual(requests, []);
  assert.deepEqual(errors, []);
  console.log('PASS: 10 offline slides, keyboard navigation, notes, focus, print, reduced motion, desktop/mobile overflow, zero network requests.');
} finally { await browser.close(); }
