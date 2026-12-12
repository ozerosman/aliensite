// Koordinat sistemleri testleri. Çalıştırmak için: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  donustur,
  kartezyene,
  sistemde,
  olcekCarpanlari,
  birimVektorler,
  tegetVektor,
  bilesenler,
  kartezyenBilesen,
  gradyanEgri,
  diverjansEgri,
  rotasyonelEgri,
  laplasyenEgri,
  nokta,
  boy,
  SISTEMLER,
  type V3,
} from '../src/scripts/tezgah/koordinat.ts';

const yakin = (a: number, b: number, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} ≉ ${b}`);
const yakinV = (a: number[], b: number[], tol = 1e-6) => a.forEach((x, i) => yakin(x, b[i], tol));

// Sekiz bölgenin hepsinden ve eksenlere yakın noktalar
const NOKTALAR: V3[] = [
  [1, 1, 1],
  [-1.3, 0.4, 2],
  [-0.7, -2.1, -0.5],
  [2.2, -0.9, -1.4],
  [0.3, 0.01, 3],
  [-2, 1e-3, 0],
];

test('gidiş-dönüş: kartezyen → sistem → kartezyen', () => {
  for (const p of NOKTALAR) for (const s of SISTEMLER) yakinV(kartezyene(s, sistemde(s, p)), p, 1e-12);
});

test('bilinen değerler ve açı aralıkları', () => {
  const k = donustur([1, 1, Math.SQRT2]);
  yakin(k.kuresel.r, 2);
  yakin(k.kuresel.theta, Math.PI / 4);
  yakin(k.kuresel.phi, Math.PI / 4);
  yakin(k.silindirik.s, Math.SQRT2);
  // x < 0 yarısı: atan(y/x) burada yanlış çeyrek verirdi
  yakin(donustur([-1, 1, 0]).silindirik.phi, (3 * Math.PI) / 4);
  yakin(donustur([0, -1, 0]).silindirik.phi, (3 * Math.PI) / 2);
  yakin(donustur([0, 0, -2]).kuresel.theta, Math.PI);
  for (const p of NOKTALAR) {
    const d = donustur(p);
    assert.ok(d.kuresel.phi >= 0 && d.kuresel.phi < 2 * Math.PI);
    assert.ok(d.kuresel.theta >= 0 && d.kuresel.theta <= Math.PI);
  }
});

test('tekil yerler: z ekseni ve merkez', () => {
  const eksen = donustur([0, 0, 1.5]);
  assert.equal(eksen.phiTanimsiz, true);
  assert.equal(eksen.thetaTanimsiz, false);
  yakin(eksen.kuresel.theta, 0);
  const merkez = donustur([0, 0, 0]);
  assert.equal(merkez.phiTanimsiz, true);
  assert.equal(merkez.thetaTanimsiz, true);
  assert.equal(donustur([1e-3, 0, 1]).phiTanimsiz, false);
});

test('birim vektörler: boyu 1, birbirine dik, sağ el sistemi', () => {
  for (const p of NOKTALAR)
    for (const s of SISTEMLER) {
      const [a, b, c] = birimVektorler(s, sistemde(s, p));
      for (const e of [a, b, c]) yakin(boy(e), 1, 1e-12);
      yakin(nokta(a, b), 0, 1e-12);
      yakin(nokta(b, c), 0, 1e-12);
      yakin(nokta(c, a), 0, 1e-12);
      // a × b = c
      const capraz: V3 = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      yakinV(capraz, c, 1e-12);
    }
});

test('birim vektör ve ölçek çarpanı tanımı: ∂r/∂q_i = h_i q̂_i', () => {
  for (const p of NOKTALAR)
    for (const s of SISTEMLER) {
      const q = sistemde(s, p);
      const h = olcekCarpanlari(s, q);
      const e = birimVektorler(s, q);
      for (let i = 0; i < 3; i++) {
        const t = tegetVektor(s, q, i);
        yakin(boy(t), h[i], 1e-6);
        yakinV(t, e[i].map((x) => x * h[i]), 1e-6);
      }
    }
});

test('bileşen dönüşümü gidiş-dönüş', () => {
  const F: V3 = [0.3, -1.2, 2.5];
  for (const p of NOKTALAR)
    for (const s of SISTEMLER) {
      const q = sistemde(s, p);
      yakinV(kartezyenBilesen(s, q, bilesenler(s, q, F)), F, 1e-12);
      yakin(boy(bilesenler(s, q, F)), boy(F), 1e-12);
    }
});

// Aynı alan üç sistemde: eğri koordinat formülleri kartezyen hesapla aynı sonucu vermeli.
// Alan kartezyende verilir; her sistemde bileşenlerine çevrilip formülle türev alınır.
function egriAlan(s: (typeof SISTEMLER)[number], F: (p: V3) => V3) {
  return (q: V3) => bilesenler(s, q, F(kartezyene(s, q)));
}

test('div ve curl: üç sistem aynı sonucu verir', () => {
  // F = (x²y, yz, xz³) gibi düzgün bir alan; div = 2xy + z + 3xz², curl = (−y, −z³, −x²)
  const F = ([x, y, z]: V3): V3 => [x * x * y, y * z, x * z ** 3];
  const div = ([x, y, z]: V3) => 2 * x * y + z + 3 * x * z * z;
  const curl = ([x, y, z]: V3): V3 => [-y, -(z ** 3), -x * x];
  for (const p of NOKTALAR.slice(0, 4))
    for (const s of SISTEMLER) {
      const q = sistemde(s, p);
      yakin(diverjansEgri(s, egriAlan(s, F), q), div(p), 1e-5);
      yakinV(kartezyenBilesen(s, q, rotasyonelEgri(s, egriAlan(s, F), q)), curl(p), 1e-5);
    }
});

test('grad ve Laplasyen: üç sistem aynı sonucu verir', () => {
  const f = ([x, y, z]: V3) => x * x * y + Math.sin(z) + x * z;
  const grad = ([x, y, z]: V3): V3 => [2 * x * y + z, x * x, Math.cos(z) + x];
  const lap = ([x, y, z]: V3) => 2 * y - Math.sin(z);
  for (const p of NOKTALAR.slice(0, 4))
    for (const s of SISTEMLER) {
      const q = sistemde(s, p);
      const fq = (qq: V3) => f(kartezyene(s, qq));
      yakinV(kartezyenBilesen(s, q, gradyanEgri(s, fq, q)), grad(p), 1e-6);
      yakin(laplasyenEgri(s, fq, q), lap(p), 1e-3);
    }
});

test('bilinen alanlar: nokta yük ve düz tel', () => {
  // E = r̂/r²: merkez dışında div = 0, curl = 0
  const E = (q: V3): V3 => [1 / (q[0] * q[0]), 0, 0];
  const q: V3 = [1.7, 0.8, 2.3];
  yakin(diverjansEgri('kuresel', E, q), 0, 1e-6);
  yakinV(rotasyonelEgri('kuresel', E, q), [0, 0, 0], 1e-6);
  // B = φ̂/s: div = 0, curl = 0 (tel dışında)
  const B = (q: V3): V3 => [0, 1 / q[0], 0];
  yakin(diverjansEgri('silindirik', B, [1.2, 0.5, 0.3]), 0, 1e-6);
  yakinV(rotasyonelEgri('silindirik', B, [1.2, 0.5, 0.3]), [0, 0, 0], 1e-6);
  // Dönen alan s φ̂ = (−y, x, 0): curl = 2 ẑ
  const D = (q: V3): V3 => [0, q[0], 0];
  yakinV(rotasyonelEgri('silindirik', D, [1.2, 0.5, 0.3]), [0, 0, 2], 1e-6);
});

// Hazır alanlar: her sistemdeki elle yazılmış formül aynı alanı vermeli; div ve curl üç sistemde aynı çıkmalı.
import { ALANLAR } from '../src/scripts/tezgah/alanlar.ts';

test('hazır alanlar: üç yazılış aynı alan, div ve curl her sistemde aynı', () => {
  const noktalar: V3[] = [
    [1, 1.5, 0.8],
    [-1.3, 0.4, 2],
    [-0.7, -2.1, -0.5],
  ];
  for (const a of ALANLAR)
    for (const p of noktalar) {
      const Fk = a.F.kartezyen(p);
      const divK = diverjansEgri('kartezyen', a.F.kartezyen, p);
      const curlK = rotasyonelEgri('kartezyen', a.F.kartezyen, p);
      for (const s of SISTEMLER) {
        const q = sistemde(s, p);
        yakinV(kartezyenBilesen(s, q, a.F[s](q)), Fk, 1e-12);
        yakin(diverjansEgri(s, a.F[s], q), divK, 1e-5);
        yakinV(kartezyenBilesen(s, q, rotasyonelEgri(s, a.F[s], q)), curlK, 1e-5);
      }
    }
});
