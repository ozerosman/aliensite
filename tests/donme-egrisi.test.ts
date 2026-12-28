import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  A0_GAL,
  G_GAL,
  KMS_KPC_MYR,
  REFERANS_PARAM,
  diskHizi,
  diskKutlesiIc,
  haleHizi,
  haleKutlesiIc,
  mondHizi,
  potansiyel,
  tekYildizLeapfrog,
  toplamHiz,
  type GalaksiParam,
} from '../src/scripts/astronomi/donme-egrisi.ts';

function yakin(actual: number, expected: number, tol: number, ad: string) {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${ad}: beklenen ${expected} ± ${tol}, çıkan ${actual} (fark ${Math.abs(actual - expected)})`,
  );
}

describe('Galaksi dönme eğrisi ve karanlık madde (24)', () => {
  const M = 5e10;
  const Rd = 3;
  const vInf = 200;
  const rc = 5;

  it('disk, hale ve toplam hız tablosu (±0,01 km/s)', () => {
    const beklenen: Array<[number, number, number, number]> = [
      [3, 141.155, 63.024, 154.585],
      [6.6, 166.537, 109.757, 199.452],
      [10, 155.984, 133.630, 205.397],
      [20, 110.818, 163.529, 197.541],
      [30, 87.102, 175.011, 195.488],
    ];
    for (const [R, vd, vh, vt] of beklenen) {
      yakin(diskHizi(R, M, Rd), vd, 0.01, `disk R=${R}`);
      yakin(haleHizi(R, vInf, rc), vh, 0.01, `hale R=${R}`);
      yakin(toplamHiz(R, REFERANS_PARAM), vt, 0.01, `toplam R=${R}`);
    }
  });

  it('diskin tepesi R = 6,45 kpc te 166,57 km/s', () => {
    let enR = 0;
    let enV = 0;
    for (let R = 5.5; R <= 7.5; R += 0.005) {
      const v = diskHizi(R, M, Rd);
      if (v > enV) {
        enV = v;
        enR = R;
      }
    }
    yakin(enR, 6.45, 0.02, 'disk tepe R');
    yakin(enV, 166.57, 0.02, 'disk tepe hızı');
  });

  it('30 kpc içinde kalan hale ve disk kütlesi', () => {
    yakin(haleKutlesiIc(30, vInf, rc), 2.1365e11, 2.1365e11 * 1e-4, 'hale M(<30)');
    yakin(diskKutlesiIc(30, M, Rd), 4.9975e10, 4.9975e10 * 1e-4, 'disk M(<30)');
  });

  it('leapfrog yörüngesinde 20 tur boyunca enerji %0,1 den az oynar', () => {
    // R = 10 kpc çevresinde hafif eliptik yörünge (başlangıç hızı daireselin %80'i)
    const vDaire = toplamHiz(10, REFERANS_PARAM);
    const yildiz = { x: 10, y: 0, vx: 0, vy: vDaire * 0.8 };
    const enerji = () => 0.5 * (yildiz.vx ** 2 + yildiz.vy ** 2) + potansiyel(Math.hypot(yildiz.x, yildiz.y), REFERANS_PARAM);

    const e0 = enerji();
    // 1 tur ≈ 2πR / v ≈ 307 Myr → 20 tur ≈ 6140 Myr; dt = 1 Myr → 6200 adım
    const dtMyr = 1.0;
    const turSure = (2 * Math.PI * 10) / (vDaire * KMS_KPC_MYR);
    const adimSay = Math.ceil((20 * turSure) / dtMyr);
    let maksSapma = 0;
    const olcekE = Math.abs(vDaire * vDaire * 0.5);
    for (let s = 0; s < adimSay; s++) {
      tekYildizLeapfrog(yildiz, dtMyr, REFERANS_PARAM);
      if (s % 50 === 0) {
        const sap = Math.abs(enerji() - e0) / olcekE;
        if (sap > maksSapma) maksSapma = sap;
      }
    }
    assert.ok(maksSapma < 0.001, `20 turda enerji oynaması < %0,1 olmalı, çıkan %${(maksSapma * 100).toFixed(4)}`);
  });

  it('MOND çok uzakta v^4 -> G M a_0 (±%1)', () => {
    const pMond: GalaksiParam = { ...REFERANS_PARAM, model: 'mond' };
    const vUzak = mondHizi(5000, pMond.M, pMond.Rd);
    const v4 = vUzak ** 4;
    const beklenen = G_GAL * pMond.M * A0_GAL;
    yakin(v4, beklenen, beklenen * 0.01, 'MOND uzak v^4');
  });
});
