import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  basaDonmeOlasiligi,
  isi1BAdim,
  isi1BKur,
  isi2BAdim,
  isi2BKur,
  normalBirikimli,
  toplamIsi2B,
  yuruyus1B,
  yuruyus2BAdim,
  yuruyus2BGeri,
  yuruyus2BKur,
} from '../src/scripts/fizik/yayilma.ts';

function yakin(actual: number, expected: number, tol: number, ad: string) {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${ad}: beklenen ${expected} ± ${tol}, çıkan ${actual} (fark ${Math.abs(actual - expected)})`,
  );
}

describe('Rastgele yürüyüşten ısıya (30)', () => {
  it('20 000 yürüyüşçü, 400 adım: <x²> = 400 (±%4) ve normalle KS farkı < 0,02', () => {
    const N = 20000;
    const adim = 400;
    const x = yuruyus1B(N, adim, 3001);

    let x2Top = 0;
    for (let i = 0; i < N; i++) x2Top += x[i] * x[i];
    const x2Ort = x2Top / N;
    yakin(x2Ort, 400, 400 * 0.04, '<x²>');

    // Tek-çift boşluğu için yarım kaydırma (süreklilik düzeltmesi: x_i + 1) ile Kolmogorov-Smirnov
    const sirali = Array.from(x).sort((a, b) => a - b);
    const sigma = Math.sqrt(adim); // 20
    let maksFark = 0;
    for (let i = 0; i < N; i++) {
      // Aynı değerlerin sonuncusunda değerlendir
      if (i + 1 < N && sirali[i + 1] === sirali[i]) continue;
      const emp = (i + 1) / N;
      const kur = normalBirikimli(sirali[i] + 1, 0, sigma);
      const f = Math.abs(emp - kur);
      if (f > maksFark) maksFark = f;
    }
    assert.ok(maksFark < 0.02, `en büyük birikimli fark < 0,02 olmalı, çıkan ${maksFark}`);
  });

  it('başa dönme olasılığı: 10 adımda 0,246094 ve 100 adımda 0,0795892 (±1e-7)', () => {
    yakin(basaDonmeOlasiligi(10), 0.246094, 1e-6, '10 adım');
    yakin(basaDonmeOlasiligi(10), 252 / 1024, 1e-12, '10 adım tam');
    yakin(basaDonmeOlasiligi(100), 0.0795892, 1e-7, '100 adım');
  });

  it('1B Crank-Nicolson: sin(πx) tepe t=0,1 te 0,372708 (±1e-3)', () => {
    const n = 101;
    const dx = 1 / (n - 1);
    const d = isi1BKur(n, dx, 1, 'sabit');
    for (let i = 0; i < n; i++) d.u[i] = Math.sin(Math.PI * i * dx);
    for (let s = 0; s < 100; s++) isi1BAdim(d, 0.001);
    const tepe = d.u[(n - 1) >> 1];
    yakin(tepe, 0.372708, 1e-3, 'sin(πx) t=0,1 tepe');
  });

  it('1B basamak başlangıcı (x<0 da 1), Dt = 0,01: x = 0; 0,1; 0,2 (±2e-3)', () => {
    const n = 201; // x ∈ [-1, 1], dx = 0,01
    const dx = 0.01;
    const d = isi1BKur(n, dx, 1, 'sabit');
    const orta = 100;
    for (let i = 0; i < n; i++) {
      d.u[i] = i < orta ? 1 : i === orta ? 0.5 : 0;
    }
    for (let s = 0; s < 100; s++) isi1BAdim(d, 0.0001); // Dt = 0,01
    yakin(d.u[orta], 0.5, 2e-3, 'basamak x=0');
    yakin(d.u[orta + 10], 0.239750, 2e-3, 'basamak x=0,1');
    yakin(d.u[orta + 20], 0.078650, 2e-3, 'basamak x=0,2');
  });

  it('yalıtılmış kenarda toplam ısı 5000 adımda 1e-9 içinde sabit (1B ve 2B) + 2B geri sarma tam', () => {
    // 1B yalıtılmış Crank-Nicolson
    const d1 = isi1BKur(41, 0.05, 1, 'yalitilmis');
    for (let i = 10; i < 20; i++) d1.u[i] = 1;
    const top1Bas = d1.u.reduce((a, b) => a + b, 0);
    for (let s = 0; s < 5000; s++) isi1BAdim(d1, 0.002);
    const top1Son = d1.u.reduce((a, b) => a + b, 0);
    yakin(top1Son, top1Bas, 1e-9, '1B yalıtılmış toplam ısı');

    // 2B yalıtılmış açık şema (r = 0,2)
    const d2 = isi2BKur(16, 16, 1, 0.2, 'yalitilmis');
    d2.u[8 * 16 + 8] = 5;
    d2.u[4 * 16 + 11] = 2.5;
    const top2Bas = toplamIsi2B(d2);
    for (let s = 0; s < 5000; s++) isi2BAdim(d2, 1);
    const top2Son = toplamIsi2B(d2);
    yakin(top2Son, top2Bas, 1e-9, '2B yalıtılmış toplam ısı');

    // 2B yürüyüş geri sarma başlangıca eksiksiz döner
    const w = yuruyus2BKur(50, 40, 40, 20, 20, 3003, 40);
    for (let s = 0; s < 25; s++) yuruyus2BAdim(w);
    for (let s = 0; s < 25; s++) assert.equal(yuruyus2BGeri(w), true);
    for (let i = 0; i < 50; i++) {
      assert.equal(w.x[i], 20);
      assert.equal(w.y[i], 20);
    }
  });
});
