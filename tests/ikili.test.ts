import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  M_GUNES_KG,
  civiltiKutlesi,
  faz,
  frekans,
  genlik,
  kalanSure,
  periyotAzalmasi,
  periyotAzalmasiKg,
  sonFrekans,
  yorungeAraligi,
} from '../src/scripts/gorelilik/ikili.ts';

const bagilYakin = (cikan: number, beklenen: number, tol = 0.001, etiket = '') => {
  const fark = Math.abs(cikan - beklenen) / Math.abs(beklenen);
  assert.ok(
    fark <= tol,
    `${etiket}: çıkan=${cikan}, beklenen=${beklenen}, bağıl fark=${(fark * 100).toFixed(4)}%`,
  );
};

describe('birbirine düşen iki yıldız · kütleçekim dalgası (19)', () => {
  it('36 + 29 M☉ çifti beklenen değerler (±%0,1)', () => {
    bagilYakin(civiltiKutlesi(36, 29), 28.0956, 0.001, 'M_c (36+29)');
    bagilYakin(kalanSure(36, 29, 35), 0.19011, 0.001, 'τ(35 Hz)');
    bagilYakin(kalanSure(36, 29, 20), 0.84548, 0.001, 'τ(20 Hz)');
    bagilYakin(frekans(36, 29, 1), 18.78, 0.001, 'f(1 s)');
    bagilYakin(sonFrekans(36, 29), 67.65, 0.001, 'f_son');
  });

  it('1,4 + 1,4 M☉ nötron yıldızı çifti beklenen değerler (±%0,1)', () => {
    bagilYakin(civiltiKutlesi(1.4, 1.4), 1.21877, 0.001, 'M_c (1.4+1.4)');
    bagilYakin(kalanSure(1.4, 1.4, 35), 35.497, 0.001, 'τ(35 Hz)');
    bagilYakin(kalanSure(1.4, 1.4, 20), 157.87, 0.001, 'τ(20 Hz)');
    bagilYakin(frekans(1.4, 1.4, 1), 133.47, 0.001, 'f(1 s)');
    bagilYakin(sonFrekans(1.4, 1.4), 1570.4, 0.001, 'f_son');
  });

  it('genlik h(100 Hz) beklenen değerler (±%0,1)', () => {
    bagilYakin(genlik(36, 29, 100, 410), 1.622e-21, 0.001, 'h (36+29, 410 Mpc)');
    bagilYakin(genlik(1.4, 1.4, 100, 40), 8.9e-23, 0.001, 'h (1.4+1.4, 40 Mpc)');
  });

  it('Hulse–Taylor ikili atarcası Peters dP/dt = −2,402e-12 (±%0,1)', () => {
    const dp = periyotAzalmasi(1.438, 1.39, 27906.98, 0.6171334);
    bagilYakin(dp, -2.402e-12, 0.001, 'Hulse-Taylor dP/dt (Güneş)');

    const dpKg = periyotAzalmasiKg(1.438 * M_GUNES_KG, 1.39 * M_GUNES_KG, 27906.98, 0.6171334);
    bagilYakin(dpKg, -2.402e-12, 0.001, 'Hulse-Taylor dP/dt (kg)');
  });

  it('fazın zaman türevi dφ/dt = −dφ/dτ = 2π f(τ) (±1e-4) ve ISCO aralığı 6GM/c²', () => {
    const eps = 1e-6;
    for (const [m1, m2, tau] of [
      [36, 29, 0.5],
      [1.4, 1.4, 10],
      [10, 10, 2.5],
    ] as const) {
      // Zaman artarken τ azalır: dφ/dt = -(φ(τ + eps) - φ(τ - eps)) / (2 eps)
      const sayisal = -(faz(m1, m2, tau + eps) - faz(m1, m2, tau - eps)) / (2 * eps);
      const beklenen = 2 * Math.PI * frekans(m1, m2, tau);
      const bagil = Math.abs(sayisal - beklenen) / beklenen;
      assert.ok(bagil < 1e-4, `dφ/dt bağıl fark=${bagil}`);
    }

    // f_son'da Kepler aralığı tam 6GM/c² olmalı
    const fSon = sonFrekans(36, 29);
    const rSon = yorungeAraligi(36, 29, fSon);
    const rBeklenen = 6 * (36 + 29) * 1.32712440018e20 / (299792458 ** 2);
    bagilYakin(rSon, rBeklenen, 1e-12, 'r_ISCO = 6GM/c²');
  });
});
