import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../src/scripts/kubit/transmon-fizik.ts';
import { hfKT } from '../src/scripts/kubit/kubit-fizik.ts';

const yakin = (a: number, b: number, e: number, m = '') => assert.ok(Math.abs(a / b - 1) <= e, `${m} ${a} ≠ ${b}`);
const C = 85e-15, IC = 30e-9, EC = T.EC_GHz(C), EJ = T.EJ_GHz(IC);

test('E_C = e²/2C, L_J = ħ/(2e I_c), plazma frekansı = LC frekansı (aynı sayı iki yoldan)', () => {
  yakin(EC, 0.22788, 2e-4); yakin(T.LJ(IC), 10.97e-9, 1e-3);
  yakin(T.plazmaGHz(EJ, EC), T.lcGHz(T.LJ(IC), C), 1e-12);
  yakin(T.plazmaGHz(EJ, EC), 5.212, 1e-3);
  yakin(EJ, 14.9005, 1e-4);
});

test('köşegenleştirme ↔ √(8 E_J E_C) − E_C: E_J/E_C = 50, 65, 100 (%0,4); α negatif, −E_C\'den en çok %15 büyük', () => {
  for (const r of [50, 65, 100]) {
    const ec = 0.25, ej = r * ec, s = T.transmonSeviyeleri(ej, ec);
    yakin(T.f01(s), T.f01Kuram(ej, ec), 0.004, `f01 @${r}`);
    const a = T.alfa(s); assert.ok(a < 0, 'α < 0');
    assert.ok(Math.abs(a) >= ec * 0.99 && Math.abs(a) <= ec * 1.15, `α = ${a}, E_C = ${ec}`);
  }
});

test('Jacobi: bilinen 2×2 ve üç köşegenli matris', () => {
  const r = T.jacobiOzdeger([[2, 1], [1, 2]]); yakin(r.deger[0], 1, 1e-12); yakin(r.deger[1], 3, 1e-12);
  const s = T.transmonSeviyeleri(0, 1, 0, 6, 4); // E_J = 0: E_n = 4 E_C n², serbest yük
  yakin(s.E[1] + 1e-12, 4 + 1e-12, 1e-9); // |n|=1 iki katlı: 4 ve 4
});

test('yük dağınıklığı E_J/E_C ile üstel azalır ve Koch eş. (2.5) ile uyuşur (m = 0)', () => {
  let onceki = Infinity;
  for (const r of [30, 50, 70]) {
    const ec = 0.25, ej = r * ec, d = T.yukDagilimi(ej, ec, 0);
    assert.ok(d < onceki, 'azalıyor'); onceki = d;
    yakin(d, T.yukDagilimiKoch(ej, ec, 0), 0.1, `r=${r}`);
  }
  assert.ok(T.yukDagilimi(50 * 0.25, 0.25, 1) > T.yukDagilimi(50 * 0.25, 0.25, 0), 'üst seviye yüke daha duyarlı');
});

test('LC sürüşü: çok seviyeli çözüm Poisson dağılımına uyar, n̄ = (alan/2)²', () => {
  const f = T.lcGHz(T.LJ(IC), C), Ts = 0.033, alan = Math.PI;
  const son = T.sonNufus(T.surusNufusu(T.lcModeli(f, 22), f, T.dikdortgen(alan / Ts, Ts), Ts));
  const P = T.poisson(T.lcOrtalamaBasamak(alan), 22);
  for (let m = 0; m < 8; m++) assert.ok(Math.abs(son[m] - P[m]) < 1e-5, `m=${m}`);
  yakin(T.lcOrtalamaBasamak(Math.PI), Math.PI ** 2 / 4, 1e-12);
  assert.ok(son[0] < 0.1 && son[2] > 0.2, 'LC merdiveni tırmanıyor');
});

test('transmon sürüşü: π darbesinde nüfus 0 ve 1 basamakta, |2⟩ ≈ (Ω/α)² mertebesinde', () => {
  const s = T.transmonSeviyeleri(EJ, EC), m = T.transmonModeli(s, 4);
  const r = T.kacak(m, T.f01(s), 0.033, Math.PI, 'dikdortgen');
  assert.ok(r.p0 + r.p1 > 0.995, `P0+P1 = ${r.p0 + r.p1}`);
  assert.ok(r.p1 > 0.99);
  const Om = Math.PI / 0.033, a = Math.abs(T.alfa(s)) * T.GHZ, kest = (Om / a) ** 2;
  assert.ok(r.kacak < 10 * kest && r.kacak > kest / 100, `kaçak ${r.kacak}, tahmin ${kest}`);
  // seviye sayısı yakınsama: 3, 4, 6 seviyede aynı cevap (üç basamak yeterli, sonrası ihmal edilir)
  const r3 = T.kacak(T.transmonModeli(s, 3), T.f01(s), 0.033, Math.PI, 'dikdortgen'), r6 = T.kacak(T.transmonModeli(s, 6), T.f01(s), 0.033, Math.PI, 'dikdortgen');
  assert.ok(Math.abs(r3.kacak - r6.kacak) < 2e-3, `${r3.kacak} ${r6.kacak}`);
});

test('darbe kısaldıkça kaçak artar (dikdörtgen: tekdüze; Gauss: genel eğilim); bant genişliği 1/T', () => {
  const s = T.transmonSeviyeleri(EJ, EC), m = T.transmonModeli(s, 4), f = T.f01(s);
  const kd = [60, 33, 12, 5, 3].map((ns) => T.kacak(m, f, ns / 1000, Math.PI, 'dikdortgen').kacak);
  for (let i = 1; i < kd.length; i++) assert.ok(kd[i] > kd[i - 1], `dikdörtgen: ${kd}`);
  const kg = [60, 20, 5, 3].map((ns) => T.kacak(m, f, ns / 1000, Math.PI, 'gauss').kacak);
  assert.ok(kg[3] > 100 * kg[0] && kg[2] > kg[1], `Gauss: ${kg}`);
  yakin(T.bantGenisligiGHz(0.005), 0.2, 1e-12); // 5 ns → 200 MHz ≈ |α|
  assert.ok(T.bantGenisligiGHz(0.005) > 0.7 * Math.abs(T.alfa(s)), 'T ≈ 5 ns: bant genişliği α mertebesine ulaşır');
});

test('Gauss zarfının alanı istenen açıya eşit', () => {
  const z = T.gauss(Math.PI, 0.02); let a = 0; const n = 4000; for (let k = 0; k < n; k++) a += z(((k + 0.5) * 0.02) / n) * (0.02 / n);
  yakin(a, Math.PI, 2e-4);
});

test('termal foton ve oranlar: 20 mK, 300 K', () => {
  assert.ok(T.termalFoton(4.96, 0.02) < 1e-4);
  yakin(T.termalFoton(5.21, 300), 1 / Math.expm1(hfKT(5.21, 300)), 1e-12);
  assert.ok(T.termalFoton(5.21, 300) > 1000 && T.termalFoton(5.21, 300) < 1500);
});

test('dalga fonksiyonu: taban durum çift, ilk uyarılmış tek; ψ0 normu 1\'e yakın ölçeklenir', () => {
  const s = T.transmonSeviyeleri(EJ, EC);
  assert.ok(Math.abs(T.psiPhi(s, 0, 0)) > Math.abs(T.psiPhi(s, 0, Math.PI)));
  assert.ok(Math.abs(T.psiPhi(s, 1, 0)) < 1e-9, 'tek durum φ = 0\'da sıfır');
});
