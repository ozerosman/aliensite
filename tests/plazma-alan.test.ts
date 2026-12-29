import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NOKTA, alan, ayak, birim, boy, izle, kutuplar, type Leke, type V } from '../src/scripts/astronomi/plazma/alan.ts';

const cift = (a: number, q = 1): Leke[] => [{ yon: [Math.sin(-a), Math.cos(a), 0], q, derin: 0.05 }, { yon: [Math.sin(a), Math.cos(a), 0], q: -q, derin: 0.05 }];
const tuval = new Float32Array(NOKTA * 4);
const iz = (L: Leke[], i: number, egim: number, aci: number) => { const K = kutuplar(L, [0, 1, 0]); return izle(K, L.length, ayak(L[i], egim, aci), Math.sign(L[i].q), tuval, 0); };

test('ayak yüzeyde, dik çıkan çizgi lekenin tam üstünde', () => {
  const [a] = cift(0.15); assert.ok(Math.abs(boy(ayak(a, 0.7, 2)) - 1) < 1e-3); const p = birim(ayak(a, 0, 0)); a.yon.forEach((v, i) => assert.ok(Math.abs(v - p[i]) < 1e-9));
});
test('kapalı halka zıt kutupta bitiyor, iki yönden de', () => {
  const L = cift(0.15); let kapali = 0;
  for (let i = 0; i < 12; i++) { const r = iz(L, 0, 0.8, i * 0.52); if (r.son >= 0) { kapali++; assert.equal(r.son, 1); } const g = iz(L, 1, 0.8, i * 0.52); if (g.son >= 0) assert.equal(g.son, 0); }
  assert.ok(kapali >= 8, `${kapali}`);
});
test('ayaklar uzaklaştıkça halka yükseliyor; akıyı büyütmek biçimi değiştirmiyor', () => {
  const t = [0.08, 0.14, 0.2].map((a) => iz(cift(a), 0, 0.6, 0).tepe); assert.ok(t[0] < t[1] && t[1] < t[2], t.join());
  assert.ok(Math.abs(iz(cift(0.14, 5), 0, 0.6, 0).tepe - t[1]) < 1e-9);
});
test('izlenen yol alana teğet', () => {
  const L = cift(0.15), K = kutuplar(L, [0, 1, 0]); iz(L, 0, 0.7, 0.3); let en = 1;
  for (let i = 2; i < 25; i++) { const j = i * 4, d = birim([tuval[j + 4] - tuval[j - 4], tuval[j + 5] - tuval[j - 3], tuval[j + 6] - tuval[j - 2]]), b = birim(alan(K, tuval[j], tuval[j + 1], tuval[j + 2], [0, 0, 0] as V)); if (tuval[j + 7] > tuval[j + 3]) en = Math.min(en, d[0] * b[0] + d[1] * b[1] + d[2] * b[2]); }
  assert.ok(en > 0.985, `${en}`);
});
test('artan akının eşi öbür yüzde: toplam sıfır; tek lekenin dik çizgisi uzaya açılıyor', () => {
  const L: Leke[] = [{ yon: [0, 1, 0], q: 1, derin: 0.05 }], K = kutuplar(L, [0, 1, 0]); assert.equal(K.reduce((t, k) => t + k[3], 0), 0); assert.ok(K[1][1] < 0); assert.equal(iz(L, 0, 0.1, 0).son, -1);
});
