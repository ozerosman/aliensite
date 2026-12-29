import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BAROMETRE,
  basinc,
  ortalamaOlcum,
  yukseklik,
  yukseklikGurultusu,
  zarSehimi,
} from '../src/scripts/elektronik/sensor/barometre.ts';

const bagil = (gercek: number, beklenen: number, tol = 0.005) =>
  assert.ok(Math.abs(gercek - beklenen) <= Math.abs(beklenen) * tol, `${gercek} ≠ ${beklenen} (tol ${tol})`);
const yak = (a: number, b: number, t: number) => assert.ok(Math.abs(a - b) <= t, `${a} ≠ ${b}`);

function ureticim(tohum: number): () => number {
  let s = tohum >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return (s + 0.5) / 4294967296;
  };
}

test('barometre: standart atmosfer basınç düşüşü ve ters işlev', () => {
  const p0 = basinc(0);
  yak(p0, 101325, 1e-9);
  bagil(p0 - basinc(1), 12.01);
  bagil(p0 - basinc(3), 36.03);
  bagil(basinc(1000), 89875);

  // Ters işlev: 90 000 Pa -> 988,5 m ve gidiş-dönüş tutarlılığı
  bagil(yukseklik(90000), 988.5);
  yak(yukseklik(basinc(450)), 450, 1e-9);
});

test('barometre: zar orta sehimi deniz düzeyinde 0,805 µm, 1 m çıkınca 0,095 nm azalır', () => {
  const w0 = zarSehimi(basinc(0));
  const w1 = zarSehimi(basinc(1));
  bagil(w0, 0.805e-6);
  bagil(w0 - w1, 0.095e-9);
});

test('barometre: 1 Pa rms gürültü ≈ 8,3 cm; n ölçüm ortalaması √n kadar azaltır', () => {
  const sigma1 = yukseklikGurultusu(BAROMETRE.gurultuRms, 1);
  bagil(sigma1, 0.08325, 0.01);
  bagil(yukseklikGurultusu(BAROMETRE.gurultuRms, 16), sigma1 / 4, 1e-9);

  // Benzetim doğrulaması: n = 1 ve n = 16 ortalamaların yükseklik standart sapmaları
  const rng = ureticim(777);
  const p0 = basinc(0);
  const deneme = 1000;
  const sapmaOlc = (n: number) => {
    let kare = 0;
    for (let i = 0; i < deneme; i++) {
      const h = yukseklik(ortalamaOlcum(p0, n, rng, 1));
      kare += h * h;
    }
    return Math.sqrt(kare / deneme);
  };
  const s1 = sapmaOlc(1);
  const s16 = sapmaOlc(16);
  bagil(s1, sigma1, 0.08);
  bagil(s16, sigma1 / 4, 0.08);
  bagil(s1 / s16, 4, 0.12);
});
