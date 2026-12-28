import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  LAMBDA_CU,
  braggIkiTheta,
  doluluk,
  duzlemAraligi,
  komsu,
  tozDeseni,
  yapiCarpani,
} from '../src/scripts/kimya/kristal.ts';

function yakin(actual: number, expected: number, tol: number, ad: string) {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${ad}: beklenen ${expected} ± ${tol}, çıkan ${actual} (fark ${Math.abs(actual - expected)})`,
  );
}

describe('Kristalin içi ve X ışını kırınımı (26)', () => {
  it('doluluk oranları, komşu sayıları ve en yakın komşu uzaklıkları', () => {
    yakin(doluluk('sc'), 0.523599, 1e-6, 'sc doluluk');
    yakin(doluluk('bcc'), 0.680175, 1e-6, 'bcc doluluk');
    yakin(doluluk('fcc'), 0.740480, 1e-6, 'fcc doluluk');
    yakin(doluluk('elmas'), 0.340087, 1e-6, 'elmas doluluk');

    assert.equal(komsu('sc').sayi, 6);
    assert.equal(komsu('bcc').sayi, 8);
    assert.equal(komsu('fcc').sayi, 12);
    assert.equal(komsu('elmas').sayi, 4);

    yakin(komsu('sc').uzaklik, 1.0, 1e-6, 'sc uzaklık');
    yakin(komsu('bcc').uzaklik, 0.866025, 1e-6, 'bcc uzaklık');
    yakin(komsu('fcc').uzaklik, 0.707107, 1e-6, 'fcc uzaklık');
    yakin(komsu('elmas').uzaklik, 0.433013, 1e-6, 'elmas uzaklık');
  });

  it('Cu Kα1 (λ = 1,5406 Å) için NaCl, Fe (bcc) ve Cu (fcc) 2θ çizgileri (±0,01°)', () => {
    const kontrol = (yapi: 'nacl' | 'bcc' | 'fcc', a: number, beklenen: Array<[number, number, number, number]>) => {
      const desen = tozDeseni(yapi, a, LAMBDA_CU, 10, 100);
      for (const [h, k, l, ikiT] of beklenen) {
        const bulunan = desen.find((c) => c.h === h && c.k === k && c.l === l);
        assert.ok(bulunan, `${yapi} (${h}${k}${l}) çizgisi desende bulunamadı`);
        yakin(bulunan.ikiTheta, ikiT, 0.01, `${yapi} ${h}${k}${l} 2θ`);
        const dogrudan = braggIkiTheta(duzlemAraligi(a, h, k, l), LAMBDA_CU)!;
        yakin(dogrudan, ikiT, 0.01, `${yapi} ${h}${k}${l} doğrudan`);
      }
      return desen;
    };

    const naclDesen = kontrol('nacl', 5.6402, [
      [1, 1, 1, 27.366],
      [2, 0, 0, 31.703],
      [2, 2, 0, 45.447],
      [2, 2, 2, 56.472],
    ]);
    kontrol('bcc', 2.8665, [
      [1, 1, 0, 44.672],
      [2, 0, 0, 65.020],
      [2, 1, 1, 82.331],
    ]);
    kontrol('fcc', 3.6149, [
      [1, 1, 1, 43.318],
      [2, 0, 0, 50.451],
      [2, 2, 0, 74.129],
    ]);

    // NaCl'de 111, 200'den zayıf olmalı
    const c111 = naclDesen.find((c) => c.h === 1 && c.k === 1 && c.l === 1)!;
    const c200 = naclDesen.find((c) => c.h === 2 && c.k === 0 && c.l === 0)!;
    assert.ok(c111.siddet < c200.siddet, `NaCl 111 (${c111.siddet}) < 200 (${c200.siddet}) olmalı`);
  });

  it('sistematik sönmeler: bcc, fcc ve elmas (|F| < 1e-9)', () => {
    // bcc: h+k+l tek olanlar kaybolur
    for (const [h, k, l] of [
      [1, 0, 0],
      [1, 1, 1],
      [2, 1, 0],
      [3, 0, 0],
    ]) {
      assert.ok(yapiCarpani('bcc', h, k, l).mutlak < 1e-9, `bcc (${h}${k}${l}) sönmeli`);
    }

    // fcc: karışık tek-çift olanlar kaybolur
    for (const [h, k, l] of [
      [1, 0, 0],
      [1, 1, 0],
      [2, 1, 0],
      [2, 1, 1],
    ]) {
      assert.ok(yapiCarpani('fcc', h, k, l).mutlak < 1e-9, `fcc (${h}${k}${l}) sönmeli`);
    }

    // elmas: fcc kuralları + hepsi çift ama toplamı 4'e bölünmeyenler (200, 222, 420)
    for (const [h, k, l] of [
      [1, 0, 0],
      [1, 1, 0],
      [2, 0, 0],
      [2, 2, 2],
      [4, 2, 0],
    ]) {
      assert.ok(yapiCarpani('elmas', h, k, l).mutlak < 1e-9, `elmas (${h}${k}${l}) sönmeli`);
    }
    // elmas izinli: 111, 220, 311, 400
    for (const [h, k, l] of [
      [1, 1, 1],
      [2, 2, 0],
      [3, 1, 1],
      [4, 0, 0],
    ]) {
      assert.ok(yapiCarpani('elmas', h, k, l).mutlak > 1, `elmas (${h}${k}${l}) izinli olmalı`);
    }
  });
});
