import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { chunk, formatLikes, likeKey, toggled, MAX_IDS } from '../src/app/like-utils.ts';

const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('toggled: curtir soma 1, descurtir subtrai e nunca fica negativo', () => {
  assert.deepEqual(toggled(undefined), { count: 1, liked: true });
  assert.deepEqual(toggled({ count: 4, liked: false }), { count: 5, liked: true });
  assert.deepEqual(toggled({ count: 5, liked: true }), { count: 4, liked: false });
  assert.deepEqual(toggled({ count: 0, liked: true }), { count: 0, liked: false });
});

test('formatLikes: zero some, mil vira formato compacto pt-BR', () => {
  assert.equal(formatLikes(undefined), '');
  assert.equal(formatLikes(0), '');
  assert.equal(formatLikes(7), '7');
  assert.equal(formatLikes(999), '999');
  assert.match(formatLikes(1200), /^1,2\s?mil$/);
});

test('chunk respeita o limite de ids do backend', () => {
  const ids = Array.from({ length: 120 }, (_, i) => String(i));
  const parts = chunk(ids, MAX_IDS);
  assert.deepEqual(parts.map(p => p.length), [50, 50, 20]);
  assert.equal(MAX_IDS, 50);
  assert.deepEqual(chunk([], 50), []);
});

test('likeKey separa tipos com o mesmo id', () => {
  assert.notEqual(likeKey('story', 'x'), likeKey('news', 'x'));
});

// O botão só é "discreto e temático" se não trouxer cor fixa: tudo vem das variáveis do tema.
test('like-button usa só variáveis de tema (sem cores fixas) e tem foco/acessibilidade', () => {
  const src = read('../src/app/like-button.ts');
  const style = src.slice(src.indexOf('styles:'));
  assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(style), 'cor hexadecimal fixa no estilo do botão');
  assert.ok(!/rgba?\(/.test(style), 'rgb()/rgba() fixo no estilo do botão');
  for (const t of ['var(--accent)', 'var(--muted)', 'var(--radius-s', 'focus-visible', 'aria-pressed', 'forced-colors'])
    assert.ok(src.includes(t), t);
});

test('gradiente do coração existe e usa as paradas do tema', () => {
  const html = read('../src/index.html');
  assert.match(html, /id="like-grad"/);
  for (const v of ['--g1', '--g2', '--g3']) assert.ok(html.includes(`var(${v})`), v);
});

test('curtir aparece em todos os tipos de card', () => {
  assert.match(read('../src/app/story.ts'), /app-like-button[^>]*\[kind\]="'story'"/);
  assert.match(read('../src/app/feed.ts'), /app-like-button[^>]*\[kind\]="'news'"/);
  assert.match(read('../src/app/saved.ts'), /app-like-button[^>]*\[kind\]="'news'"/);
  const html = read('../src/app.html');
  assert.equal((html.match(/\[kind\]="'story'"/g) ?? []).length, 2);
  assert.match(html, /\[kind\]="'post'"/);
});

test('texto do feed não promete mais "sem curtidas"', () => {
  assert.ok(!/Sem curtidas/.test(read('../src/app/feed.ts')));
});
