import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
function luminance(hex) {
  const rgb = hex.match(/[a-f\d]{2}/gi).map(x => parseInt(x,16)/255).map(x => x <= .04045 ? x/12.92 : ((x+.055)/1.055)**2.4);
  return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;
}
const ratio = (a,b) => (Math.max(luminance(a),luminance(b))+.05)/(Math.min(luminance(a),luminance(b))+.05);
test('theme text and accent buttons meet WCAG AA for normal text', () => {
  let count = 0, gradients = 0;
  for (const [,selector,body] of css.matchAll(/([^{}]+)\{([^{}]+)\}/g)) {
    const vars = Object.fromEntries([...body.matchAll(/--([\w-]+):\s*(#[a-f\d]{6})/gi)].map(m=>[m[1],m[2]]));
    if (!vars.accent || !vars.paper) continue;
    const foreground = selector.includes('.dark') ? vars.paper : '#FFFFFF';
    assert.ok(ratio(vars.accent,foreground)>=4.5, `${selector}: accent button`);
    for (const text of ['ink','muted']) for (const bg of ['paper','surface'])
      assert.ok(ratio(vars[text],vars[bg])>=4.5, `${selector}: ${text} on ${bg}`);
    // Gradiente: o texto do botão fica legível em todas as paradas, e o título em gradiente também, sobre papel e superfície.
    for (const stop of ['g1','g2','g3']) if (vars[stop]) {
      assert.ok(ratio(vars[stop],foreground)>=4.5, `${selector}: button text on ${stop}`);
      for (const bg of ['paper','surface']) assert.ok(ratio(vars[stop],vars[bg])>=4.5, `${selector}: ${stop} title on ${bg}`);
      gradients++;
    }
    count++;
  }
  assert.equal(count,14);
  assert.equal(gradients,18);
});
