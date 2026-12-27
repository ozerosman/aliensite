import { test } from 'node:test';
import assert from 'node:assert/strict';
import { izle, beta, kenarAcisi, halkaAcisi, tablo, TABLO_N, COKME_RS } from '../src/scripts/gorelilik/bukme.ts';

test('kütle yoksa ışık düz gider', () => {
  for (const t of [0.05, 0.3, 1.2, 2.5]) assert.ok(Math.abs(beta(t, 0, 1) - t) < 1e-7, `θ = ${t}`);
});

test('zayıf alanda sapma 2rs/b, ikinci terimle birlikte', () => {
  // Göz çok uzakta: toplam sapma α = 2rs/b + (15π/16)(rs/b)²
  const rs = 0.01, r0 = 1e6;
  for (const b of [2, 5, 10]) {
    const teta = Math.asin((b * Math.sqrt(1 - rs / r0)) / r0), sap = teta - beta(teta, rs, 1, r0), e = (2 * rs) / b + ((15 * Math.PI) / 16) * (rs / b) ** 2;
    assert.ok(Math.abs(sap / e - 1) < 2e-3, `b = ${b}: ${sap} / ${e}`);
  }
});

test('kara delikte gölgenin kenarı: hemen dışı kaçar, hemen içi düşer', () => {
  for (const rs of [0.5, 1, 3]) {
    const k = kenarAcisi(rs, 0);
    assert.equal(izle(k * 1.001, rs, 0).son, 'kacti');
    assert.equal(izle(k * 0.999, rs, 0).son, 'ufuk');
  }
});

test('kürenin görünen kenarı', () => {
  for (const rs of [0.01, 0.3, 0.6, 0.85]) {
    const k = kenarAcisi(rs, 1);
    assert.equal(izle(k * 1.002, rs, 1).son, 'kacti', `rs = ${rs} dış`);
    assert.equal(izle(k * 0.998, rs, 1).son, 'kure', `rs = ${rs} iç`);
  }
});

test('küre ağırlaştıkça arkası da görünür', () => {
  const yari = (rs: number) => izle(kenarAcisi(rs, 1) * 0.9999, rs, 1).phi;
  assert.ok(yari(0) < Math.PI / 2);
  assert.ok(yari(0.35) > Math.PI / 2 + 0.3);
  assert.ok(yari(0.6) > yari(0.35));
});

test('Einstein halkası: zayıf alanda √(2rs/D), küre küçük kütlede örter', () => {
  const rs = 0.02, h = halkaAcisi(rs, 1)!;
  assert.ok(Math.abs(h / Math.sqrt((2 * rs) / 30) - 1) < 0.05, `${h}`);
  assert.equal(halkaAcisi(0.001, 1), null);
  assert.ok(Math.abs(beta(halkaAcisi(0.3, 1)!, 0.3, 1)) < 1e-6);
});

test('tablo sonlu, iki satırı da dolu', () => {
  for (const [rs, R] of [[0.001, 1], [0.3, 1], [COKME_RS * 0.999, 1], [1, 0], [3, 0]]) {
    const t = tablo(rs, R);
    assert.equal(t.length, TABLO_N * 2);
    assert.ok(t.every(Number.isFinite), `rs = ${rs}`);
    assert.ok(Math.abs(t[TABLO_N - 1] - Math.PI) < 0.01, `arkaya bakınca sapma yok: ${t[TABLO_N - 1]}`);
  }
});
