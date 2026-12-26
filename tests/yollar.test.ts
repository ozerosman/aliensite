import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { yollar } from '../src/data/yollar.ts';

test('her durağın sayfası var, yolların kimliği tek, bir yolda sayfa bir kez geçiyor', () => {
  assert.equal(new Set(yollar.map((y) => y.id)).size, yollar.length);
  for (const y of yollar) {
    assert.ok(y.duraklar.length >= 3, y.id);
    assert.equal(new Set(y.duraklar.map((d) => d.sayfa)).size, y.duraklar.length, y.id);
    for (const d of y.duraklar) assert.ok(existsSync(new URL(`../src/content/${d.sayfa}.mdx`, import.meta.url)), d.sayfa);
  }
});
test('yollar bölümleri birbirine bağlıyor', () => {
  const cok = yollar.filter((y) => new Set(y.duraklar.map((d) => d.sayfa.split('/')[0])).size > 1);
  assert.ok(cok.length >= 9, String(cok.length));
});
