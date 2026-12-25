import test from 'node:test';
import assert from 'node:assert/strict';
import { cografiye, kubikOrnekle, kutupsal, yerelden, zeminKur, KABE } from '../src/scripts/kuran/sehir/zemin.ts';
import { adimla, engeldenCikar, EN_DIK, GOZ_YUKSEKLIGI, type Engel } from '../src/scripts/kuran/sehir/yurume.ts';
import { BOSLUK_KABE, cizgiUzakligi, evleriDagit, EN_FAZLA_EGIM, EN_YUKSEK_EV } from '../src/scripts/kuran/sehir/yerlesim.ts';
import { gorunenler, yildaGecerli, yilDuragi, type Yapi } from '../src/scripts/kuran/sehir/katman.ts';
import type { Dem } from '../src/scripts/kuran/arazi.ts';

/** Sentetik DEM: Kâbe çevresi 300 m, doğuya doğru yükselen yamaç (her 100 m'de f(x) m). */
function sentetik(f: (xMetre: number, yMetre: number) => number): Dem {
  const sinir: [number, number, number, number] = [39.78, 21.38, 39.88, 21.47];
  const w = 360;
  const h = 360;
  const yuk = new Float32Array(w * h);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const boylam = sinir[0] + ((i + 0.5) / w) * (sinir[2] - sinir[0]);
      const enlem = sinir[3] - ((j + 0.5) / h) * (sinir[3] - sinir[1]);
      const p = yerelden(boylam, enlem);
      yuk[j * w + i] = 300 + f(p.x, p.y);
    }
  return { sinir, w, h, yuk, egim: new Float32Array(w * h) };
}

test('yerel koordinat: Kâbe orijin, yerelden ∘ cografiye = özdeşlik, kuzeye 1° ≈ 111 km', () => {
  const o = yerelden(KABE.boylam, KABE.enlem);
  assert.ok(Math.abs(o.x) < 1e-6 && Math.abs(o.y) < 1e-6);
  const c = cografiye(1234, -567);
  const g = yerelden(c.boylam, c.enlem);
  assert.ok(Math.abs(g.x - 1234) < 1e-6 && Math.abs(g.y + 567) < 1e-6);
  assert.ok(Math.abs(yerelden(KABE.boylam, KABE.enlem + 1).y - 111195) < 20);
  const k = kutupsal(100, 90);
  assert.ok(Math.abs(k.x - 100) < 1e-9 && Math.abs(k.y) < 1e-9);
});

test('kübik örnekleme: düğüm noktalarında tam değer, doğrusal veride doğrusal', () => {
  const w = 6;
  const h = 5;
  const d = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) d[j * w + i] = 2 * i + 3 * j;
  assert.equal(kubikOrnekle(d, w, h, 2, 3), 13);
  assert.ok(Math.abs(kubikOrnekle(d, w, h, 2.4, 1.7) - (2 * 2.4 + 3 * 1.7)) < 1e-4);
});

test('zemin: Kâbe çevresi düz (0 m), dik yamaç uzakta korunur, mutlak yükseklik ref ile tutarlı', () => {
  const dem = sentetik((x) => Math.max(0, x) * 0.2);
  const z = zeminKur(dem, { duz: [90, 230], cekirdek: [1400, 2600], mikroGenlik: 0, tohum: 1 });
  assert.ok(Math.abs(z.yukseklik(0, 0)) < 1e-6);
  assert.ok(Math.abs(z.yukseklik(60, 20)) < 1e-6, 'Matâf düz');
  const uzak = z.yukseklik(600, 0);
  assert.ok(uzak > 90 && uzak < 130, `yamaç korunur: ${uzak}`);
  assert.ok(Math.abs(z.mutlak(500, 0) - z.ref - z.govde(500, 0)) < 40, 'çekirdek içinde mutlak ile gövde yakın');
  assert.ok(z.icinde(0, 0) && !z.icinde(1e6, 0));
});

test('zemin: mikro kabartı küçük, tekrarlanabilir ve Kâbe çevresinde kapalı', () => {
  const dem = sentetik(() => 0);
  const a = zeminKur(dem, { duz: [90, 230], cekirdek: [1400, 2600], mikroGenlik: 0.3, tohum: 5 });
  const b = zeminKur(dem, { duz: [90, 230], cekirdek: [1400, 2600], mikroGenlik: 0.3, tohum: 5 });
  assert.equal(a.yukseklik(400, 300), b.yukseklik(400, 300));
  assert.equal(a.yukseklik(10, 10), 0);
  for (const [x, y] of [[300, 0], [-400, 250], [700, -300]]) assert.ok(Math.abs(a.yukseklik(x, y)) <= 0.35, `${x},${y}`);
});

test('yürüme: düz zeminde hız, çalışır yön (ileri = yaw yönü), yatay hareket süresiyle doğru orantılı', () => {
  const z = zeminKur(sentetik(() => 0), { duz: [90, 230], cekirdek: [1400, 2600], mikroGenlik: 0, tohum: 1 });
  let d = { x: 100, y: 100, yaw: 90, pitch: 0, goz: GOZ_YUKSEKLIGI }; // doğuya bakıyor
  d = adimla(d, { ileri: 1, sag: 0, hiz: 'yuru' }, 1, z);
  assert.ok(Math.abs(d.x - 102.2) < 1e-6 && Math.abs(d.y - 100) < 1e-6);
  d = adimla(d, { ileri: 0, sag: 1, hiz: 'yuru' }, 1, z); // doğuya bakan kişinin sağı güney
  assert.ok(Math.abs(d.y - 97.8) < 1e-6);
});

