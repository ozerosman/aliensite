import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  basincP,
  chandrasekharSiniri,
  goreliliksizYaricapKm,
  kutledenYaricap,
  yildizCoz,
} from '../src/scripts/astronomi/beyaz-cuce.ts';

function yakinOran(actual: number, expected: number, oranTol: number, ad: string) {
  const fark = Math.abs(actual - expected);
  assert.ok(
    fark <= Math.abs(expected) * oranTol,
    `${ad}: beklenen ${expected} ± %${(oranTol * 100).toFixed(2)}, çıkan ${actual} (fark %${((fark / Math.abs(expected)) * 100).toFixed(4)})`,
  );
}

describe('Beyaz cüce ve Chandrasekhar sınırı (25)', () => {
  it('merkez yoğunluğundan kütle ve yarıçap tablosu (μ_e = 2, ±%0,2)', () => {
    const tablo: Array<[number, number, number]> = [
      [1e8, 0.14874, 16369],
      [1e9, 0.40081, 10958],
      [1e10, 0.81514, 7085.0],
      [1e11, 1.18051, 4327.6],
      [1e12, 1.36723, 2470.1],
    ];
    for (const [rho, bekM, bekR] of tablo) {
      const s = yildizCoz(rho, 2, 0);
      yakinOran(s.kutleGunes, bekM, 0.002, `ρ=${rho.toExponential()} kütle`);
      yakinOran(s.yaricapKm, bekR, 0.002, `ρ=${rho.toExponential()} yarıçap`);
    }
  });

  it('Chandrasekhar sınırı M_Ch = 1,4563 M_☉ (±%0,1)', () => {
    const mCh = chandrasekharSiniri(2);
    yakinOran(mCh, 1.4563, 0.001, 'M_Ch');
  });

  it('küçük kütlede R ∝ M^(-1/3): 0,01 ile 0,02 M_☉ arasında üs -0,333 ± 0,01', () => {
    const s1 = kutledenYaricap(0.01, 2, 0);
    const s2 = kutledenYaricap(0.02, 2, 0);
    const us = Math.log(s2.yaricapKm / s1.yaricapKm) / Math.log(0.02 / 0.01);
    assert.ok(
      Math.abs(us - -1 / 3) <= 0.01,
      `küçük kütle üssü -0,333 ± 0,01 olmalı, çıkan ${us.toFixed(5)}`,
    );
    // Göreliliksiz eğri küçük kütlede görelilikli çözüme yaklaşır
    const rNr = goreliliksizYaricapKm(0.01, 2);
    yakinOran(s1.yaricapKm, rNr, 0.03, '0,01 M_☉ göreliliksiz yakınlık');
  });

  it('kutledenYaricap ters çözümü yildizCoz ile tutarlı ve küçük x basıncı düzgün', () => {
    const s = kutledenYaricap(0.81514, 2, 32);
    yakinOran(s.yaricapKm, 7085.0, 0.002, 'ters çözüm yarıçap');
    assert.equal(s.profil.length, 32);
    // Küçük x'te P pozitif ve monoton artan olmalı (yuvarlama bozulması yok)
    assert.ok(basincP(1e-4) > 0);
    assert.ok(basincP(1e-3) > basincP(1e-4));
  });
});
