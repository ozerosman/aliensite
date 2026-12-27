import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  HILELI_ZAR,
  HistogramSayac,
  ayrikMoment,
  canlaEnBuyukCdfFarki,
  duzgunToplamYogunluk,
  kuramsalIstatistik,
  zarTamDagilim,
} from '../src/scripts/matematik/dagilim.ts';

describe('zarlardan çan eğrisi (dağılımlar)', () => {
  it('n = 2, 5, 10, 30 adil zar: ortalama, ss, en olası toplam ve çan eğrisi CDF farkı (±1e-6)', () => {
    const beklenen: readonly [number, number, number, number, number][] = [
      [2, 7, 2.415229, 0.166667, 0.016355],
      [5, 17.5, 3.818813, 0.100309, 0.005395],
      [10, 35, 5.400617, 0.072693, 0.002624],
      [30, 105, 9.354143, 0.042423, 0.00087],
    ];

    for (const [n, bOrt, bSs, bTepe, bFark] of beklenen) {
      const ist = kuramsalIstatistik('zar', n)!;
      const dag = zarTamDagilim(n);
      let tepe = 0;
      let toplamP = 0;
      for (let i = 0; i < dag.olasilik.length; i++) {
        if (dag.olasilik[i] > tepe) tepe = dag.olasilik[i];
        toplamP += dag.olasilik[i];
      }
      const cdfFark = canlaEnBuyukCdfFarki(dag, ist.ortalama, ist.ss);

      assert.ok(Math.abs(toplamP - 1) < 1e-12, `n=${n} toplam olasılık=${toplamP}`);
      assert.ok(Math.abs(ist.ortalama - bOrt) < 1e-6, `n=${n} ort=${ist.ortalama}`);
      assert.ok(Math.abs(ist.ss - bSs) < 1e-5, `n=${n} ss=${ist.ss}`);
      assert.ok(Math.abs(tepe - bTepe) < 1e-6, `n=${n} tepe=${tepe}`);
      assert.ok(Math.abs(cdfFark - bFark) < 1e-6, `n=${n} cdfFark=${cdfFark}, beklenen=${bFark}`);
    }
  });

  it('hileli zar: tek zarın ortalaması 4,5 ve varyansı 3,25', () => {
    const m = ayrikMoment(HILELI_ZAR);
    assert.ok(Math.abs(m.ortalama - 4.5) < 1e-12, `ort=${m.ortalama}`);
    assert.ok(Math.abs(m.varyans - 3.25) < 1e-12, `var=${m.varyans}`);
  });

  it('Cauchy: n = 1 ve n = 100 ortalamasının çeyrekleri −1 ve +1 (100 000 örnekte ±0,03)', () => {
    for (const n of [1, 100]) {
      // Ham örnekleri saklamadan ince histogramla çeyrek ölçümü
      const h = new HistogramSayac('cauchy', n, 2026 + n, 2400, 12);
      h.ekle(100_000);
      const q1 = h.yuzdelik(0.25);
      const q3 = h.yuzdelik(0.75);
      assert.ok(Math.abs(q1 - -1) < 0.03, `n=${n} Q1=${q1}`);
      assert.ok(Math.abs(q3 - 1) < 0.03, `n=${n} Q3=${q3}`);
    }
  });

  it('düzgün dağılım toplamının tam yoğunluğu (Irwin–Hall) integrali 1 ve n=2 tepe 1', () => {
    assert.ok(Math.abs(duzgunToplamYogunluk(1, 2) - 1) < 1e-12);
    assert.ok(Math.abs(duzgunToplamYogunluk(1.5, 3) - 0.75) < 1e-12);
    // n = 15 için toplam alan ≈ 1
    let alan = 0;
    const dx = 0.02;
    for (let x = 0; x < 15; x += dx) alan += duzgunToplamYogunluk(x + dx * 0.5, 15) * dx;
    assert.ok(Math.abs(alan - 1) < 1e-4, `n=15 alan=${alan}`);
  });
});
