import test from 'node:test';
import assert from 'node:assert/strict';
import { newsVisual } from '../src/news-visual.ts';
test('normalizes supported topic names and accents', () => {
  assert.equal(newsVisual('Inteligência artificial').key, 'ia');
  assert.equal(newsVisual('Ciência').key, 'ciencia');
  assert.equal(newsVisual('Brasil e mundo').key, 'brasil-e-mundo');
});
test('unknown or hostile topics use a local generic illustration', () => {
  for (const topic of [undefined, '', '<script>alert(1)</script>', 'https://example.org/photo']) {
    assert.equal(newsVisual(topic).key, 'geral');
    assert.equal(newsVisual(topic).label, 'Notícias');
  }
});
test('all product topics have a related illustration', () => {
  for (const key of ['ia','tecnologia','ciencia','espaco','economia','brasil-e-mundo','curiosidades'])
    assert.equal(newsVisual(key).key,key);
});
