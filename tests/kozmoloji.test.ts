// Kozmoloji hesabı testleri: bilinen Planck 2018 sonuçlarıyla ve kendi içinde tutarlılıkla karşılaştırma. Çalıştırmak için: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  PLANCK,
  evrenYasi,
  evrenUfku,
  esHareketliUzaklik,
  geriBakis,
  zUzaklıktan,
  zamanA,
  olcekCarpani,
  hubbleUzunlugu,
  zHizdan,
  yayilmaUzakligi,
  aciDerece,
  Z_CMB,
} from '../src/scripts/astronomi/kozmoloji.ts';

const yakin = (a: number, b: number, tol: number, ad: string) => assert.ok(Math.abs(a - b) <= tol, `${ad}: ${a} ≠ ${b} ± ${tol}`);

test('düzlük: Om + Or + OL = 1', () => {
  yakin(PLANCK.Om + PLANCK.Or + PLANCK.OL, 1, 1e-12, 'toplam');
  yakin(PLANCK.Or, 9.2e-5, 0.3e-5, 'Or');
});

test('evrenin yaşı Planck ile uyumlu (13,8 Gyr)', () => {
  yakin(evrenYasi(), 13.8, 0.1, 'yaş');
});

test('evren ufku yaklaşık 14,2 Gpc (46 milyar ışık yılı)', () => {
  yakin(evrenUfku() / 1000, 14.2, 0.3, 'ufuk Gpc');
});

test('küçük z: D ≈ cz/H0 ve geri bakış ≈ D/c', () => {
  const z = 0.002;
  yakin(esHareketliUzaklik(z), (z * hubbleUzunlugu()), 0.01 * z * hubbleUzunlugu(), 'D');
  yakin(geriBakis(z), (esHareketliUzaklik(z) * 3.0856775814913673e19) / 299792.458 / 3.15576e16, 1e-3 * geriBakis(z) + 1e-6, 'lookback');
});

test('z = 0,1: D ≈ 434 Mpc, geri bakış ≈ 1,3 Gyr', () => {
  yakin(esHareketliUzaklik(0.1), 434, 6, 'D(0,1)');
  yakin(geriBakis(0.1), 1.3, 0.05, 'lookback(0,1)');
});

test('geri bakış zamanı (ışık yılı) ile bugünkü uzaklık ayrı sayılar: z = 3\'te bugünkü uzaklık geri bakıştan ~1,8 kat büyük', () => {
  const z = 3;
  const Dgly = (esHareketliUzaklik(z) * 3.2615638) / 1000;
  assert.ok(Dgly > geriBakis(z) * 1.6, 'bugünkü uzaklık geri bakıştan çok büyük olmalı');
  assert.ok(yayilmaUzakligi(z) < esHareketliUzaklik(z));
});

test('z ↔ D ters çevirme', () => {
  for (const z of [0.01, 0.3, 2, 10]) yakin(zUzaklıktan(esHareketliUzaklik(z)), z, 1e-6 * (1 + z), 'z');
});

test('a(t) ters çevirme ve bugün a = 1', () => {
  yakin(olcekCarpani(evrenYasi()), 1, 1e-6, 'a(t0)');
  for (const a of [0.1, 0.5, 2, 3]) yakin(olcekCarpani(zamanA(a)), a, 1e-6 * a, 'a');
  assert.ok(olcekCarpani(evrenYasi() + 20) > 1.5, 'gelecekte evren genişlemeye devam eder');
});

test('CMB yüzeyinin bugünkü uzaklığı ufuktan biraz küçük (≈ 14,0 Gpc)', () => {
  const D = esHareketliUzaklik(Z_CMB) / 1000;
  yakin(D, 13.9, 0.3, 'D(CMB)');
  assert.ok(D < evrenUfku() / 1000);
});

test('hız → z ve Andromeda\'nın görünür boyutu (~2°–3°)', () => {
  yakin(zHizdan(3000), 0.01005, 1e-4, 'z');
  const derece = aciDerece(2 * 22, 785); // ~ 44 kpc çap, 785 kpc
  assert.ok(derece > 2.5 && derece < 4, `açı ${derece}`);
});
