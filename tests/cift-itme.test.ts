import { test } from 'node:test';
import assert from 'node:assert/strict';
import { acilar, adim, ciftAcisi, enerji, otur, type Nokta } from '../src/scripts/kimya/cift-itme.ts';

const yakin = (a: number, b: number, e: number, ad = '') =>
  assert.ok(Math.abs(a - b) <= e, `${ad}: ${a} ≠ ${b} (fark ${Math.abs(a - b)})`);

test('n = 2..6 eşit ağırlık (q = 1): enerji ±1e-6 ve beklenen açılar ±0,01°', () => {
  const beklenen: { n: number; E: number; aciGruplari: [number, number][] }[] = [
    { n: 2, E: 0.5, aciGruplari: [[180, 1]] },
    { n: 3, E: 1.732050808, aciGruplari: [[120, 3]] },
    { n: 4, E: 3.674234614, aciGruplari: [[109.4712206, 6]] },
    { n: 5, E: 6.474691495, aciGruplari: [[90, 6], [120, 3], [180, 1]] },
    { n: 6, E: 9.985281374, aciGruplari: [[90, 12], [180, 3]] },
  ];

  for (const { n, E, aciGruplari } of beklenen) {
    const P = otur(n);
    assert.equal(P.length, n);
    // Bütün noktalar birim küre üzerinde
    for (const p of P) yakin(Math.hypot(p[0], p[1], p[2]), 1, 1e-12, `n=${n} birim küre`);
    yakin(enerji(P), E, 1e-6, `n=${n} enerji`);

    const a = acilar(P);
    const beklenenAcilar = aciGruplari.flatMap(([aci, adet]) => Array<number>(adet).fill(aci));
    assert.equal(a.length, beklenenAcilar.length, `n=${n} açı sayısı`);
    for (let i = 0; i < a.length; i++) {
      yakin(a[i], beklenenAcilar[i], 0.01, `n=${n} açı[${i}]`);
    }
  }
});

test('iki farklı tohum aynı denge enerjisini verir', () => {
  for (const n of [2, 3, 4, 5, 6]) {
    const e1 = enerji(otur(n, undefined, 7));
    const e2 = enerji(otur(n, undefined, 913));
    yakin(e1, e2, 1e-7, `n=${n} tohum bağımsızlığı`);
  }
});

test('n = 4 ortaklanmamış çift itmesi: bir q büyüyünce bağ açısı < 109,47° (NH₃ yönü), ikisi büyüyünce daha da küçülür (H₂O yönü)', () => {
  const esit = otur(4, [1, 1, 1, 1], 11);
  const tabanAci = acilar(esit)[0];
  yakin(tabanAci, 109.4712, 0.01, 'dörtyüzlü açı');

  // Bir ortaklanmamış çift (indeks 0): kalan üç bağ çiftinin (1, 2, 3) arasındaki açılar küçülür
  const bir = otur(4, [1.5, 1, 1, 1], 11);
  const birBag = [ciftAcisi(bir[1], bir[2]), ciftAcisi(bir[1], bir[3]), ciftAcisi(bir[2], bir[3])];
  for (const a of birBag) {
    assert.ok(a < 109.47 - 1, `tek ortaklanmamış çiftte bağ açısı küçülmeli: ${a}`);
  }

  // İki ortaklanmamış çift (indeks 0 ve 1): kalan iki bağ çiftinin (2 ve 3) açısı daha da küçülür
  const iki = otur(4, [1.5, 1.5, 1, 1], 11);
  const ikiBag = ciftAcisi(iki[2], iki[3]);
  assert.ok(ikiBag < birBag[0] - 0.5, `iki ortaklanmamış çiftte bağ açısı daha da küçülmeli: ${ikiBag} < ${birBag[0]}`);
});

test('adim(): enerji her adımda azalır ya da sabit kalır, büyük dt ve çakışan noktalarda bile sonlu ve kararlı', () => {
  const q = [1, 1, 1, 1];
  let P: Nokta[] = [
    [1, 0, 0],
    [0.95, 0.31225, 0],
    [0.9, -0.3, 0.31623],
    [0.85, 0.1, -0.5172],
  ];
  let oncekiE = enerji(P.map((p) => { const n = Math.hypot(...p); return [p[0] / n, p[1] / n, p[2] / n]; }), q);
  for (let i = 0; i < 60; i++) {
    // Kasıtlı büyük dt: adim yarılayarak enerjiyi düşürmeli
    P = adim(P, q, 5);
    const yeniE = enerji(P, q);
    assert.ok(Number.isFinite(yeniE), `adım ${i} sonlu olmalı`);
    assert.ok(yeniE <= oncekiE + 1e-12, `adım ${i} enerji artmamalı: ${yeniE} > ${oncekiE}`);
    for (const p of P) {
      assert.ok(p.every(Number.isFinite));
      yakin(Math.hypot(p[0], p[1], p[2]), 1, 1e-12);
    }
    oncekiE = yeniE;
  }
  assert.ok(oncekiE < 4, `60 adımda enerji belirgin düşmeli: ${oncekiE}`);

  // Çakışan noktalarla bile NaN / Infinity üretmeden ayrılır
  const cakisan: Nokta[] = [[1, 0, 0], [1, 0, 0], [0, 1, 0]];
  const ayrilan = adim(cakisan, [1, 1, 1], 0.1);
  assert.ok(Number.isFinite(enerji(ayrilan, [1, 1, 1])));
  for (const p of ayrilan) {
    assert.ok(p.every(Number.isFinite));
    yakin(Math.hypot(p[0], p[1], p[2]), 1, 1e-12);
  }
});
