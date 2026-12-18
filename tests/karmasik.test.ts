// Karmaşık sayı motorunun testleri. Çalıştırmak için: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  k,
  I,
  topla,
  carp,
  bol,
  exp,
  log,
  karekok,
  kuvvet,
  sin,
  cos,
  tan,
  asin,
  acos,
  atan,
  asinh,
  acosh,
  atanh,
  mutlak,
  arg,
  kDerle,
  kHesapla,
  kTaylorKatsayilari,
  kTaylorDeger,
  kMetin,
  KSeriYok,
  type K,
} from '../src/scripts/mat/karmasik.ts';
import { ayristir } from '../src/scripts/mat/agac.ts';

const yakin = (a: K, b: K, tol = 1e-12, mesaj = '') =>
  assert.ok(mutlak({ re: a.re - b.re, im: a.im - b.im }) <= tol * Math.max(1, mutlak(b)), `${mesaj} ${kMetin(a, 15)} ≠ ${kMetin(b, 15)}`);

const NOKTALAR: K[] = [k(0.3, 0.7), k(-1.2, 0.4), k(2, -1.5), k(-0.5, -2.2), k(0.1, 0), k(-3, 0.01)];

test('aritmetik ve esas dallar', () => {
  yakin(carp(k(1, 2), k(3, -1)), k(5, 5));
  yakin(bol(k(5, 5), k(3, -1)), k(1, 2));
  yakin(carp(I, I), k(-1));
  // log(−1) = iπ (kesiğin üst yanı), sqrt(−4) = 2i
  yakin(log(k(-1)), k(0, Math.PI));
  yakin(karekok(k(-4)), k(0, 2));
  assert.equal(arg(k(-2, -0)), Math.PI);
  // Kesiğin iki yanında log sıçrıyor: alttan −iπ'ye yakın
  yakin(log(k(-1, -1e-14)), k(0, -Math.PI), 1e-10);
  // √z² = z sadece sağ yarı düzlemde
  yakin(karekok(carp(k(-1, 1), k(-1, 1))), k(1, -1));
  // i^i = e^(−π/2) (gerçek!)
  yakin(kuvvet(I, I), k(Math.exp(-Math.PI / 2)));
  // tam kuvvetler çarparak: (1 + i)^8 = 16
  yakin(kuvvet(k(1, 1), k(8)), k(16));
  yakin(kuvvet(k(0), k(0)), k(1));
});

test('Euler: e^(iπ) = −1 ve e^(iθ) = cos θ + i sin θ', () => {
  yakin(exp(k(0, Math.PI)), k(-1), 1e-15);
  for (const t of [0.3, 1, 2.5, -1.7]) yakin(exp(k(0, t)), k(Math.cos(t), Math.sin(t)));
  yakin(kHesapla('e^(i*pi) + 1'), k(0), 1e-15);
});

test('özdeşlikler karmaşık noktalarda', () => {
  for (const z of NOKTALAR) {
    const s = sin(z);
    const c = cos(z);
    yakin(topla(carp(s, s), carp(c, c)), k(1), 1e-11, 'sin² + cos²');
    yakin(exp(log(z)), z, 1e-13, 'e^log z');
    yakin(carp(karekok(z), karekok(z)), z, 1e-13, '√z²');
    yakin(sin(asin(z)), z, 1e-10, 'sin asin');
    yakin(cos(acos(z)), z, 1e-10, 'cos acos');
    yakin(tan(atan(z)), z, 1e-10, 'tan atan');
    yakin(kHesapla('sinh(w)', { w: asinh(z) }), z, 1e-10, 'sinh asinh');
    yakin(kHesapla('cosh(w)', { w: acosh(z) }), z, 1e-10, 'cosh acosh');
    yakin(kHesapla('tanh(w)', { w: atanh(z) }), z, 1e-10, 'tanh atanh');
    // esas karekökün gerçek kısmı ≥ 0
    assert.ok(karekok(z).re >= 0);
  }
});

test('derlenen ifade elle hesapla tutuyor', () => {
  const d = kDerle('(z - 1)/(z + 1) + a*z^2 - conj(z) + exp(i*z)', ['z', 'a']);
  assert.deepEqual(d.degiskenler.sort(), ['a', 'z']);
  assert.equal(d.analitik, false);
  for (const z of NOKTALAR) {
    const a = k(0.7);
    const el = topla(
      topla(bol(topla(z, k(-1)), topla(z, k(1))), carp(a, carp(z, z))),
      topla(k(-z.re, z.im), exp(carp(I, z))),
    );
    yakin(d.hesapla({ z, a }), el, 1e-13);
  }
  assert.equal(kDerle('z^2 + sin(z)', ['z']).analitik, true);
  // yan yana yazma çarpma; i sabit
  yakin(kHesapla('2i*z', { z: k(1, 1) }), k(-2, 2));
  assert.throws(() => kDerle('gamma(z)', ['z']), /karmaşık düzlemde yok/);
  assert.throws(() => kDerle('zz', ['z']), /Bilinmeyen/);
});

test('karmaşık Taylor katsayıları', () => {
  // e^z, merkez 0: 1/k!
  const c = kTaylorKatsayilari(ayristir('e^z'), k(0), 10);
  let f = 1;
  for (let j = 0; j <= 10; j++) {
    if (j) f *= j;
    yakin(c[j], k(1 / f), 1e-15);
  }
  // 1/(1 + z²), merkez 0: 1, 0, −1, 0, 1 …
  const g = kTaylorKatsayilari(ayristir('1/(1 + z^2)'), k(0), 8);
  [1, 0, -1, 0, 1, 0, -1, 0, 1].forEach((v, j) => yakin(g[j], k(v), 1e-14));
  // Karmaşık merkez: katsayılardan kurulan polinom yakında fonksiyonla aynı
  const kaynaklar = ['1/(1 + z^2)', 'log(z)', 'sqrt(1 + z)', 'tan(z)', 'atan(z)', 'sin(z)/z', 'z^(1/3)'];
  const a = k(0.4, 0.6);
  for (const s of kaynaklar) {
    const agac = ayristir(s);
    const d = kDerle(s, ['z']);
    const cs = kTaylorKatsayilari(agac, a, 30);
    for (const dz of [k(0.05, 0), k(-0.03, 0.04), k(0, -0.06)]) {
      const z = topla(a, dz);
      yakin(kTaylorDeger(cs, a, z), d.hesapla({ z }), 1e-12, s);
    }
  }
  assert.throws(() => kTaylorKatsayilari(ayristir('abs(z)'), k(1), 4), KSeriYok);
});
