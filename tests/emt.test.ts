import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../src/scripts/fizik/emt.ts';
const Q = 2e-9, A = M.A;
const oran = (a: number, b: number, e: number, m = '') => assert.ok(Math.abs(a / b - 1) < e, `${m} ${a} / ${b}`);

test('parçaların toplamı kapalı formüle gidiyor (çizgi, disk, küre; içerisi dahil)', () => {
  for (const [k, r, x] of [['cizgi', 0.07, 0], ['cizgi', 0.05, 0.13], ['disk', 0.04, 0], ['disk', -0.2, 0], ['kure', 0.05, 0], ['kure', 0.1, 0], ['kure', 0.3, 0]] as const) {
    const t = M.tamE(k, Q, r, x), s = M.topla(M.parcala(k, Q, 4000, r, x));
    oran(M.boy(s), M.boy(t), 2e-3, `${k} r=${r}`);
    assert.ok(s[2] * t[2] > 0);
  }
});
test('parçaların yükü Q ediyor', () => {
  for (const k of ['cizgi', 'disk', 'kure'] as const) oran(M.parcala(k, Q, 500, 0.2).reduce((t, p) => t + p.q, 0), Q, 1e-5, k);
});
test('limitler: yakında ve uzakta doğru yere gidiyor', () => {
  for (const k of ['cizgi', 'disk'] as const) {
    oran(M.boy(M.tamE(k, Q, A / 200)), M.LIMITLER[k][0].E(Q, A / 200), 0.01, k);
    oran(M.boy(M.tamE(k, Q, 40 * A)), M.LIMITLER[k][1].E(Q, 40 * A), 0.01, k);
  }
  oran(M.LIMITLER.disk[0].E(Q, 1), Q / (Math.PI * A * A) / (2 * M.EPS0), 1e-9);
});
test('halkanın eksen dışı alanı: doğrudan toplamla aynı', () => {
  const [s, rho, z] = [0.06, 0.11, 0.035], N = 20000;
  let a = 0, b = 0;
  for (let i = 0; i < N; i++) { const f = (2 * Math.PI * i) / N, dx = rho - s * Math.cos(f), dy = -s * Math.sin(f), d = Math.hypot(dx, dy, z) ** 3; a += (M.K * Q * dx) / N / d; b += (M.K * Q * z) / N / d; }
  const h = M.halkaAlan(Q, s, rho, z);
  oran(h[0], a, 1e-6); oran(h[1], b, 1e-6);
});
test('Gauss: 15 cm’lik küreden çıkan akı Q/ε₀; 5 cm’likte yalnız içteki yük (küre)', () => {
  const aki = (k: M.Konu, R: number) => { let t = 0; const N = 2000; for (let i = 0; i < N; i++) { const th = (Math.PI * (i + 0.5)) / N, e = M.alan2(k, Q, R * Math.sin(th), R * Math.cos(th)); t += (e[0] * Math.sin(th) + e[1] * Math.cos(th)) * 2 * Math.PI * R * R * Math.sin(th) * (Math.PI / N); } return t; };
  for (const k of ['disk', 'kure'] as const) oran(aki(k, 0.15), Q / M.EPS0, 1e-3, k);
  oran(aki('kure', 0.05), Q / 8 / M.EPS0, 1e-3);
  // Çizgi: eksen x boyunca; aynı küre, kutup açısı x'ten
  let t = 0; const N = 4000, R = 0.15; for (let i = 0; i < N; i++) { const th = (Math.PI * (i + 0.5)) / N, e = M.alan2('cizgi', Q, R * Math.cos(th), R * Math.sin(th)); t += (e[0] * Math.cos(th) + e[1] * Math.sin(th)) * 2 * Math.PI * R * R * Math.sin(th) * (Math.PI / N); }
  oran(t, Q / M.EPS0, 1e-3, 'çizgi');
});
test('disk yüzeyinden geçerken alan σ/ε₀ kadar sıçrıyor; küre yüzeyinde sıçrama yok', () => {
  oran(M.diskE(Q, A, 1e-9) - M.diskE(Q, A, -1e-9), Q / (Math.PI * A * A) / M.EPS0, 1e-6);
  oran(M.kureE(Q, A, A - 1e-9), M.kureE(Q, A, A + 1e-9), 1e-6);
});
test('alan çizgileri uzağa ulaşıyor ve hep uzaklaşıyor', () => {
  for (const k of ['cizgi', 'disk', 'kure'] as const) for (const [u, v] of M.baslangiclar(k, 6)) { const n = M.alanCizgisi(k, u, v, 0.6); assert.ok(Math.hypot(...n.at(-1)!) >= 0.6, k); assert.ok(n.every((p) => p.every(Number.isFinite))); }
});
test('hizalanma: uzakta 1, yakında küçülüyor, kürenin merkezinde 0', () => {
  for (const k of ['cizgi', 'disk', 'kure'] as const) assert.ok(M.hizalanma(k, M.parcala(k, Q, 200, 3), 3) > 0.995, k);
  for (const k of ['cizgi', 'disk'] as const) assert.ok(M.hizalanma(k, M.parcala(k, Q, 2000, 0.01), 0.01) < 0.7, k);
  assert.ok(M.hizalanma('kure', M.parcala('kure', Q, 200, 0), 0) < 1e-9);
});
test('küre 30 dilimle her yerde yüzde 3’ten iyi (P bir dilimin içindeyken de)', () => {
  for (let r = 0.01; r < 0.3; r += 0.0037) assert.ok(Math.abs(M.topla(M.parcala('kure', Q, 30, r))[2] - M.kureE(Q, A, r)) < 0.03 * M.kureE(Q, A, A), `r=${r}`);
});
