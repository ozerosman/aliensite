import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DER_RAD,
  RAD_DER,
  SABIT_DT,
  VARSAYILAN_PARAM,
  aciFarki,
  enerji,
  ilerlet,
  kucukSalinimFrekanslari,
  rk4Adim,
  type CiftSarkacDurum,
} from '../src/scripts/fizik/cift-sarkac.ts';

function durgun(t1Der: number, t2Der: number): CiftSarkacDurum {
  return { t1: t1Der * DER_RAD, w1: 0, t2: t2Der * DER_RAD, w2: 0 };
}

function adimla(d: CiftSarkacDurum, sure: number): CiftSarkacDurum {
  const n = Math.round(sure / SABIT_DT);
  let s = d;
  for (let i = 0; i < n; i++) s = rk4Adim(s, SABIT_DT, VARSAYILAN_PARAM);
  return s;
}

describe('çift sarkaç fiziği', () => {
  it('90°, 90° bırakma: 1 s, 2 s, 5 s açıları ±0,01°', () => {
    const d0 = durgun(90, 90);
    const d1 = adimla(d0, 1);
    const d2 = adimla(d1, 1);
    const d5 = adimla(d2, 3);
    assert.ok(Math.abs(d1.t1 * RAD_DER - -35.815) < 0.01, `1s t1=${d1.t1 * RAD_DER}`);
    assert.ok(Math.abs(d1.t2 * RAD_DER - -59.277) < 0.01, `1s t2=${d1.t2 * RAD_DER}`);
    assert.ok(Math.abs(d2.t1 * RAD_DER - -27.672) < 0.01, `2s t1=${d2.t1 * RAD_DER}`);
    assert.ok(Math.abs(d2.t2 * RAD_DER - -75.862) < 0.01, `2s t2=${d2.t2 * RAD_DER}`);
    assert.ok(Math.abs(d5.t1 * RAD_DER - -35.935) < 0.01, `5s t1=${d5.t1 * RAD_DER}`);
    assert.ok(Math.abs(d5.t2 * RAD_DER - -74.56) < 0.01, `5s t2=${d5.t2 * RAD_DER}`);
  });

  it('10°, 10° bırakma: 1 s, 2 s, 5 s açıları ±0,01°', () => {
    const d0 = durgun(10, 10);
    const d1 = adimla(d0, 1);
    const d2 = adimla(d1, 1);
    const d5 = adimla(d2, 3);
    assert.ok(Math.abs(d1.t1 * RAD_DER - -4.969) < 0.01, `1s t1=${d1.t1 * RAD_DER}`);
    assert.ok(Math.abs(d1.t2 * RAD_DER - -10.682) < 0.01, `1s t2=${d1.t2 * RAD_DER}`);
    assert.ok(Math.abs(d2.t1 * RAD_DER - 1.408) < 0.01, `2s t1=${d2.t1 * RAD_DER}`);
    assert.ok(Math.abs(d2.t2 * RAD_DER - -0.217) < 0.01, `2s t2=${d2.t2 * RAD_DER}`);
    assert.ok(Math.abs(d5.t1 * RAD_DER - 5.912) < 0.01, `5s t1=${d5.t1 * RAD_DER}`);
    assert.ok(Math.abs(d5.t2 * RAD_DER - 11.547) < 0.01, `5s t2=${d5.t2 * RAD_DER}`);
  });

  it('120°, 120° bırakma: 1 s, 2 s, 5 s açıları ±0,01°', () => {
    const d0 = durgun(120, 120);
    const d1 = adimla(d0, 1);
    const d2 = adimla(d1, 1);
    const d5 = adimla(d2, 3);
    assert.ok(Math.abs(d1.t1 * RAD_DER - -16.823) < 0.01, `1s t1=${d1.t1 * RAD_DER}`);
    assert.ok(Math.abs(d1.t2 * RAD_DER - -53.714) < 0.01, `1s t2=${d1.t2 * RAD_DER}`);
    assert.ok(Math.abs(d2.t1 * RAD_DER - -109.525) < 0.01, `2s t1=${d2.t1 * RAD_DER}`);
    assert.ok(Math.abs(d2.t2 * RAD_DER - -108.281) < 0.01, `2s t2=${d2.t2 * RAD_DER}`);
    assert.ok(Math.abs(d5.t1 * RAD_DER - -119.0) < 0.01, `5s t1=${d5.t1 * RAD_DER}`);
    assert.ok(Math.abs(d5.t2 * RAD_DER - -91.508) < 0.01, `5s t2=${d5.t2 * RAD_DER}`);
  });

  it('30 s boyunca enerji 1e-6 J içinde korunur', () => {
    let s = durgun(120, 120);
    const e0 = enerji(s);
    let enBuyukSapma = 0;
    for (let i = 0; i < 30_000; i++) {
      s = rk4Adim(s);
      const sapma = Math.abs(enerji(s) - e0);
      if (sapma > enBuyukSapma) enBuyukSapma = sapma;
    }
    assert.ok(enBuyukSapma < 1e-6, `enerji sapması=${enBuyukSapma}`);
  });

  it('küçük salınımın iki açısal frekansı 2,397 ve 5,787 rad/s', () => {
    const [w1, w2] = kucukSalinimFrekanslari(1, 9.81);
    assert.ok(Math.abs(w1 - 2.397) < 0.001, `w1=${w1}`);
    assert.ok(Math.abs(w2 - 5.787) < 0.001, `w2=${w2}`);

    // Özmodları doğrudan simüle edip ilk sıfır geçişiyle frekansı doğrula:
    // Mod 1: t2 = sqrt(2)*t1, Mod 2: t2 = -sqrt(2)*t1
    const eps = 1e-3;
    for (const [carpan, beklenenW] of [
      [Math.SQRT2, w1],
      [-Math.SQRT2, w2],
    ] as const) {
      let s: CiftSarkacDurum = { t1: eps, w1: 0, t2: carpan * eps, w2: 0 };
      let onceki = s.t1;
      let tGecis = 0;
      for (let i = 1; i <= 5000; i++) {
        s = rk4Adim(s);
        if (onceki > 0 && s.t1 <= 0) {
          const oran = onceki / (onceki - s.t1);
          tGecis = (i - 1 + oran) * SABIT_DT;
          break;
        }
        onceki = s.t1;
      }
      const olculenW = Math.PI / (2 * tGecis);
      assert.ok(Math.abs(olculenW - beklenenW) < 1e-3, `ölçülen=${olculenW}, beklenen=${beklenenW}`);
    }
  });

  it('kaos: 1e-6 rad fark 10 s sonra 120°,120°’de ~0,06 rad, 10°,10°’de < 2e-6 rad', () => {
    const a120 = adimla(durgun(120, 120), 10);
    const b120 = adimla({ ...durgun(120, 120), t1: 120 * DER_RAD + 1e-6 }, 10);
    const fark120 = aciFarki(a120, b120);
    assert.ok(fark120 > 0.03 && fark120 < 0.12, `120° 10s fark=${fark120}`);

    const a10 = adimla(durgun(10, 10), 10);
    const b10 = adimla({ ...durgun(10, 10), t1: 10 * DER_RAD + 1e-6 }, 10);
    const fark10 = aciFarki(a10, b10);
    assert.ok(fark10 < 2e-6, `10° 10s fark=${fark10}`);
  });

  it('birikimli ilerletme kare süresinden bağımsızdır', () => {
    const d0 = durgun(90, 90);
    // 60 fps benzeri 1/60 s kareler vs 30 fps 1/30 s kareler, toplam 1 s
    let s1 = d0;
    let b1 = 0;
    for (let i = 0; i < 60; i++) {
      const r = ilerlet(s1, 1 / 60, b1);
      s1 = r.durum;
      b1 = r.birikim;
    }
    let s2 = d0;
    let b2 = 0;
    for (let i = 0; i < 30; i++) {
      const r = ilerlet(s2, 1 / 30, b2);
      s2 = r.durum;
      b2 = r.birikim;
    }
    assert.equal(s1.t1, s2.t1);
    assert.equal(s1.t2, s2.t2);
  });
});
