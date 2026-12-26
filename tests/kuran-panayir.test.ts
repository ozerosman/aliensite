import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { alevParlakligi, konakHayvanlari, oturanGorunur, oturanYogunluk, panayirDagit, panayirDoluluk } from '../src/scripts/kuran/sehir/panayir-plan.ts';
import { evleriDagit } from '../src/scripts/kuran/sehir/yerlesim.ts';
import type { Zemin } from '../src/scripts/kuran/sehir/zemin.ts';

const veri = JSON.parse(readFileSync(new URL('../src/data/kuran/zulmecaz/yapilar.json', import.meta.url), 'utf8'));
const profil = veri.profil;
const P = profil.panayir;
const zemin = { yukseklik: () => 0, govde: () => 0, mutlak: () => 340, ref: 340, icinde: () => true, sinir: [-6000, -6000, 6000, 6000], normal: () => [0, 0, 1] } as unknown as Zemin;
const meydan = { x: 0, y: 0, r: 80 };
const yasak: [number, number, number][] = [[-22, 18, 38], [55, 40, 7]];
const girdi = { zemin, profil: P, kumeler: profil.kumeler, meydan, yasak };

test('Panayır dağılımı tohumludur ve yasak dairelerden uzak durur', () => {
  const a = panayirDagit(girdi);
  const b = panayirDagit(girdi);
  assert.deepEqual(a, b);
  assert.ok(a.atesler.length >= profil.kumeler.length, 'her obada en az bir ateş');
  assert.equal(a.halkalar.length, P.halka.adet);
  assert.ok(a.konaklar.length > 0);
  for (const h of a.halkalar) {
    assert.ok(Math.hypot(h.x - meydan.x, h.y - meydan.y) <= meydan.r, 'halka meydanda');
    for (const [qx, qy, qr] of yasak) assert.ok(Math.hypot(h.x - qx, h.y - qy) >= qr + h.r, 'halka yasaktan uzak');
  }
  for (const [i, x] of a.atesler.entries()) for (const y of a.atesler.slice(i + 1)) assert.ok(Math.hypot(x.x - y.x, x.y - y.y) >= 18 - 1e-9, 'ateşler birbirine yapışmaz');
  for (const [i, k] of a.halkalar.entries()) for (const l of a.halkalar.slice(i + 1)) assert.ok(Math.hypot(k.x - l.x, k.y - l.y) >= k.r + l.r + 7 - 1e-9, 'halkalar birbirine girmez');
  assert.notDeepEqual(panayirDagit({ ...girdi, profil: { ...P, tohum: P.tohum + 1 } }).atesler[0], a.atesler[0]);
});

test('Panayır günü: 1–8 arası kurulu, öncesi ve sonrası boş; kalabalık dolusGunu günde dolar, 8. gün su ikmali artar', () => {
  assert.equal(panayirDoluluk(0, P).kurulu, false);
  assert.equal(panayirDoluluk(9, P).kurulu, false);
  assert.equal(panayirDoluluk(9, P).kalabalik, 0);
  const g1 = panayirDoluluk(1, P);
  assert.ok(g1.kurulu && g1.kalabalik > 0 && g1.kalabalik < 1);
  for (let g = 1; g < 8; g++) assert.ok(panayirDoluluk(g + 1, P).kalabalik >= panayirDoluluk(g, P).kalabalik, 'kalabalık azalmaz');
  assert.equal(panayirDoluluk(P.dolusGunu, P).kalabalik, 1);
  assert.equal(panayirDoluluk(7, P).su, 1);
  assert.ok(panayirDoluluk(8, P).su > 1, 'terviye günü su ikmali yoğun');
});

test('Oturanlar: öğle sıcağında ateş başı boş, akşam dolu; şiir halkası ikindi ve akşam; kalabalık eşiği yükseltir', () => {
  assert.ok(oturanYogunluk('ates', 13) < 0.05);
  assert.ok(oturanYogunluk('ates', 20) > 0.9);
  assert.ok(oturanYogunluk('halka', 20) > 0.9);
  assert.ok(oturanYogunluk('halka', 5) < 0.01 && oturanYogunluk('halka', 12) < oturanYogunluk('halka', 17));
  for (let s = 0; s < 24; s += 0.25) for (const t of ['ates', 'halka'] as const) {
    const y = oturanYogunluk(t, s);
    assert.ok(y >= 0 && y <= 1);
  }
  assert.equal(oturanGorunur('ates', 0.5, 20, 0), false);
  assert.equal(oturanGorunur('ates', 0.5, 20, 1), true);
  assert.equal(oturanGorunur('ates', 0.99, 20, 0.5), false);
});

test('Alev parlaklığı sınırlıdır (0,6–1,4) ve düzenli bir tekrar vermez', () => {
  const v: number[] = [];
  for (let t = 0; t < 60; t += 0.013) v.push(alevParlakligi(t, 1.3));
  assert.ok(Math.min(...v) >= 0.6 - 1e-9 && Math.max(...v) <= 1.4 + 1e-9);
  assert.ok(Math.max(...v) - Math.min(...v) > 0.4, 'gerçekten titriyor');
});

test('Konak hayvanları konak yerinin çevresinde ve adsızdır', () => {
  const pl = panayirDagit(girdi);
  const h = konakHayvanlari(pl);
  assert.equal(h.filter((x) => x.tur === 'deve').length, pl.konaklar.reduce((s, k) => s + k.deve, 0));
  for (const x of h) assert.ok(pl.konaklar.some((k) => Math.hypot(k.x - x.x, k.y - x.y) < 8));
});

test('cadirOran: verilmezse Mekke ve Medine dağılımı değişmez, verilirse çadır payı oradan gelir', () => {
  const g = { zemin, tohum: 5, adet: 300, yasak: [] as [number, number, number][], yollar: [] as { yol: [number, number][]; yari: number }[] };
  const kume = { merkez: [0, 0] as [number, number], yaricap: 120, bosluk: 20, aci: 0, bos: 0.3 };
  const a = evleriDagit({ ...g, kumeler: [kume] });
  const b = evleriDagit({ ...g, kumeler: [{ ...kume }] });
  assert.deepEqual(a, b);
  const c = evleriDagit({ ...g, kumeler: [{ ...kume, cadirOran: 1 }] });
  assert.ok(c.length > 20 && c.every((e) => e.tur === 'cadir'));
  const s = evleriDagit({ ...g, kumeler: [{ ...kume, cadirOran: 0 }] });
  assert.ok(s.length > 20 && s.every((e) => e.tur === 'saz'));
});
