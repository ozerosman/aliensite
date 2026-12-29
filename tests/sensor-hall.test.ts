import test from 'node:test';
import assert from 'node:assert/strict';
import { HALL, adim, hallGerilimi, silindirAlani } from '../src/scripts/elektronik/sensor/hall.ts';

const bagil = (gercek: number, beklenen: number, tol = 0.005) =>
  assert.ok(Math.abs(gercek - beklenen) <= Math.abs(beklenen) * tol, `${gercek} ≠ ${beklenen} (tol ${tol})`);

test('hall: 1 mA, 0,1 T, n = 1e21 m⁻³, t = 10 µm için 62,4 mV ve ters alanda işaret değişir', () => {
  const v = hallGerilimi(0.1, HALL.akim, HALL.tasiyiciYogunlugu, HALL.kalinlik);
  bagil(v, 62.4e-3);
  assert.equal(hallGerilimi(-0.1), -v);
  assert.equal(hallGerilimi(0), 0);
});

test('hall: silindir mıknatıs eksen alanı yüzeyde 424 mT, 5 mm 112 mT, 10 mm 32,6 mT, 20 mm 6,26 mT', () => {
  bagil(silindirAlani(0), 424e-3);
  bagil(silindirAlani(5e-3), 112e-3);
  bagil(silindirAlani(10e-3), 32.6e-3);
  bagil(silindirAlani(20e-3), 6.26e-3);
});

test('hall: anahtar kipi 10 mT\'da açılır, 6 mT\'da kapanır (histerezis)', () => {
  const dt = 1 / 60;
  let d = { acik: false };

  // Yükselirken 8 mT ve 9,9 mT'da henüz kapalı kalır
  d = adim(d, { b: 8e-3 }, dt);
  assert.equal(d.acik, false);
  d = adim(d, { b: 9.9e-3 }, dt);
  assert.equal(d.acik, false);

  // 10 mT'da açılır
  d = adim(d, { b: 10e-3 }, dt);
  assert.equal(d.acik, true);

  // Düşerken 8 mT ve 6,1 mT'da açık kalmaya devam eder (histerezis bandı)
  d = adim(d, { b: 8e-3 }, dt);
  assert.equal(d.acik, true);
  d = adim(d, { b: 6.1e-3 }, dt);
  assert.equal(d.acik, true);

  // 6 mT'da kapanır ve 8 mT'ya çıkınca hâlâ kapalıdır
  d = adim(d, { b: 6e-3 }, dt);
  assert.equal(d.acik, false);
  d = adim(d, { b: 8e-3 }, dt);
  assert.equal(d.acik, false);

  // Ters kutupta açılmaz
  d = adim(d, { b: -20e-3 }, dt);
  assert.equal(d.acik, false);
});
