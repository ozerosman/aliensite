import test from 'node:test';
import assert from 'node:assert/strict';
import { boost, duvarlar, kayma, sira } from '../src/scripts/gorelilik/su-an-hesap.ts';
test('yürüyen biri: Andromeda’da yaklaşık 4 gün', () => { const g = kayma(1.4); assert.ok(g > 4.2 && g < 4.3, String(g)); assert.equal(kayma(0), 0); assert.equal(kayma(-2), -kayma(2)); });
test('vagon: içeride aynı an, peronda fark v L γ', () => { for (const v of [0, 0.3, 0.7]) { const d = duvarlar(v), g = 1 / Math.sqrt(1 - v * v); assert.ok(Math.abs(d.on - d.arka - v * 2 * g) < 1e-12); } });
test('koninin dışındaki olayın sırası kişiye göre değişiyor, içindekinin değişmiyor', () => {
  const isaret = (x: number, t: number) => new Set([-0.99, -0.5, 0, 0.5, 0.99].map((v) => Math.sign(boost(x, t, v))));
  assert.equal(sira(3, 1), 'baskasi'); assert.equal(isaret(3, 1).size, 2); assert.equal(sira(1, 3), 'gelecek'); assert.deepEqual([...isaret(1, 3)], [1]); assert.equal(sira(-1, -2), 'gecmis'); assert.deepEqual([...isaret(-1, -2)], [-1]);
});
