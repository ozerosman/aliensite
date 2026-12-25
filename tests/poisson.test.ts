import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../src/scripts/fizik/poisson.ts';
const y = (a: number, b: number, e: number, m = '') => assert.ok(Math.abs(a - b) < e, `${m} ${a} ≠ ${b}`);
test('üst kenarı 1 volt kare: ortada 1/4; dikdörtgende Fourier serisi', () => {
  const z = P.duzenekKur('kutu', 65, 65); P.coz(z); y(z.V[32 + 65 * 32], 0.25, 1e-3);
  const r = P.duzenekKur('kutu', 97, 65); P.coz(r); const [a, b, x, h] = [96, 64, 30, 40]; let s = 0;
  for (let n = 1; n < 80; n += 2) s += ((4 / (n * Math.PI)) * Math.sin((n * Math.PI * x) / a) * Math.sinh((n * Math.PI * h) / a)) / Math.sinh((n * Math.PI * b) / a);
  y(r.V[x + 97 * h], s, 2e-3);
});
test('oturunca her serbest nokta ortalama; uç değerler iletkende (Laplace)', () => {
  const z = P.duzenekKur('plaka', 97, 65); P.coz(z, 1e-10); assert.ok(P.tara(z) < 1e-9);
  z.V.forEach((v, k) => { if (!z.sabit[k]) assert.ok(v > -1 && v < 1); });
  y(P.alanE(z, 48, 32)[1], -2 / 18, 0.004, 'plakalar arası alan');
});
test('yük: Gauss, kutu kenarından çıkan akı = toplam kaynak', () => {
  const z = P.izgaraYap(41, 41); P.boya(z, 15, 22, 'yukArti'); P.coz(z, 1e-11); let f = 0;
  for (let i = 1; i < 40; i++) f += z.V[i + 41] + z.V[i + 41 * 39] + z.V[1 + 41 * i] + z.V[39 + 41 * i];
  y(f, P.YUK, 1e-6);
});
test('rastgele yürüyüşlerin ortalaması V (iletkenle ve yükle)', () => {
  let t = 7; const r = () => ((t = (t * 48271) % 2147483647) / 2147483647);
  for (const id of ['paratoner', 'dipol']) { const z = P.duzenekKur(id, 97, 65); P.coz(z); let s = 0; const N = 6000; for (let i = 0; i < N; i++) s += P.yuru(z, 34, 34, r); y(s / N, z.V[34 + 97 * 34], 0.035, id); }
});
test('en iyi ω, ω = 1’den en az on kat hızlı', () => {
  const a = P.duzenekKur('kutu', 65, 65), b = P.duzenekKur('kutu', 65, 65); assert.ok(P.coz(a, 1e-5, 1) > 10 * P.coz(b, 1e-5, P.enIyiOmega(65, 65)));
});
test('kafesin içi: potansiyel dışarıdakinin yüzde 5’inden az; paratonerin ucunda alan en büyük', () => {
  const z = P.duzenekKur('kafes', 97, 65); P.coz(z); assert.ok(Math.abs(z.V[48 + 97 * 32]) < 0.05);
  const p = P.duzenekKur('paratoner', 97, 65); P.coz(p); let en = 0, yer = [0, 0]; for (let j = 1; j < 57; j++) for (let i = 1; i < 96; i++) { const e = Math.hypot(...P.alanE(p, i, j)); if (e > en) { en = e; yer = [i, j]; } }
  assert.ok(Math.abs(yer[0] - 48) <= 1 && Math.abs(yer[1] - 27) <= 1, String(yer));
});
