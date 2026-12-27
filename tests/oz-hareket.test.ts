import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as G from '../src/scripts/astronomi/gokyuzu.ts';
import { ozTabloKur, ozUygula, yildizKaydir, yilYazisi, type OzHedef } from '../src/scripts/astronomi/oz-hareket.ts';

const V = JSON.parse(readFileSync(new URL('../public/astronomi/gokyuzu.json', import.meta.url), 'utf8'));
const H = JSON.parse(readFileSync(new URL('../public/astronomi/gokyuzu-hiz.json', import.meta.url), 'utf8'));
const R2D = 180 / Math.PI;
const aci = (a: [number, number, number], b: [number, number, number]) =>
  Math.acos(Math.max(-1, Math.min(1, G.nokta(a, b)))) * R2D;
const yakin = (a: number, b: number, e: number, m = '') =>
  assert.ok(Math.abs(a - b) <= e, `${m}: çıkan=${a}, beklenen=${b} (±${e})`);

const tablo = ozTabloKur(V.yildiz, H.hiz);
const bosHedef = (): OzHedef[] => Array.from({ length: tablo.n }, () => ({ v: [0, 0, 0], kadir: 0, iy: 0 }));

test('katalog uyumu: gokyuzu.json ve gokyuzu-hiz.json aynı yıldız sayısında (5071)', () => {
  assert.equal(V.yildiz.length / 6, 5071);
  assert.equal(H.hiz.length / 3, 5071);
  assert.equal(tablo.n, 5071);
});

test('t = 0 bugünkü yön, uzaklık ve kadiri birebir verir; gidiş-dönüşte bozulmaz', () => {
  const Y = bosHedef();
  ozUygula(tablo, 100000, Y);
  ozUygula(tablo, 0, Y);
  for (const i of [0, 2, 4, 9, 37, 39, 500, 5070]) {
    const tek = yildizKaydir({
      ra: V.yildiz[6 * i] / 1000,
      dec: V.yildiz[6 * i + 1] / 1000,
      kadir: V.yildiz[6 * i + 2] / 100,
      pc: V.yildiz[6 * i + 4] / 10,
      pmRa: H.hiz[3 * i],
      pmDec: H.hiz[3 * i + 1],
      rv: H.hiz[3 * i + 2] / 10,
    }, 0);
    assert.deepEqual(Y[i].v, tek.v);
    assert.equal(Y[i].iy, tek.iy);
    assert.equal(Y[i].kadir, tek.kadir);
  }
});

test('katalog karşılaştırması (±0,03° kayma, ±0,002 uzaklık oranı): Dubhe, Alkaid, Arcturus, Vega, Betelgeuse', () => {
  const beklenen: [string, number, number, number, number, number][] = [
    ['Dubhe', 37, 3.80, 1.027, 3.99, 0.978],
    ['Alkaid', 39, 3.27, 1.037, 3.51, 0.967],
    ['Arcturus', 2, 46.58, 1.521, 49.16, 1.460],
    ['Vega', 4, 8.33, 1.173, 11.44, 0.856],
    ['Betelgeuse', 9, 0.82, 0.986, 0.80, 1.014],
  ];
  const Y = bosHedef();
  for (const [ad, i, kEksi, oEksi, kArti, oArti] of beklenen) {
    assert.equal(V.ad[i][0], ad);
    const u0: [number, number, number] = [tablo.u0[3 * i], tablo.u0[3 * i + 1], tablo.u0[3 * i + 2]];
    const iy0 = tablo.iy0[i];

    ozUygula(tablo, -100000, Y);
    yakin(aci(u0, Y[i].v), kEksi, 0.03, `${ad} -100k kayma`);
    yakin(Y[i].iy / iy0, oEksi, 0.002, `${ad} -100k uzaklık oranı`);
    yakin(Y[i].kadir, tablo.k0[i] + 5 * Math.log10(Y[i].iy / iy0), 1e-9, `${ad} -100k kadir`);

    ozUygula(tablo, 100000, Y);
    yakin(aci(u0, Y[i].v), kArti, 0.03, `${ad} +100k kayma`);
    yakin(Y[i].iy / iy0, oArti, 0.002, `${ad} +100k uzaklık oranı`);
    yakin(Y[i].kadir, tablo.k0[i] + 5 * Math.log10(Y[i].iy / iy0), 1e-9, `${ad} +100k kadir`);

    // Tek yıldız fonksiyonuyla birebir tutarlılık
    const tek = yildizKaydir({
      ra: V.yildiz[6 * i] / 1000,
      dec: V.yildiz[6 * i + 1] / 1000,
      kadir: V.yildiz[6 * i + 2] / 100,
      pc: V.yildiz[6 * i + 4] / 10,
      pmRa: H.hiz[3 * i],
      pmDec: H.hiz[3 * i + 1],
      rv: H.hiz[3 * i + 2] / 10,
    }, 100000);
    yakin(aci(Y[i].v, tek.v), 0, 1e-12, `${ad} toplu vs tek yön`);
    yakin(Y[i].iy, tek.iy, 1e-9, `${ad} toplu vs tek iy`);
    yakin(Y[i].kadir, tek.kadir, 1e-12, `${ad} toplu vs tek kadir`);
  }
  // Vega +100 bin yılda yaklaşıp parlar (kadir küçülür)
  ozUygula(tablo, 100000, Y);
  assert.ok(Y[4].kadir < tablo.k0[4] - 0.3, `Vega parlamalı: ${tablo.k0[4]} → ${Y[4].kadir}`);
});

