import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  LAGRANGE_CIFTLERI,
  jacobiC,
  lagrangeNoktalari,
  tasIlerlet,
  type TasDurum,
} from '../src/scripts/astronomi/lagrange.ts';

describe('Lagrange noktaları (CR3BP)', () => {
  it('Dünya–Ay, Güneş–Dünya ve Güneş–Jüpiter için L1, L2, L3 (±1e-5)', () => {
    const beklenen: readonly [string, number, number, number, number][] = [
      ['Dünya–Ay', 0.0121505856, 0.836915, 1.155682, -1.005063],
      ['Güneş–Dünya', 3.0035e-6, 0.990027, 1.010034, -1.000001],
      ['Güneş–Jüpiter', 9.537e-4, 0.93237, 1.068826, -1.000397],
    ];
    for (const [ad, mu, bL1, bL2, bL3] of beklenen) {
      const n = lagrangeNoktalari(mu);
      assert.ok(Math.abs(n.L1.x - bL1) < 1e-5, `${ad} L1=${n.L1.x}`);
      assert.ok(Math.abs(n.L2.x - bL2) < 1e-5, `${ad} L2=${n.L2.x}`);
      assert.ok(Math.abs(n.L3.x - bL3) < 1e-5, `${ad} L3=${n.L3.x}`);
    }
  });

  it('Dünya–Ay için durgun Jacobi sabiti C: L1, L2, L3, L4 (±1e-5)', () => {
    const mu = 0.0121505856;
    const n = lagrangeNoktalari(mu);
    assert.ok(Math.abs(jacobiC(n.L1.x, n.L1.y, 0, 0, mu) - 3.188341) < 1e-5);
    assert.ok(Math.abs(jacobiC(n.L2.x, n.L2.y, 0, 0, mu) - 3.17216) < 1e-5);
    assert.ok(Math.abs(jacobiC(n.L3.x, n.L3.y, 0, 0, mu) - 3.012147) < 1e-5);
    assert.ok(Math.abs(jacobiC(n.L4.x, n.L4.y, 0, 0, mu) - 2.987997) < 1e-5);
  });

  it('Dünya–Ay: 0,001 sağa bırakılan taş L4’te kalır (<=0,016 ±0,002), L1’de kaçar ve C 1e-8 korunur', () => {
    const cift = LAGRANGE_CIFTLERI[0];
    const mu = cift.mu;
    const n = lagrangeNoktalari(mu);

    // L4 testi: 50 birim zaman
    let tasL4: TasDurum = { x: n.L4.x + 0.001, y: n.L4.y, vx: 0, vy: 0, t: 0, carpti: false };
    const c0L4 = jacobiC(tasL4.x, tasL4.y, 0, 0, mu);
    let enUzakL4 = 0;
    let enBuyukCSapma = 0;
    for (let i = 0; i < 500; i++) {
      tasL4 = tasIlerlet(tasL4, 0.1, mu, cift.r1, cift.r2);
      const u = Math.hypot(tasL4.x - n.L4.x, tasL4.y - n.L4.y);
      if (u > enUzakL4) enUzakL4 = u;
      const cs = Math.abs(jacobiC(tasL4.x, tasL4.y, tasL4.vx, tasL4.vy, mu) - c0L4);
      if (cs > enBuyukCSapma) enBuyukCSapma = cs;
    }
    assert.ok(Math.abs(enUzakL4 - 0.016) <= 0.002, `L4 en uzak=${enUzakL4}`);
    assert.ok(enBuyukCSapma < 1e-8, `50 birimde C sapması=${enBuyukCSapma}`);

    // L1 testi: 1 birimde 0,0126, 2 birimde 0,114 (±%3)
    let tasL1: TasDurum = { x: n.L1.x + 0.001, y: n.L1.y, vx: 0, vy: 0, t: 0, carpti: false };
    tasL1 = tasIlerlet(tasL1, 1, mu, cift.r1, cift.r2);
    const u1 = Math.hypot(tasL1.x - n.L1.x, tasL1.y - n.L1.y);
    tasL1 = tasIlerlet(tasL1, 1, mu, cift.r1, cift.r2);
    const u2 = Math.hypot(tasL1.x - n.L1.x, tasL1.y - n.L1.y);
    assert.ok(Math.abs(u1 - 0.0126) / 0.0126 < 0.03, `L1 t=1 uzaklık=${u1}`);
    assert.ok(Math.abs(u2 - 0.114) / 0.114 < 0.03, `L1 t=2 uzaklık=${u2}`);
  });

  it('L4 yalnız mu < 0,03852 iken kararlıdır: 0,03’te kalır, 0,05’te kaçar', () => {
    const dene = (mu: number) => {
      const n = lagrangeNoktalari(mu);
      let tas: TasDurum = { x: n.L4.x + 0.001, y: n.L4.y, vx: 0, vy: 0, t: 0, carpti: false };
      let maks = 0;
      for (let i = 0; i < 600; i++) {
        tas = tasIlerlet(tas, 0.1, mu, 0.005, 0.002);
        const u = Math.hypot(tas.x - n.L4.x, tas.y - n.L4.y);
        if (u > maks) maks = u;
        if (tas.carpti || maks > 0.5) break;
      }
      return maks;
    };

    const maksKararli = dene(0.03);
    const maksKararsiz = dene(0.05);
    assert.ok(maksKararli < 0.05, `mu=0,03 maks=${maksKararli}`);
    assert.ok(maksKararsiz > 0.3, `mu=0,05 maks=${maksKararsiz}`);
  });
});
