import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  adim,
  bolgeOlasilik,
  durumKur,
  gecme,
  hazirPotansiyel,
  konumIstatistik,
  paketBaslat,
  paketGecme,
  potansiyelKur,
  toplamOlasilik,
} from '../src/scripts/kuantum/dalga-paketi.ts';

describe('dalga paketi ve tünel (17)', () => {
  it('düzlem dalga geçme olasılığı beklenen değerler (±1e-6) ve E = V0 sınırı', () => {
    const durumlar: Array<[number, number, number, number]> = [
      [0.5, 1, 1, 0.419974],
      [0.5, 1, 2, 0.070651],
      [2, 1, 1, 0.891297],
      [1.125, 2, 1, 0.244528],
    ];
    for (const [E, V0, a, beklenen] of durumlar) {
      const cikan = gecme(E, V0, a);
      assert.ok(
        Math.abs(cikan - beklenen) < 1e-6,
        `gecme(${E}, ${V0}, ${a}) = ${cikan}, beklenen ${beklenen}`,
      );
    }

    // E = V0 sınırı: 1 / (1 + V0 a² / 2) ve iki yandan süreklilik
    const sinir = gecme(1.5, 1.5, 1.2);
    const tam = 1 / (1 + 0.5 * 1.5 * 1.2 * 1.2);
    assert.ok(Math.abs(sinir - tam) < 1e-12);
    assert.ok(Math.abs(gecme(1.5 - 1e-7, 1.5, 1.2) - tam) < 1e-6);
    assert.ok(Math.abs(gecme(1.5 + 1e-7, 1.5, 1.2) - tam) < 1e-6);
  });

  it('paketGecme momentum ortalaması beklenen değerler (±1e-4)', () => {
    const durumlar: Array<[number, number, number, number, number]> = [
      [1, 10, 1, 1, 0.41992],
      [1.5, 5, 2, 1, 0.24673],
      [2, 5, 1, 1, 0.88923],
    ];
    for (const [k0, sigma, V0, a, beklenen] of durumlar) {
      const cikan = paketGecme(k0, sigma, V0, a);
      assert.ok(
        Math.abs(cikan - beklenen) < 1e-4,
        `paketGecme(${k0}, ${sigma}, ${V0}, ${a}) = ${cikan}, beklenen ${beklenen}`,
      );
    }
  });

  it('zaman simülasyonundan geçen kısım paketGecme ile %2 içinde tutar', () => {
    const durumlar: Array<{
      k0: number;
      sigma: number;
      V0: number;
      a: number;
      x0: number;
      L: number;
      sure: number;
    }> = [
      { k0: 1, sigma: 10, V0: 1, a: 1, x0: -48, L: 130, sure: 110 },
      { k0: 1.5, sigma: 5, V0: 2, a: 1, x0: -26, L: 85, sure: 44 },
      { k0: 2, sigma: 5, V0: 1, a: 1, x0: -26, L: 85, sure: 34 },
    ];

    for (const c of durumlar) {
      const dx = 0.1;
      const n = Math.round((2 * c.L) / dx) + 1;
      const dt = 0.05;
      const d = durumKur({
        n,
        xMin: -c.L,
        xMax: c.L,
        dt,
        sogurucu: true,
        tampon: 22,
        sogurucuGuc: 3,
      });
      hazirPotansiyel(d, 'tek', c.V0, c.a);
      paketBaslat(d, c.x0, c.k0, c.sigma);

      const adimSayisi = Math.round(c.sure / dt);
      for (let i = 0; i < adimSayisi; i++) adim(d);

      const { sol, sag } = bolgeOlasilik(d, c.a * 0.5, true);
      const beklenen = paketGecme(c.k0, c.sigma, c.V0, c.a);
      const bagilFark = Math.abs(sag - beklenen) / beklenen;
      assert.ok(
        Math.abs(sol + sag - 1) < 1e-6,
        `sol+sag=${sol + sag} 1 olmalı (emilen dahil)`,
      );
      assert.ok(
        bagilFark < 0.02,
        `k0=${c.k0} sigma=${c.sigma} V0=${c.V0}: sim=${sag.toFixed(5)}, paketGecme=${beklenen.toFixed(5)}, fark=${(bagilFark * 100).toFixed(3)}%`,
      );
    }
  });

  it('serbest paket genişliği t = 1, 2, 5 (±%0,5) ve soğurucusuz 5000 adımda norm 1e-9 içinde 1', () => {
    const dt = 0.01;
    const d = durumKur({
      n: 1001,
      xMin: -30,
      xMax: 30,
      dt,
      sogurucu: false,
    });
    paketBaslat(d, 0, 0, 1);

    const hedefler: Array<[number, number]> = [
      [1, 1.118],
      [2, 1.4142],
      [5, 2.6926],
    ];
    let adimToplam = 0;
    for (const [tHedef, beklenen] of hedefler) {
      const hedefAdim = Math.round(tHedef / dt);
      while (adimToplam < hedefAdim) {
        adim(d);
        adimToplam++;
      }
      const { genislik } = konumIstatistik(d);
      const fark = Math.abs(genislik - beklenen) / beklenen;
      assert.ok(
        fark < 0.005,
        `t=${tHedef}: genislik=${genislik.toFixed(5)}, beklenen=${beklenen}`,
      );
    }

    // Toplam 5000 adıma tamamla ve norm korumasını denetle
    while (adimToplam < 5000) {
      adim(d);
      adimToplam++;
    }
    const norm = toplamOlasilik(d);
    assert.ok(Math.abs(norm - 1) < 1e-9, `5000 adım sonrası norm=${norm}`);
  });

  it('harmonik kuyu V = x²/2: kaydırılmış taban durumu merkezi x0 cos(t) ile döner (±%1)', () => {
    const dt = 0.005;
    const d = durumKur({
      n: 601,
      xMin: -12,
      xMax: 12,
      dt,
      sogurucu: false,
    });
    potansiyelKur(d, (x) => 0.5 * x * x);
    const x0 = 2.0;
    // Taban durumu: ψ ∝ exp(−x²/2) → 4σ² = 2 → σ = 1/√2
    paketBaslat(d, x0, 0, Math.SQRT1_2);

    const tamTur = 2 * Math.PI;
    const kontrolZamanlari = [Math.PI / 2, Math.PI, 1.5 * Math.PI, tamTur];
    let adimSay = 0;
    for (const tz of kontrolZamanlari) {
      const hedef = Math.round(tz / dt);
      while (adimSay < hedef) {
        adim(d);
        adimSay++;
      }
      const { ortalama } = konumIstatistik(d);
      const beklenen = x0 * Math.cos(adimSay * dt);
      assert.ok(
        Math.abs(ortalama - beklenen) < 0.01 * x0,
        `t=${(adimSay * dt).toFixed(3)}: <x>=${ortalama.toFixed(5)}, beklenen=${beklenen.toFixed(5)}`,
      );
    }
  });
});
