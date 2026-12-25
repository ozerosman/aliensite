import { test } from 'node:test';
import assert from 'node:assert/strict';
import { civiOlcusu, Kil, golgele, basamakKonumlari } from '../src/scripts/kadim/kil-tablet.ts';
import { civiSayisi } from '../src/scripts/kadim/altmis.ts';

const P = { D: 1.0, alfa: 12, beta: 65 };

test('çivi ölçüsü: L = D / tan α, W = 2 D tan β', () => {
  const o = civiOlcusu(P);
  assert.ok(Math.abs(o.L - 1.0 / Math.tan((12 * Math.PI) / 180)) < 1e-12);
  assert.ok(Math.abs(o.W - 2 * Math.tan((65 * Math.PI) / 180)) < 1e-12);
  // yatık basınca kuyruk uzar, derin basınca baş genişler
  assert.ok(civiOlcusu({ ...P, alfa: 8 }).L > civiOlcusu({ ...P, alfa: 30 }).L);
  assert.ok(civiOlcusu({ ...P, D: 2.5 }).W > civiOlcusu({ ...P, D: 1 }).W);
});

test('basış: baş en derin, uzak yerler bozulmaz', () => {
  const k = new Kil(200, 160, 1, 0);
  const sinir = k.bas({ x: 100, y: 40, yon: Math.PI / 2, p: P });
  assert.ok(sinir.x0 <= 100 && sinir.x1 >= 100);
  const bas = k.h[42 * 200 + 100];
  const kuyruk = k.h[(40 + 30) * 200 + 100];
  assert.ok(bas < -4, `baş derin olmalı: ${bas}`);
  assert.ok(kuyruk > bas, 'kuyruk başa göre sığ');
  assert.equal(k.h[150 * 200 + 20], 0);
  // en derin nokta D'ye (15 piksel) yakın
  let min = 0;
  for (const v of k.h) min = Math.min(min, v);
  assert.ok(min < -9 && min > -10.5, `en derin ${min}`);
});

test('geri al ve temizle', () => {
  const k = new Kil(120, 100, 1, 0);
  k.bas({ x: 40, y: 30, yon: 0, p: P });
  k.bas({ x: 80, y: 60, yon: 1, p: P });
  assert.equal(k.vuruslar.length, 2);
  assert.ok(k.geriAl());
  assert.equal(k.vuruslar.length, 1);
  k.temizle();
  assert.equal(k.vuruslar.length, 0);
  assert.ok(Math.min(...k.h) === 0);
  assert.equal(k.geriAl(), false);
});

test('düz yüzey: parlaklık ışık yüksekliğinden bağımsız (sin ε ile bölünür)', () => {
  const k = new Kil(60, 60, 1, 0);
  for (const yuk of [15, 40, 90]) {
    const out = new Uint8ClampedArray(60 * 60 * 4);
    golgele(k, yuk, 135, out, [200, 200, 200]);
    assert.equal(out[(30 * 60 + 30) * 4], 200);
  }
});

test('yatık ışıkta oyuğun iki yamacı birbirinden ayrılır; tepeden bakınca neredeyse aynı görünür', () => {
  const k = new Kil(220, 160, 1, 0);
  k.bas({ x: 110, y: 30, yon: Math.PI / 2, p: P }); // dik çivi: kuyruk aşağı
  const ayrim = (yuk: number) => {
    const out = new Uint8ClampedArray(220 * 160 * 4);
    golgele(k, yuk, 135, out);
    const sat = 34; // başın hemen altı, V kesiti
    return Math.abs(out[(sat * 220 + 110 - 12) * 4] - out[(sat * 220 + 110 + 12) * 4]) / 255;
  };
  const tepe = ayrim(89), yatik = ayrim(18);
  assert.ok(tepe < 0.12, `tepeden ${tepe}`);
  assert.ok(yatik > 0.3, `yatık ${yatik}`);
  assert.ok(yatik > tepe * 3);
});

test('bölgesel yeniden ışıklandırma tam ışıklandırmayla aynı', () => {
  const k = new Kil(120, 100, 3, 0.1);
  const tam = new Uint8ClampedArray(120 * 100 * 4);
  golgele(k, 25, 135, tam);
  const kutu = k.bas({ x: 60, y: 30, yon: 1.2, p: P });
  const kismi = tam.slice();
  golgele(k, 25, 135, kismi, undefined, kutu);
  const tam2 = new Uint8ClampedArray(120 * 100 * 4);
  golgele(k, 25, 135, tam2);
  assert.deepEqual(Array.from(kismi), Array.from(tam2));
});

test('basamak konumları: çivi sayısı = 2·köşe + bir', () => {
  for (let b = 1; b <= 59; b++) {
    const { konumlar } = basamakKonumlari(b, 0, 0, 47, 43);
    const on = Math.floor(b / 10);
    assert.equal(konumlar.length, 2 * on + (b % 10), `basamak ${b}`);
  }
  assert.ok(civiSayisi(59) === 14);
});
