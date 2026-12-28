import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  feigenbaum,
  haritaSutunDoldur,
  lyapunov,
  mandelbrotC,
  oturduguYerler,
  periyot,
  superKararliKokler,
  yorunge,
} from '../src/scripts/matematik/lojistik.ts';

function yakin(actual: number, expected: number, tol: number, ad: string) {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${ad}: beklenen ${expected} ± ${tol}, çıkan ${actual} (fark ${Math.abs(actual - expected)})`,
  );
}

describe('Kaosun haritası — lojistik harita (33)', () => {
  it('oturduğu değerler: r = 2,8 → 0,642857; r = 3,2 → 0,513045 ve 0,799455 (±1e-6)', () => {
    const y28 = oturduguYerler(2.8);
    assert.equal(y28.length, 1);
    yakin(y28[0], 0.642857, 1e-6, 'r = 2,8 sabit nokta');

    const y32 = oturduguYerler(3.2);
    assert.equal(y32.length, 2);
    yakin(y32[0], 0.513045, 1e-6, 'r = 3,2 alt dal');
    yakin(y32[1], 0.799455, 1e-6, 'r = 3,2 üst dal');

    const ornekYor = yorunge(2.8, 0.2, 5);
    assert.equal(ornekYor.length, 6);
    yakin(ornekYor[1], 2.8 * 0.2 * 0.8, 1e-12, 'ilk adım');
  });

  it('periyotlar (3,2→2 · 3,5→4 · 3,55→8 · 3,83→3) ve çatallanma sınırları', () => {
    assert.equal(periyot(3.2), 2);
    assert.equal(periyot(3.5), 4);
    assert.equal(periyot(3.55), 8);
    assert.equal(periyot(3.83), 3);

    // İkiye ayrılma r = 3
    assert.equal(periyot(2.99), 1);
    assert.equal(periyot(3.01), 2);

    // Dörde ayrılma r = 1 + √6 = 3,449490
    const r4 = 1 + Math.sqrt(6);
    yakin(r4, 3.44949, 1e-6, '1 + √6');
    assert.equal(periyot(r4 - 0.005), 2);
    assert.equal(periyot(r4 + 0.005), 4);

    // Üçlü pencere başlangıcı r = 1 + √8 = 3,828427
    const r3 = 1 + Math.sqrt(8);
    yakin(r3, 3.828427, 1e-6, '1 + √8');
    assert.equal(periyot(r3 + 0.002), 3);
  });

  it('süper kararlı kökler (±1e-6) ve Feigenbaum oranları (±1e-3)', () => {
    const kokler = superKararliKokler(5);
    assert.equal(kokler.length, 5);
    yakin(kokler[0], 2.0, 1e-6, 'r_0');
    yakin(kokler[1], 3.236068, 1e-6, 'r_1');
    yakin(kokler[2], 3.498562, 1e-6, 'r_2');
    yakin(kokler[3], 3.554641, 1e-6, 'r_3');
    yakin(kokler[4], 3.566667, 1e-6, 'r_4');

    const f = feigenbaum(5);
    assert.equal(f.oranlar.length, 3);
    yakin(f.oranlar[0], 4.7089, 1e-3, 'δ_1');
    yakin(f.oranlar[1], 4.6808, 1e-3, 'δ_2');
    yakin(f.oranlar[2], 4.6630, 1e-3, 'δ_3');
  });

  it('Lyapunov üssü (2,8 · 3,2 · 3,5 · 3,83 ±1e-3 ve 4 ±5e-3) ve Mandelbrot eşleniği', () => {
    yakin(lyapunov(2.8), -0.2231, 1e-3, 'λ(2,8)');
    yakin(lyapunov(3.2), -0.9163, 1e-3, 'λ(3,2)');
    yakin(lyapunov(3.5), -0.8725, 1e-3, 'λ(3,5)');
    yakin(lyapunov(3.83), -0.3697, 1e-3, 'λ(3,83)');
    yakin(lyapunov(4.0), 0.6931, 5e-3, 'λ(4,0)');

    yakin(mandelbrotC(3.0), -0.75, 1e-12, 'Mandelbrot c(3) = −0,75');
    yakin(mandelbrotC(4.0), -2.0, 1e-12, 'Mandelbrot c(4) = −2');
  });

  it('r = 4: kaos sıfıra düşmez, sütun dolar, periyot bulunmaz', () => {
    assert.equal(periyot(4), 0);
    assert.equal(oturduguYerler(4).length, 0);
    const sayim = new Uint32Array(100);
    haritaSutunDoldur(4, 0, 1, sayim, 500, 20000);
    assert.ok(sayim.every((v) => v > 0), 'r = 4 sütununda boş kutu kalmamalı');
  });
});
