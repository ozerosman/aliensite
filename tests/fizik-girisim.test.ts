import test from 'node:test';
import assert from 'node:assert/strict';
import { HALKA, halkaSayisi, siddet } from '../src/scripts/fizik-halka.ts';
test('ayna yarım dalga boyu kayınca desen kendini tekrarlar ve bir halka doğar', () => {
  const nm = 632.8;
  for (const u of [0, 0.3, 0.8]) assert.ok(Math.abs(siddet(u, 100, nm) - siddet(u, 100 + nm / 2, nm)) < 1e-9);
  assert.ok(Math.abs(halkaSayisi(nm / 2, nm) - 1) < 1e-12);
  assert.ok(siddet(0, nm / 4, nm) < 1e-9 && siddet(0, 0, nm) > 1 - 1e-9);
});
test('d büyüyünce halkalar dışa yürür', () => {
  const nm = 632.8, yer = (d: number) => Math.sqrt((2 * d) / nm / HALKA); // merkezdeki parlak halkanın yeri
  assert.ok(yer(200) > yer(100));
  assert.ok(Math.abs(siddet(yer(200), 200, nm) - 1) < 1e-9);
});
