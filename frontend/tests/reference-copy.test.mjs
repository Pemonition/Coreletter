import test from 'node:test';
import assert from 'node:assert/strict';
import { copyReference, localAccessDate } from '../src/app/reference-copy.ts';

test('copy waits for clipboard success and writes the exact generated reference', async () => {
  let copied;
  const reference = 'CIÊNCIA avança. Portal, 3 dez. 2026.';
  const message = await copyReference(reference, { writeText: async text => { copied = text; } });
  assert.equal(copied, reference);
  assert.equal(message, 'Referência copiada.');
});

test('denied or unavailable clipboard offers manual copying instead of false success', async () => {
  assert.match(await copyReference('text'), /manualmente/);
  const denied = await copyReference('text', { writeText: async () => { throw new Error('denied'); } });
  assert.match(denied, /Não foi possível/);
  assert.doesNotMatch(denied, /Referência copiada/);
});

test('access date defaults to the reader local calendar date', () => {
  assert.equal(localAccessDate(new Date(2026, 0, 2, 23, 59)), '2026-01-02');
});
