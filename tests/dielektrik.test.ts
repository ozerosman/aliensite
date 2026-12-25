import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../src/scripts/fizik/dielektrik.ts';
import { EPS0 } from '../src/scripts/fizik/emt.ts';
const y = (a: number, b: number, e = 1e-9) => assert.ok(Math.abs(a - b) <= e * Math.max(1e-30, Math.abs(b)), `${a} ≠ ${b}`);
const P = { V: 10, d: 1e-3, A: 0.01 };
test('sınır: yüzey boyunca E, dik yönde D sürekli; tan oranı ε oranı', () => {
  const s = D.kirilma(2.1, 80, 0.6, 1000); y(s.E1[0], s.E2[0]); y(s.D1[1], s.D2[1]); y(Math.tan(s.aci2) / Math.tan(0.6), 80 / 2.1);
});
test('bağlı yük Gauss ile aynı: ε₀ (E₂ − E₁) dik', () => {
  const s = D.kirilma(6, 1, 0.4, 1000); y(s.sigmaB, EPS0 * (s.E2[1] - s.E1[1])); assert.ok(s.sigmaB > 0);
  assert.ok(D.kirilma(1, 6, 0.4, 1000).sigmaB < 0); y(D.kirilma(4, 4, 0.7, 1000).sigmaB, 0);
});
test('kondansatör: gerilimler toplanıyor, seri sığa, bağlı yüklerin toplamı sıfır', () => {
  const k = D.kondansator(2.1, 6, 0.3, P); y(k.V1 + k.V2, 10); y(k.D1[1], k.sigma);
  const c = (e: number, t: number) => (EPS0 * e * P.A) / (t * P.d); y(1 / k.C, 1 / c(2.1, 0.3) + 1 / c(6, 0.7));
  assert.ok(Math.abs(k.ust + k.sigmaB + k.alt) < 1e-20); y(k.E1[1], (k.sigma + k.ust) / EPS0);
});
test('pil sökük: yük aynı, madde konunca gerilim düşer', () => {
  const bos = D.kondansator(1, 1, 0.5, P), k = D.kondansator(6, 6, 0.5, P, bos.sigma); y(k.V1 + k.V2, 10 / 6); y(k.C / bos.C, 6);
});
test('camdaki ince hava boşluğunda alan ε katı', () => { const k = D.kondansator(1, 6, 0.05, P); y(k.E1[1] / k.E2[1], 6); });
