import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ISIK,
  adim,
  fotodiyotAkimi,
  fotodiyotKesim,
  ldrDirenci,
  ldrIletkenligi,
  ldrTitresimGenligi,
} from '../src/scripts/elektronik/sensor/isik.ts';

const bagil = (gercek: number, beklenen: number, tol = 0.005) =>
  assert.ok(Math.abs(gercek - beklenen) <= Math.abs(beklenen) * tol, `${gercek} ≠ ${beklenen} (tol ${tol})`);

test('isik: LDR durağan direnci 1 lx 75,2 kΩ, 100 lx 2,99 kΩ, 1000 lx 597 Ω', () => {
  bagil(ldrDirenci(1), 75.2e3);
  bagil(ldrDirenci(100), 2.99e3);
  bagil(ldrDirenci(1000), 597);
  assert.equal(ldrDirenci(0), Infinity);
});

test('isik: LDR iletkenlik yükselme 30 ms ve düşme 60 ms zaman sabiti (dt = 1/60 s ile doğru)', () => {
  const gHedef = ldrIletkenligi(100);
  const oran1e = 1 - Math.exp(-1);

  // Yükselme: 0 -> 100 lx, 30 ms = 0,03 s (1/60 s adım x 1,8 değil; tam 30 ms ve ayrıca 1/60 s adımla 60 ms = 2τ test edilir)
  let yuk = { iletkenlik: 0, direnc: Infinity };
  // 4 kare x (1/60 s) = 1/15 s = 66,67 ms; kuramsal değer gHedef*(1 - exp(-(1/15)/0,03))
  for (let i = 0; i < 4; i++) yuk = adim(yuk, { aydinlik: 100 }, 1 / 60);
  bagil(yuk.iletkenlik, gHedef * (1 - Math.exp(-(4 / 60) / ISIK.ldrTauYukselme)), 1e-9);

  // Tek 30 ms adımda tam 1 - 1/e
  const yuk1 = adim({ iletkenlik: 0, direnc: Infinity }, { aydinlik: 100 }, 0.03);
  bagil(yuk1.iletkenlik / gHedef, oran1e, 1e-9);

  // Düşme: 100 lx -> 0 lx, 60 ms'de tam 1/e kalır; 1/60 s ile 6 adımda 100 ms sonrası
  const dus1 = adim({ iletkenlik: gHedef, direnc: 1 / gHedef }, { aydinlik: 0 }, 0.06);
  bagil(dus1.iletkenlik / gHedef, Math.exp(-1), 1e-9);

  let dus = { iletkenlik: gHedef, direnc: 1 / gHedef };
  for (let i = 0; i < 6; i++) dus = adim(dus, { aydinlik: 0 }, 1 / 60);
  bagil(dus.iletkenlik, gHedef * Math.exp(-(6 / 60) / ISIK.ldrTauDusme), 1e-9);
});

test('isik: simetrik 30 ms ile küçük titreşim genliği 1 Hz 0,983, 10 Hz 0,469, 100 Hz 0,053', () => {
  bagil(ldrTitresimGenligi(1, 0.03), 0.983);
  bagil(ldrTitresimGenligi(10, 0.03), 0.469);
  bagil(ldrTitresimGenligi(100, 0.03), 0.053);

  // Zaman adımı (adim) ile küçük sinüs titreşimini doğrudan doğrula
  const e0 = 100;
  const eps = 0.01;
  const dgDuragan = (ldrIletkenligi(e0 * (1 + eps)) - ldrIletkenligi(e0 * (1 - eps))) / 2;

  for (const [f, beklenen] of [
    [1, 0.983],
    [10, 0.469],
    [100, 0.053],
  ] as const) {
    const adimPeriyot = 200;
    const dt = 1 / (f * adimPeriyot);
    let d = { iletkenlik: ldrIletkenligi(e0), direnc: ldrDirenci(e0) };
    // Önce kararlı hale gelmesi için birkaç periyot + ≥ 10τ sür
    const isinmaPeriyot = Math.max(5, Math.ceil(0.35 * f));
    for (let k = 0; k < isinmaPeriyot * adimPeriyot; k++) {
      const t = (k + 0.5) * dt;
      d = adim(d, { aydinlik: e0 * (1 + eps * Math.sin(2 * Math.PI * f * t)), tauYukselme: 0.03, tauDusme: 0.03 }, dt);
    }
    let enKucuk = Infinity;
    let enBuyuk = -Infinity;
    for (let k = 0; k < adimPeriyot; k++) {
      const t = (k + 0.5) * dt;
      d = adim(d, { aydinlik: e0 * (1 + eps * Math.sin(2 * Math.PI * f * t)), tauYukselme: 0.03, tauDusme: 0.03 }, dt);
      if (d.iletkenlik < enKucuk) enKucuk = d.iletkenlik;
      if (d.iletkenlik > enBuyuk) enBuyuk = d.iletkenlik;
    }
    const genlik = (enBuyuk - enKucuk) / (2 * dgDuragan);
    bagil(genlik, beklenen, 0.005);
  }
});

test('isik: fotodiyot 650 nm 1 µW akımı 0,367 µA ve 100 kΩ + 10 pF kesim 159 kHz', () => {
  bagil(fotodiyotAkimi(1e-6, 650e-9, 0.7), 0.367e-6);
  bagil(fotodiyotKesim(100e3, 10e-12), 159e3);
});
