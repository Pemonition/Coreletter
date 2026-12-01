import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const html = read('../src/app.html');
const icon = read('../src/topic-icon.ts');
const modal = read('../src/app/video-modal.ts');
const css = read('../src/personalized-styles.css');

test('navbar legada (topbar) não existe mais na comunidade', () => {
  assert.ok(!/class="topbar"/.test(html));
  assert.ok(!/<main[\s>]/.test(html), 'main aninhado: o shell global já tem <main>');
  assert.ok(!/\.topbar|\.brand\b/.test(css));
});
test('card do feed não renderiza <video> inline e usa o modal', () => {
  assert.ok(!/<video[\s>]/.test(html));
  assert.match(html, /openVideo\(item\)/);
  assert.match(modal, /<video #vid controls playsinline/);
});
test('todos os temas de produto têm ícone compacto', () => {
  for (const k of ['ia', 'tecnologia', 'ciencia', 'espaco', 'economia', 'brasil-e-mundo', 'curiosidades'])
    assert.ok(icon.includes(`@case ('${k}')`), k);
});
test('modal é acessível (dialog, Esc, foco)', () => {
  for (const t of ['role="dialog"', 'aria-modal="true"', 'keydown.escape', 'trapFocus', 'aria-label="Fechar vídeo"'])
    assert.ok(modal.includes(t), t);
});
test('estilos da comunidade não usam fontes que nunca são carregadas', () => {
  assert.ok(!/Manrope|DM Sans/.test(css));
});
