import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  KRITIK_B,
  diskFrekansKaymasi,
  duranGolgeYariAcisi,
  dususOzSuresi,
  dususUzakSure,
  dususYaricap,
  isinIzle,
  sapmaAcisi,
  shaderIsinIzle,
  type Gozlemci,
  type Vek3,
} from '../src/scripts/gorelilik/inis.ts';

const D = Math.PI / 180;

describe('Kara deliğe iniş — Schwarzschild hesabı', () => {
  it('kritik çarpışma parametresi b_c = 3√3 = 5,196152', () => {
    assert.ok(Math.abs(KRITIK_B - 5.1961524227) < 1e-9);
    assert.equal(sapmaAcisi(5.19), Infinity);
  });

  it('sapma açısı b = 6, 10, 20, 100 için ±1e-5 içinde', () => {
    const beklenen: [number, number][] = [
      [6, 1.719388],
      [10, 0.590396],
      [20, 0.236136],
      [100, 0.041223],
    ];
    for (const [b, hedef] of beklenen) {
      const cikan = sapmaAcisi(b);
      assert.ok(Math.abs(cikan - hedef) < 1e-5, `b=${b}: beklenen ${hedef}, çıkan ${cikan}`);
    }
  });

  it('duran gözün gördüğü gölge yarı açısı r = 6, 10, 30 için ±1e-3° içinde', () => {
    const beklenen: [number, number][] = [
      [6, 45.0],
      [10, 27.6946],
      [30, 9.6327],
    ];
    for (const [r, hedef] of beklenen) {
      const cikan = duranGolgeYariAcisi(r) / D;
      assert.ok(Math.abs(cikan - hedef) < 1e-3, `r=${r}: beklenen ${hedef}°, çıkan ${cikan}°`);
      // Sayısal ışın izleyici de gölge kenarıyla örtüşmeli
      const goz: Gozlemci = { kip: 'dur', r, teta: Math.PI / 2, phi: 0 };
      const ic = duranGolgeYariAcisi(r) - 0.002;
      const dis = duranGolgeYariAcisi(r) + 0.002;
      assert.equal(isinIzle(goz, [-Math.cos(ic), Math.sin(ic), 0], { diskAcik: false }).son, 'ufuk');
      assert.equal(isinIzle(goz, [-Math.cos(dis), Math.sin(dis), 0], { diskAcik: false }).son, 'gok');
    }
  });

  it('kenardan bakışta teğet ışınlar ve tam üstten frekans kayması g', () => {
    const bTeget = (r: number) => r / Math.sqrt(1 - 2 / r);
    const g6Yakin = diskFrekansKaymasi(6, bTeget(6), 1);
    const g6Uzak = diskFrekansKaymasi(6, -bTeget(6), 1);
    const g10Yakin = diskFrekansKaymasi(10, bTeget(10), 1);
    const g10Uzak = diskFrekansKaymasi(10, -bTeget(10), 1);
    const g6Ust = diskFrekansKaymasi(6, 0, 1);

    assert.ok(Math.abs(g6Yakin - 1.41421) < 1e-5, `r=6 yaklaşan: ${g6Yakin}`);
    assert.ok(Math.abs(g6Uzak - 0.47140) < 1e-5, `r=6 uzaklaşan: ${g6Uzak}`);
    assert.ok(Math.abs(g10Yakin - 1.29424) < 1e-5, `r=10 yaklaşan: ${g10Yakin}`);
    assert.ok(Math.abs(g10Uzak - 0.61812) < 1e-5, `r=10 uzaklaşan: ${g10Uzak}`);
    assert.ok(Math.abs(g6Ust - 0.70711) < 1e-5, `r=6 üstten: ${g6Ust}`);

    // Tam üstten gerçek ışın izleyici ile kontrol (uzak duran göz r=1e4)
    const ustGoz: Gozlemci = { kip: 'dur', r: 1e4, teta: 0.0001, phi: 0 };
    const sinA = 8.0 / 1e4;
    const isin = isinIzle(ustGoz, [-Math.sqrt(1 - sinA * sinA), sinA, 0]);
    assert.equal(isin.son, 'disk');
    assert.ok(Math.abs(isin.g - Math.sqrt(1 - 3 / isin.diskR) / Math.sqrt(1 - 2 / 1e4)) < 1e-4);
  });

  it('düşen göz: öz süre r = 6 → 2 ve 6 → 0, uzak saat ufukta sonsuz', () => {
    const tUfuk = dususOzSuresi(6, 2);
    const tMerkez = dususOzSuresi(6, 0);
    assert.ok(Math.abs(tUfuk - 5.594870) < 1e-5, `ufka öz süre: ${tUfuk}`);
    assert.ok(Math.abs(tMerkez - 6.928203) < 1e-5, `merkeze öz süre: ${tMerkez}`);
    assert.ok(Math.abs(dususYaricap(6, tUfuk) - 2) < 1e-9);
    assert.equal(dususUzakSure(6, 2), Infinity);
    assert.ok(Number.isFinite(dususUzakSure(6, 2.01)) && dususUzakSure(6, 2.01) > tUfuk);
  });

  it('ufku geçerken görüntüde sıçrama yok (r = 2,005 ile 1,995 arası sürekli)', () => {
    const disGoz: Gozlemci = { kip: 'dus', r: 2.005, teta: 1.3, phi: 0.2 };
    const icGoz: Gozlemci = { kip: 'dus', r: 1.995, teta: 1.3, phi: 0.2 };
    const yonler: Vek3[] = [
      [1, 0, 0],
      [0.6, 0.8, 0],
      [0.2, 0.7, 0.68],
      [0, 1, 0],
      [-0.3, 0.6, 0.74],
      [-0.5, 0.5, 0.707],
      [-0.95, 0.31, 0],
    ];
    for (const d of yonler) {
      const a = isinIzle(disGoz, d);
      const b = isinIzle(icGoz, d);
      assert.equal(a.son, b.son, `yön ${d}: dış=${a.son}, iç=${b.son}`);
      assert.ok(Math.abs(a.phi - b.phi) < 0.03, `yön ${d}: Δφ=${Math.abs(a.phi - b.phi)}`);
      assert.ok(Math.abs(a.g - b.g) < 0.02, `yön ${d}: Δg=${Math.abs(a.g - b.g)}`);
      if (a.son === 'disk') {
        assert.ok(Math.abs(a.diskR - b.diskR) < 0.15, `disk Δr=${Math.abs(a.diskR - b.diskR)}`);
      }
    }
  });

  it('shader integrali ile TS integrali 30 ışında 1e-3 içinde uyuşur', () => {
    const durumlar: Gozlemci[] = [
      { kip: 'dur', r: 15, teta: 1.35, phi: 0 },
      { kip: 'yorunge', r: 8, teta: 1.42, phi: 0.3 },
      { kip: 'dus', r: 1.6, teta: 1.25, phi: 0.1 },
    ];
    const yonler: Vek3[] = [
      [-0.92, 0.39, 0],
      [-0.85, 0.52, 0.08],
      [-0.78, 0.55, -0.3],
      [-0.65, 0.6, 0.46],
      [-0.4, 0.7, -0.59],
      [-0.1, 0.8, 0.59],
      [0.2, 0.85, -0.49],
      [0.5, 0.6, 0.62],
      [0.8, -0.4, 0.45],
      [0.95, 0.2, -0.24],
    ];
    let say = 0;
    for (const goz of durumlar) {
      for (const d of yonler) {
        const ref = isinIzle(goz, d);
        const sh = shaderIsinIzle(goz, d);
        assert.equal(sh.son, ref.son, `${goz.kip} r=${goz.r} d=${d}: ref=${ref.son} sh=${sh.son}`);
        assert.ok(
          Math.abs(sh.phi - ref.phi) < 1e-3,
          `${goz.kip} r=${goz.r} d=${d}: |Δφ| = ${Math.abs(sh.phi - ref.phi)}`,
        );
        if (ref.son === 'disk') {
          assert.ok(Math.abs(sh.diskR - ref.diskR) < 1e-2, `disk Δr=${Math.abs(sh.diskR - ref.diskR)}`);
        }
        say++;
      }
    }
    assert.equal(say, 30);
  });
});
