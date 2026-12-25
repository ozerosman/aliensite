import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/scripts/fizik/goruntu.ts';
const y = (a: number, b: number, e: number, m = '') => assert.ok(Math.abs(a - b) < e, `${m} ${a} ≠ ${b}`);
test('doğru görüntüyle küre yüzeyi her yerde sıfır volt; başka yerde değil', () => {
  for (const a of [1.1, 2, 8]) { assert.ok(G.yuzeyHatasi(a, G.dogruGoruntu(a)) < 1e-9); assert.ok(G.yuzeyHatasi(a, { q: -1 / a, b: 0.9 / a }) > 1e-3); }
});
test('yüzey yükünün toplamı q′; yüzeyde alan dik ve E = 4πσ', () => {
  for (const a of [1.2, 2, 5]) {
    let t = 0; const N = 40000; for (let i = 0; i < N; i++) t += G.sigma(a, -1 + (2 * (i + 0.5)) / N) * 2 * Math.PI * (2 / N);
    y(t, -1 / a, 1e-6);
    for (const th of [0.3, 1.2, 2.8]) { const c = Math.cos(th), s = Math.sin(th), e = G.alan(a, G.dogruGoruntu(a), c, s); y(e[0] * c + e[1] * s, 4 * Math.PI * G.sigma(a, c), 1e-9); y(-e[0] * s + e[1] * c, 0, 1e-9); }
  }
});
test('kuvvet: yüzey yükünün q üstündeki toplam itişiyle aynı; çok yakında düzlem ayna', () => {
  const a = 1.7; let F = 0; const N = 20000;
  for (let i = 0; i < N; i++) { const c = -1 + (2 * (i + 0.5)) / N, d = Math.sqrt(1 + a * a - 2 * a * c); F += (G.sigma(a, c) * 2 * Math.PI * (2 / N) * (a - c)) / d ** 3; }
  y(F, G.kuvvet(a), 1e-6);
  const d = 0.001; y(G.kuvvet(1 + d) * 4 * d * d, -1, 0.01);
});
test('V = 0 yüzeyi bir küre; doğru görüntüde metal kürenin kendisi', () => {
  const k = G.sifirKure(2, G.dogruGoruntu(2))!; y(k.x, 0, 1e-12); y(k.r, 1, 1e-12);
  const g = { q: -0.6, b: 0.2 }, s = G.sifirKure(2, g)!; for (const t of [0.1, 1, 2.5]) y(G.potansiyel(2, g, s.x + s.r * Math.cos(t), s.r * Math.sin(t)), 0, 1e-9);
});
test('çizgilerin q′/q kadarı kürede bitiyor', () => {
  for (const a of [1.5, 3]) { const N = 200; let n = 0; for (let i = 0; i < N; i++) if (G.cizgiIzle(a, G.dogruGoruntu(a), -1 + (2 * (i + 0.5)) / N, true).kurede) n++; y(n / N, 1 / a, 0.02, `a=${a}`); }
});
