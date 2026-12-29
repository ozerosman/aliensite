import test from 'node:test';
import assert from 'node:assert/strict';
import {
  JIROSKOP,
  adim,
  coriolisIvmesi,
  suzgecKaliciHata,
  tepeHizi,
  yuruyusSapmasi,
} from '../src/scripts/elektronik/sensor/jiroskop.ts';

const RAD = Math.PI / 180;
const DER = 180 / Math.PI;
const bagil = (gercek: number, beklenen: number, tol = 0.005) =>
  assert.ok(Math.abs(gercek - beklenen) <= Math.abs(beklenen) * tol, `${gercek} ≠ ${beklenen} (tol ${tol})`);

function ureticim(tohum: number): () => number {
  let s = tohum >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return (s + 0.5) / 4294967296;
  };
}

test('jiroskop: tepe hızı 1,257 m/s ve 100°/s\'de Coriolis ivmesi 4,39 m/s²', () => {
  const v = tepeHizi();
  bagil(v, 1.257);
  const ac = coriolisIvmesi(100 * RAD, v);
  bagil(ac, 4.39);
});

test('jiroskop: 0,5°/s sıfır kayması ile 60 s sonunda hata 30°', () => {
  let d = { aci: 0, suzulmusAci: 0 };
  const dt = 1 / 60;
  for (let i = 0; i < 60 * 60; i++) {
    d = adim(d, { omega: 0, kayma: JIROSKOP.sifirKaymasi }, dt);
  }
  bagil(d.aci * DER, 30);
});

test('jiroskop: 0,01 °/√s rastgele yürüyüş ile 60 s sonunda standart sapma 0,0775° (400 deneme, %10 içinde)', () => {
  bagil(yuruyusSapmasi(60) * DER, 0.0775);

  const rng = ureticim(12345);
  const denemeSayisi = 400;
  const dt = 1 / 60;
  const adimSayisi = 60 * 60;
  const sonuclar = new Float64Array(denemeSayisi);
  let toplam = 0;

  for (let k = 0; k < denemeSayisi; k++) {
    let d = { aci: 0, suzulmusAci: 0 };
    for (let i = 0; i < adimSayisi; i++) {
      d = adim(d, { omega: 0, arw: JIROSKOP.rastgeleYuruyus, rng }, dt);
    }
    const der = d.aci * DER;
    sonuclar[k] = der;
    toplam += der;
  }

  const ort = toplam / denemeSayisi;
  let varyans = 0;
  for (let k = 0; k < denemeSayisi; k++) {
    const f = sonuclar[k] - ort;
    varyans += f * f;
  }
  const sapma = Math.sqrt(varyans / (denemeSayisi - 1));
  bagil(sapma, 0.0775, 0.1);
});

test('jiroskop: tümleyici süzgeç 0,5°/s kayma ve τ = 1 s ile dururken kalıcı hata 0,5°', () => {
  bagil(suzgecKaliciHata() * DER, 0.5);

  let d = { aci: 0, suzulmusAci: 0 };
  const dt = 1 / 60;
  // 20 s (20τ) sonra kalıcı değere tam oturur
  for (let i = 0; i < 20 * 60; i++) {
    d = adim(d, { omega: 0, ivmeAcisi: 0, kayma: JIROSKOP.sifirKaymasi, tau: 1 }, dt);
  }
  bagil(d.suzulmusAci * DER, 0.5);
});