test('Büyük Ayı kepçesi: Dubhe–Alkaid açısı 24,27° → 25,71° → 27,18°; ortadaki beşli doğuya, uçlar batıya', () => {
  const Y = bosHedef();
  ozUygula(tablo, -100000, Y);
  yakin(aci(Y[37].v, Y[39].v), 24.27, 0.03, 'Dubhe-Alkaid -100k');
  ozUygula(tablo, 0, Y);
  yakin(aci(Y[37].v, Y[39].v), 25.71, 0.03, 'Dubhe-Alkaid bugün');
  ozUygula(tablo, 100000, Y);
  yakin(aci(Y[37].v, Y[39].v), 27.18, 0.03, 'Dubhe-Alkaid +100k');

  const bul = (ad: string) => Number(Object.keys(V.ad).find((k) => V.ad[k][0] === ad));
  for (const ad of ['Merak', 'Phecda', 'Megrez', 'Alioth', 'Mizar']) {
    assert.ok(H.hiz[3 * bul(ad)] > 0, `${ad} doğuya artı`);
  }
  for (const ad of ['Dubhe', 'Alkaid']) {
    assert.ok(H.hiz[3 * bul(ad)] < 0, `${ad} doğuya eksi`);
  }
});

test('uzaklığı bilinmeyen yıldızlarda (pc <= 0) vr uygulanmaz, kadir değişmez, yön yine kayar', () => {
  const bilinmeyen: number[] = [];
  for (let i = 0; i < tablo.n; i++) if (V.yildiz[6 * i + 4] <= 0) bilinmeyen.push(i);
  assert.equal(bilinmeyen.length, 105);

  const Y = bosHedef();
  ozUygula(tablo, 100000, Y);
  for (const i of bilinmeyen) {
    assert.equal(Y[i].iy, 0);
    assert.equal(Y[i].kadir, tablo.k0[i]);
  }
  // Sentetik yıldız: rv çok büyük olsa bile pc <= 0 ise kadir sabit, yalnızca pm etki eder
  const a = yildizKaydir({ ra: 120, dec: 30, kadir: 4.2, pc: 0, pmRa: 50, pmDec: 0, rv: 500 }, 100000);
  const b = yildizKaydir({ ra: 120, dec: 30, kadir: 4.2, pc: 0, pmRa: 50, pmDec: 0, rv: -500 }, 100000);
  assert.equal(a.kadir, 4.2);
  assert.equal(a.pc, 0);
  assert.deepEqual(a.v, b.v);
  assert.ok(aci(G.yon(120, 30), a.v) > 1.0);
});

test('yilYazisi biçimi', () => {
  assert.equal(yilYazisi(0), 'bugün');
  assert.equal(yilYazisi(42000), '42 000 yıl sonra');
  assert.equal(yilYazisi(-42000), '42 000 yıl önce');
  assert.equal(yilYazisi(100000), '100 000 yıl sonra');
  assert.equal(yilYazisi(-1000), '1 000 yıl önce');
});
