import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  Radix2FFT,
  analogSicaklikK,
  isilBeklenti,
  karaDelikSicakligiK,
  ufukBenzetimi,
  uzayZamanIsini,
} from '../src/scripts/fizik/analog/ufuk-isima.ts';

const yakin = (a: number, b: number, tol: number, ad: string) =>
  assert.ok(Math.abs(a - b) <= tol, `${ad}: çıkan=${a}, beklenen=${b} ± ${tol}`);

describe('Analog kütleçekim: ufuktan çıkan ışıma', () => {
  it('kendi radix-2 FFT ileri-geri dönüşümü makine hassasiyetinde tersinirdir', () => {
    const N = 256;
    const fft = new Radix2FFT(N);
    const re = new Float64Array(N);
    const im = new Float64Array(N);
    const refRe = new Float64Array(N);
    const refIm = new Float64Array(N);
    for (let i = 0; i < N; i++) {
      re[i] = refRe[i] = Math.cos(0.37 * i) + 0.4 * Math.sin(1.13 * i);
      im[i] = refIm[i] = Math.sin(0.51 * i) - 0.25 * Math.cos(0.89 * i);
    }
    fft.donustur(re, im, false);
    fft.donustur(re, im, true);
    let maksFark = 0;
    for (let i = 0; i < N; i++) {
      maksFark = Math.max(maksFark, Math.abs(re[i] - refRe[i]), Math.abs(im[i] - refIm[i]));
    }
    assert.ok(maksFark < 1e-13, `FFT tersinirlik hatası=${maksFark}`);
  });

  it('ısıl formül ağırlıklı ortalaması tablodaki beş nokta ile eşleşir', () => {
    const tablo: [number, number, number][] = [
      [0.1, 0.02, 0.39929],
      [0.1, 0.03, 0.18082],
      [0.1, 0.05, 0.04689],
      [0.2, 0.05, 0.26410],
      [0.3, 0.05, 0.54191],
    ];
    for (const [kappa, om0, beklenen] of tablo) {
      yakin(isilBeklenti(om0, kappa), beklenen, 1e-4, `formül κ=${kappa} ω0=${om0}`);
    }
  });

  it('beş benzetim satırı ±0,001 içinde ve norm korunumu 1e-4 içinde tutar', (t) => {
    const tablo: [number, number, number, number][] = [
      [0.1, 0.02, 1100, 0.38749],
      [0.1, 0.03, 1100, 0.18152],
      [0.1, 0.05, 1100, 0.04815],
      [0.2, 0.05, 1000, 0.26819],
      [0.3, 0.05, 1000, 0.54842],
    ];
    for (const [kappa, omega0, sure, beklenenSim] of tablo) {
      const res = ufukBenzetimi({ kappa, omega0, sure, K: 1.5 });
      t.diagnostic(
        `κ=${kappa} ω0=${omega0} T=${sure}: sim=${res.sonNorm.betaKare.toFixed(5)} (bek=${beklenenSim}), kor=${res.sonNorm.korunumOrani.toFixed(7)}`,
      );
      yakin(res.sonNorm.korunumOrani, 1, 1e-4, `norm korunumu κ=${kappa} ω0=${omega0}`);
      yakin(res.sonNorm.betaKare, beklenenSim, 1e-3, `|β|² κ=${kappa} ω0=${omega0}`);
    }
  });

  it('K = 0,3’te güçlü dağınım ısıl formülden belirgin sapma üretir', (t) => {
    const kappa = 0.2;
    const omega0 = 0.05;
    const formul = isilBeklenti(omega0, kappa);
    const res = ufukBenzetimi({ kappa, omega0, sure: 1000, K: 0.3 });
    t.diagnostic(
      `K=0,3 (κ=${kappa} ω0=${omega0}): sim=${res.sonNorm.betaKare.toFixed(5)}, formül=${formul.toFixed(5)}, sapma=${(res.sonNorm.betaKare - formul).toFixed(5)}, kor=${res.sonNorm.korunumOrani.toFixed(7)}`,
    );
    yakin(res.sonNorm.korunumOrani, 1, 1e-4, 'K=0,3 norm korunumu');
    const sapma = Math.abs(res.sonNorm.betaKare - formul);
    assert.ok(
      sapma > 0.02,
      `K=0,3'te ısıl formülden belirgin sapma beklenir: sim=${res.sonNorm.betaKare}, formül=${formul}`,
    );
  });

  it('gerçek kara delik (1 M☉ ≈ 6,17e-8 K) ve su kanalı sıcaklığı ile uzay-zaman ışını', () => {
    yakin(karaDelikSicakligiK(1), 6.17e-8, 0.02e-8, '1 M_sun Hawking sıcaklığı');
    const tSu = analogSicaklikK(2.17);
    assert.ok(tSu > 2e-12 && tSu < 3.5e-12, `su kanalı T=${tSu}`);

    const daginimsiz = uzayZamanIsini(900, 0.125, 0.2, 1.5, false, 900, 2);
    const daginimli = uzayZamanIsini(900, 0.125, 0.2, 1.5, true, 900, 2);
    // Dağınımsız ışın ufuk x_h = 600'e yapışır; dağınımlı ışın geri döner (x tekrar büyür)
    const sonDaginimsiz = daginimsiz[daginimsiz.length - 1].x;
    const minDaginimli = Math.min(...daginimli.map((n) => n.x));
    const sonDaginimli = daginimli[daginimli.length - 1].x;
    assert.ok(Math.abs(sonDaginimsiz - 600) < 2, `dağınımsız ufukta kalmalı: x=${sonDaginimsiz}`);
    assert.ok(sonDaginimli > minDaginimli + 40, `dağınımlı ışın geri dönmeli: min=${minDaginimli}, son=${sonDaginimli}`);
  });
});
