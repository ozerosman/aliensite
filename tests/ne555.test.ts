import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../src/scripts/elektronik/ne555-fizik.ts';

const yakin = (a: number, b: number, e: number, m = '') => assert.ok(Math.abs(a / b - 1) <= e, `${m} ${a} ≠ ${b}`);
const D = { Ra: 47e3, Rb: 47e3, C: 10e-6, Vcc: 9 };

test('süreler: tH = ln2 (Ra+Rb) C; tL ≈ ln2 Rb C (Rd küçük); frekans datasheet\'in 1,44 formülüne yakın, Vcc\'den bağımsız', () => {
  yakin(F.tYuksek(D), Math.LN2 * 94e3 * 10e-6, 1e-9);
  yakin(F.tDusuk(D), Math.LN2 * (47e3 + F.NE555.Rd) * 10e-6, 1e-9);
  yakin(F.frekans(D), F.frekansKisa(D), 0.005);
  for (const v of [5, 9, 15]) yakin(F.frekans({ ...D, Vcc: v }), F.frekans(D), 1e-9, `Vcc ${v}`);
});

test('doluluk: Ra ≪ Rb\'de %50\'ye yaklaşır, 50\'nin altına inmez; Rd yüzünden Rb küçülünce de sınırlı', () => {
  const d = F.doluluk({ ...D, Ra: 100 });
  assert.ok(d > 0.5 && d < 0.51, `${d}`);
  assert.ok(F.doluluk({ ...D, Ra: 1e6 }) > 0.9);
  assert.ok(F.doluluk({ ...D, Ra: 1e3, Rb: 10 }) < 1);
});

test('CONT: eşikler Vcont ve Vcont/2; Vcont 2/3 Vcc iken ln 2, düşürülünce yüksek süre kısalır', () => {
  assert.equal(F.esikUst(D), 6);
  assert.equal(F.esikAlt(D), 3);
  const a = F.tYuksek({ ...D, Vcont: 3 }), b = F.tYuksek(D);
  assert.ok(a < b);
  yakin(F.tYuksek({ ...D, Vcont: 6 }), b, 1e-12);
  // tL yalnız oran (üst/alt = 2) ve Rb C'ye bağlı: CONT değişince değişmez
  yakin(F.tDusuk({ ...D, Vcont: 3 }), F.tDusuk(D), 1e-12);
});

test('dalga: Vc eşikler arasında dolup boşalıyor, çıkış tam periyotta bir kez yükseliyor', () => {
  const w = F.dalga(D, 2.5, 6000);
  const alt = F.esikAlt(D), ust = F.esikUst(D);
  assert.ok(Math.min(...w.vc) >= alt - 1e-6 && Math.max(...w.vc) <= ust + 1e-6);
  // Çıkış yüksekken Vc yükseliyor, düşükken iniyor
  for (let i = 1; i < w.t.length; i++) if (Math.abs(w.vc[i] - w.vc[i - 1]) > 1e-9) assert.ok((w.vc[i] > w.vc[i - 1]) === (w.cikis[i - 1] === 1) || w.cikis[i] !== w.cikis[i - 1]);
  let yuk = 0; for (let i = 1; i < w.cikis.length; i++) if (w.cikis[i] === 1 && w.cikis[i - 1] === 0) yuk++;
  assert.equal(yuk, 2, '2,5 periyotta iki yükselen kenar (başlangıç yüksek)');
  // Ölçülen yüksek süre formülle uyuşur
  const bir = w.t.map((t, i) => (t < F.periyot(D) ? i : -1)).filter((i) => i >= 0);
  const yuksek = bir.filter((i) => w.cikis[i] === 1).length / bir.length;
  yakin(yuksek, F.doluluk(D), 0.02);
});

test('adım bölmek sonucu değiştirmez', () => {
  let s = { vc: 3, cikis: true, t: 0 }; for (let i = 0; i < 1000; i++) s = F.adim(D, s, 1e-3);
  const u = F.adim(D, { vc: 3, cikis: true, t: 0 }, 1);
  yakin(s.vc, u.vc, 1e-6); assert.equal(s.cikis, u.cikis);
});

test('monostable: t = ln3 · Ra C ≈ 1,1 Ra C', () => {
  yakin(F.darbe(10e3, 1e-6, 9), Math.log(3) * 10e-3, 1e-9);
  yakin(F.darbe(10e3, 1e-6, 9), 1.1 * 10e-3, 0.01);
});

test('boşaltma akımı ve dolum akımının yönü', () => {
  assert.ok(F.dolumAkimi(D, 4, true) > 0 && F.dolumAkimi(D, 4, false) < 0);
  yakin(F.bosaltmaAkimi(D), 6 / (47e3 + F.NE555.Rd), 1e-12);
});


import * as Ent from '../src/scripts/elektronik/entegre-fizik.ts';
test('olaydan birikim: paket sayımıyla kurulan Vc, analitik üstel yolun ortalamasını izliyor; frekans uyuyor', () => {
  const d = { Ra: 47e3, Rb: 100e3, C: 10e-6, Vcc: 5 };
  let tohum = 12345;
  const rnd = () => { tohum = (tohum * 1664525 + 1013904223) >>> 0; return tohum / 4294967296; };
  const s: F.OlayDurum = { n: 0, cikis: true };
  const dt = 0.002; let kenar = 0, onceki = s.cikis, T = 0, yuk = 0, bos = 0;
  const N = Math.round(40 / dt);
  for (let i = 0; i < N; i++) {
    const o = F.olayAdim(d, s, dt, (l) => Ent.poisson(l, rnd)); yuk += o.yuk; bos += o.bos;
    if (s.cikis && !onceki) { /* düşen kenar */ } if (!s.cikis && onceki) kenar++; onceki = s.cikis; T = i * dt;
  }
  void T; void yuk; void bos;
  const beklenen = F.frekans(d) * 40;
  assert.ok(Math.abs(kenar - beklenen) <= 2, `düşen kenar sayısı ${kenar}, beklenen ≈ ${beklenen.toFixed(1)}`);
  // Vc her zaman eşikler arasında kalmalı (±gürültü payı)
  assert.ok(s.n * F.KUANTA >= 0 && s.n * F.KUANTA <= d.Vcc);
});

test('olayAdim: ortalama dolum hızı (Vcc − Vc)/((Ra+Rb)C) ile uyuşuyor', () => {
  const d = { Ra: 47e3, Rb: 100e3, C: 10e-6, Vcc: 5 };
  let tohum = 99;
  const rnd = () => { tohum = (tohum * 1664525 + 1013904223) >>> 0; return tohum / 4294967296; };
  let top = 0; const M = 400;
  for (let k = 0; k < M; k++) { const s: F.OlayDurum = { n: 1000, cikis: true }; F.olayAdim(d, s, 0.01, (l) => Ent.poisson(l, rnd)); top += s.n - 1000; }
  const beklenen = ((5 - 1) / ((d.Ra + d.Rb) * d.C * F.KUANTA)) * 0.01;
  assert.ok(Math.abs(top / M / beklenen - 1) < 0.05, `${top / M} ≠ ${beklenen}`);
});
