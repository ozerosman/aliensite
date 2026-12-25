import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/scripts/tezgah/gradyan.ts';
import { alanDerle } from '../src/scripts/tezgah/lagrange.ts';
const kur = (id: string) => { const o = G.gOrnekBul(id)!; return { o, ...alanDerle(o.f).bagla(o.p ?? {}) }; };
const yakin = (a: number, b: number, e = 1e-9) => assert.ok(Math.abs(a - b) <= e, `${a} ≠ ${b}`);

test('örneklerin gradyanı elle türetilenle aynı', () => {
  const [x, y] = [0.7, -0.4];
  const E = 3 * Math.exp(-(x * x + y * y) / 2);
  const el: Record<string, [number, number]> = {
    tepe: [-x * E, -y * E], vadi: [x / 2, 3 * y], eyer: [x, -y], 'iki-cukur': [2 * x ** 3 - 3 * x + 0.5, 2 * y],
    muz: [-(1 - x) - 8 * x * (y - x * x), 4 * (y - x * x)],
    cukurlar: [x / 3 + (2 * Math.sin(2 * x) * Math.cos(2 * y)) / 1.5, y / 3 + (2 * Math.cos(2 * x) * Math.sin(2 * y)) / 1.5],
  };
  for (const o of G.GORNEKLER) { const g = kur(o.id).grad(x, y); yakin(g[0], el[o.id][0]); yakin(g[1], el[o.id][1]); }
});
test('adım sınırı 2/λ: hemen altında yaklaşıyor, hemen üstünde dağılıyor', () => {
  const { grad } = kur('vadi'); // λ = 1/2 ve 3
  yakin(G.adimSiniri(grad, 1, 1)!, 2 / 3, 1e-6);
  const son = (h: number) => { let p: [number, number] = [2.4, 1.3]; for (let i = 0; i < 400; i++) p = G.inisAdimi(grad, ...p, h); return Math.hypot(...p); };
  assert.ok(son(0.66) < 1e-3); assert.ok(son(0.675) > 10);
  assert.equal(G.adimSiniri(kur('tepe').grad, 0, 0), null);
});
test('sürtünmesiz parçacıkta enerji korunuyor', () => {
  const { f, grad } = kur('iki-cukur');
  let s: G.Hal = { x: 1.7, y: 1.2, vx: 0, vy: 0 };
  const E = G.enerji(f, s);
  for (let i = 0; i < 20000; i++) { s = G.fizikAdimi(grad, s, 0, 0.004); }
  yakin(G.enerji(f, s), E, 2e-3);
});
test('büyük sürtünme gradyan inişine dönüşüyor: yol, h = dt/γ adımlı inişle aynı', () => {
  const { grad } = kur('muz'), gama = 60, dt = 0.002;
  let s: G.Hal = { x: -1.4, y: 1.6, vx: 0, vy: 0 }, p: [number, number] = [-1.4, 1.6];
  for (let i = 0; i < 60000; i++) { s = G.fizikAdimi(grad, s, gama, dt); p = G.inisAdimi(grad, ...p, dt / gama); if (i % 5000 === 4999) assert.ok(Math.hypot(s.x - p[0], s.y - p[1]) < 0.02, String(i)); }
});
test('iki çukur: aynı iniş başladığı yere göre farklı çukurda kalıyor', () => {
  const { f, grad } = kur('iki-cukur');
  const in_ = (x: number) => { let p: [number, number] = [x, 1]; for (let i = 0; i < 2000; i++) p = G.inisAdimi(grad, ...p, 0.08); return p; };
  const a = in_(1.7), b = in_(-1.7);
  assert.ok(a[0] > 0.5 && b[0] < -0.5 && f(...a) > f(...b) + 0.5);
});