test('yürüme: çok dik yamaç tırmanılmaz (kontur boyunca kayılır), hafif yamaç tırmanılır', () => {
  const dikZ = zeminKur(sentetik((x) => x * 1.5), { duz: [0, 1], cekirdek: [1, 2], mikroGenlik: 0, tohum: 1 });
  let d = { x: 300, y: 0, yaw: 90, pitch: 0, goz: GOZ_YUKSEKLIGI };
  d = adimla(d, { ileri: 1, sag: 0, hiz: 'yuru' }, 1, dikZ);
  assert.ok(d.x - 300 < 0.2, `dik yamaç: ${d.x - 300}`);
  const hafif = zeminKur(sentetik((x) => x * 0.2), { duz: [0, 1], cekirdek: [1, 2], mikroGenlik: 0, tohum: 1 });
  let e = { x: 300, y: 0, yaw: 90, pitch: 0, goz: GOZ_YUKSEKLIGI };
  e = adimla(e, { ileri: 1, sag: 0, hiz: 'yuru' }, 1, hafif);
  assert.ok(e.x - 300 > 2, 'hafif yamaç tırmanılır');
  assert.ok(EN_DIK > 0.2 && EN_DIK < 1.5 * 1.0);
});

test('engeller: dönmüş kutudan ve daireden dışarı itilir, dışındaki nokta değişmez', () => {
  const kutu: Engel = { tur: 'kutu', x: 0, y: 0, yariX: 6, yariY: 5, yon: 45 };
  const [x, y] = engeldenCikar(1, 1, kutu);
  const u = x * Math.sin(Math.PI / 4) + y * Math.cos(Math.PI / 4);
  const v = x * Math.cos(Math.PI / 4) - y * Math.sin(Math.PI / 4);
  assert.ok(Math.abs(u) >= 5.45 - 1e-9 || Math.abs(v) >= 6.45 - 1e-9);
  assert.deepEqual(engeldenCikar(30, 0, kutu), [30, 0]);
  const d: Engel = { tur: 'daire', x: 10, y: 0, r: 1.6 };
  const [a, b] = engeldenCikar(10.5, 0, d);
  assert.ok(Math.abs(Math.hypot(a - 10, b) - 2.05) < 1e-9);
});

test('yerleşim: tohumla tekrarlanır; Kâbe çevresi, yasak daire ve yol boş; evler alçak ve seyrek', () => {
  const z = zeminKur(sentetik((x) => Math.abs(x) * 0.02), { duz: [90, 230], cekirdek: [1400, 2600], mikroGenlik: 0, tohum: 1 });
  const yol: [number, number][] = [[0, -100], [0, 300]];
  const girdi = { zemin: z, tohum: 7, adet: 200, yasak: [[-14, 42, 22]] as [number, number, number][], yollar: [{ yol, yari: 7 }] };
  const a = evleriDagit(girdi);
  const b = evleriDagit(girdi);
  assert.equal(a.length, b.length);
  assert.deepEqual(a[5], b[5]);
  assert.ok(a.length > 100);
  for (const e of a) {
    assert.ok(Math.hypot(e.x, e.y) >= BOSLUK_KABE - 1e-9, 'Kâbe çevresi boş');
    assert.ok(Math.hypot(e.x + 14, e.y - 42) >= 22, 'yasak daire boş');
    assert.ok(cizgiUzakligi(e.x, e.y, yol) >= 7, 'yol boş');
    assert.ok(e.yuk <= EN_YUKSEK_EV + 1e-9, 'evler Kâbe’den alçak');
  }
  for (let i = 0; i < a.length; i += 7) for (let j = i + 1; j < a.length; j += 7) assert.ok(Math.hypot(a[i].x - a[j].x, a[i].y - a[j].y) >= 9 - 1e-9);
  assert.ok(EN_FAZLA_EGIM < 0.2);
  assert.ok(evleriDagit({ ...girdi, tohum: 8 })[0].x !== a[0].x);
});

test('katman: yıl aralığı ve etiket süzgeci', () => {
  const y = (id: string, etiket: Yapi['etiket'], yil: [number, number]) => ({ id, ad: id, tur: 'tas', etiket, yil, kaynak: [], aciklama: '' }) as Yapi;
  const l = [y('a', 'kaynakta-var', [600, 632]), y('b', 'yorum', [620, 632]), y('c', 'temsili', [600, 615])];
  assert.deepEqual(gorunenler(l, 610, { 'kaynakta-var': true, yorum: true, temsili: true }).map((k) => k.id), ['a', 'c']);
  assert.deepEqual(gorunenler(l, 622, { 'kaynakta-var': true, yorum: true, temsili: true }).map((k) => k.id), ['a', 'b']);
  assert.deepEqual(gorunenler(l, 622, { 'kaynakta-var': false, yorum: true, temsili: false }).map((k) => k.id), ['b']);
  assert.ok(yildaGecerli(l[0], 600) && yildaGecerli(l[0], 632) && !yildaGecerli(l[0], 633));
  assert.equal(yilDuragi(618, [610, 622, 632]), 622);
  assert.equal(yilDuragi(615, [610, 622, 632]), 610);
});
