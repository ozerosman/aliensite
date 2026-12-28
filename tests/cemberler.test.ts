import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  alan,
  dftDogrudan,
  hata,
  hazirSekil,
  katsayilar,
  topla,
  yayOrnekle,
  yenidenKur,
  type CemberTerim,
} from '../src/scripts/matematik/cemberler.ts';

function yakin(actual: number, expected: number, tol: number, ad: string) {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${ad}: beklenen ${expected} ± ${tol}, çıkan ${actual} (fark ${Math.abs(actual - expected)})`,
  );
}

function bul(c: readonly CemberTerim[], n: number): CemberTerim {
  return c.find((t) => t.n === n)!;
}

describe('Çizen çemberler / 2B karmaşık Fourier (28)', () => {
  it('çemberde yalnız c_1, elipste (3 ve 1) yalnız c_1 = 2 ve c_-1 = 1 (< 1e-12)', () => {
    const N = 1024;
    // Birim çember
    const cRe = new Float64Array(N);
    const cIm = new Float64Array(N);
    for (let k = 0; k < N; k++) {
      const a = (2 * Math.PI * k) / N;
      cRe[k] = Math.cos(a);
      cIm[k] = Math.sin(a);
    }
    const cc = katsayilar(cRe, cIm);
    for (const t of cc) {
      if (t.n === 1) {
        yakin(t.re, 1, 1e-12, 'çember c_1 re');
        yakin(t.im, 0, 1e-12, 'çember c_1 im');
      } else {
        assert.ok(t.genlik < 1e-12, `çember c_${t.n} sıfır olmalı, çıkan ${t.genlik}`);
      }
    }

    // Elips (yarı eksenler 3 ve 1; t açıyla)
    const eRe = new Float64Array(N);
    const eIm = new Float64Array(N);
    for (let k = 0; k < N; k++) {
      const a = (2 * Math.PI * k) / N;
      eRe[k] = 3 * Math.cos(a);
      eIm[k] = 1 * Math.sin(a);
    }
    const ec = katsayilar(eRe, eIm);
    for (const t of ec) {
      if (t.n === 1) {
        yakin(t.re, 2, 1e-12, 'elips c_1 re');
        yakin(t.im, 0, 1e-12, 'elips c_1 im');
      } else if (t.n === -1) {
        yakin(t.re, 1, 1e-12, 'elips c_-1 re');
        yakin(t.im, 0, 1e-12, 'elips c_-1 im');
      } else {
        assert.ok(t.genlik < 1e-12, `elips c_${t.n} sıfır olmalı, çıkan ${t.genlik}`);
      }
    }
    yakin(alan(ec), 3 * Math.PI, 1e-10, 'elips alanı 3π');
  });

  it('kare (1,-1) başlangıçlı CCW yarı kenar 1: c_1, c_-3, c_5, c_-7 (±2e-4) ve alan 4 (±%0,1)', () => {
    const kare = hazirSekil('kare');
    const { re, im } = yayOrnekle(kare, 1024);
    const c = katsayilar(re, im);

    const bek: Array<[number, number]> = [
      [1, 0.81057],
      [-3, 0.09006],
      [5, 0.03242],
      [-7, 0.01654],
    ];
    for (const [n, k] of bek) {
      const t = bul(c, n);
      yakin(t.re, k, 2e-4, `kare c_${n} re`);
      yakin(t.im, -k, 2e-4, `kare c_${n} im`);
    }
    // n ≠ 1 (mod 4) olan ilk terimler sıfır olmalı
    for (const n of [-6, -5, -4, -2, -1, 0, 2, 3, 4, 6]) {
      assert.ok(bul(c, n).genlik < 2e-4, `kare c_${n} sıfır olmalı, çıkan ${bul(c, n).genlik}`);
    }

    yakin(alan(c), 4.0, 4.0 * 0.001, 'kare alanı');
  });

  it('FFT doğrudan DFT ile, Parseval ve tam yeniden kurulum 1e-10 içinde tutar', () => {
    const sekil = hazirSekil('kalp');
    const { re, im } = yayOrnekle(sekil, 1024);
    const c = katsayilar(re, im);

    // 1) FFT vs doğrudan toplam (seçilmiş frekanslarda 1e-10 içinde)
    for (const n of [-17, -5, -1, 0, 1, 3, 12, 42]) {
      const d = dftDogrudan(re, im, n);
      const f = bul(c, n);
      yakin(f.re, d.re, 1e-10, `FFT vs DFT n=${n} re`);
      yakin(f.im, d.im, 1e-10, `FFT vs DFT n=${n} im`);
    }

    // 2) Parseval: (1/N) ∑ |z_k|² = ∑ |c_n|² (±1e-10)
    let zamanEnerji = 0;
    for (let k = 0; k < re.length; k++) zamanEnerji += re[k] * re[k] + im[k] * im[k];
    zamanEnerji /= re.length;

    let frekEnerji = 0;
    for (const t of c) frekEnerji += t.re * t.re + t.im * t.im;
    yakin(frekEnerji, zamanEnerji, 1e-10, 'Parseval');

    // hata(c, M) doğrudan RMS uzaklıkla eşleşmeli
    const M = 15;
    let kareFark = 0;
    for (let k = 0; k < re.length; k++) {
      const p = topla(c, M, k / re.length);
      const dx = p.x - re[k];
      const dy = p.y - im[k];
      kareFark += dx * dx + dy * dy;
    }
    yakin(hata(c, M), Math.sqrt(kareFark / re.length), 1e-10, 'Parseval RMS hata(c, 15)');

    // 3) Bütün çemberlerle yeniden kurulan noktalar örneklerle 1e-10 içinde aynı
    const geri = yenidenKur(c);
    let maksFark = 0;
    for (let k = 0; k < re.length; k++) {
      const f = Math.hypot(geri.re[k] - re[k], geri.im[k] - im[k]);
      if (f > maksFark) maksFark = f;
    }
    assert.ok(maksFark < 1e-10, `yeniden kurulum farkı < 1e-10 olmalı, çıkan ${maksFark}`);
  });
});
