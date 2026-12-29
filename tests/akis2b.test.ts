import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  akisAdim,
  akisKur,
  akisSifirla,
  engelKoySdf,
  kuvvetKatsayilari,
  levhaSdf,
  schaferTurekKur,
  silindirSdf,
  strouhalHesapla,
  toplamKutle,
} from '../src/scripts/fizik/akis2b.ts';

describe('Rüzgâr tüneli — D2Q9 TRT Kafes Boltzmann', () => {
  it('duran sıvı durur ve toplam kütle 1e-6 içinde korunur', () => {
    const d = akisKur({ nx: 40, ny: 22, nu: 0.1, uGiris: 0, girisProfil: 'periyodik', ustAltDuvar: true });
    engelKoySdf(d, silindirSdf(20, 11, 4));
    akisSifirla(d, 0);
    const m0 = toplamKutle(d);
    for (let t = 0; t < 300; t++) akisAdim(d);
    const m1 = toplamKutle(d);
    assert.ok(Math.abs(m1 - m0) / m0 < 1e-6, `kütle farkı: ${Math.abs(m1 - m0) / m0}`);
    let maxHiz = 0;
    for (let i = 0; i < d.ux.length; i++) {
      const v = Math.hypot(d.ux[i], d.uy[i]);
      if (v > maxHiz) maxHiz = v;
    }
    assert.ok(maxHiz < 1e-6, `duran sıvıda hız=${maxHiz}`);
  });

  it('iki duvar arası sabit kuvvetli Poiseuille akışı TRT (Λ=3/16) ile 1e-6 içinde parabol', () => {
    const H = 10;
    const ny = H + 2; // y = 0 ve y = ny - 1 duvar; akışkan y = 1..H
    const nu = 0.2;
    const uTepe = 0.05;
    const Fx = (8 * nu * uTepe) / (H * H);
    const d = akisKur({ nx: 6, ny, nu, uGiris: 0, girisProfil: 'periyodik', kuvvetX: Fx, ustAltDuvar: true });
    const m0 = toplamKutle(d);

    for (let t = 0; t < 3000; t++) akisAdim(d);
    const m1 = toplamKutle(d);
    assert.ok(Math.abs(m1 - m0) / m0 < 1e-6, `Poiseuille kütle farkı: ${Math.abs(m1 - m0) / m0}`);

    let maxBagil = 0;
    const xOrta = 3;
    for (let y = 1; y <= H; y++) {
      const yw = y - 0.5;
      const uBek = (Fx / (2 * nu)) * yw * (H - yw);
      const uCik = d.ux[y * d.nx + xOrta];
      const bagil = Math.abs(uCik - uBek) / uTepe;
      if (bagil > maxBagil) maxBagil = bagil;
    }
    assert.ok(maxBagil < 1e-6, `Poiseuille bağıl hata = ${maxBagil}`);
  });

  it('bakışık silindirde Re = 20 iken ortalama kaldırma |Cl| < 0,02', () => {
    const D = 12;
    const ny = Math.round(4 * D) + 2; // y = 1..48, orta y = 24,5 (tam bakışık)
    const nx = Math.round(14 * D);
    const uBar = 0.04;
    const nu = (uBar * D) / 20;
    const d = akisKur({ nx, ny, nu, uGiris: uBar, girisProfil: 'parabol', ustAltDuvar: true });
    engelKoySdf(d, silindirSdf(2.5 * D, (ny - 1) * 0.5, 0.5 * D));
    akisSifirla(d, 0);

    let clTop = 0;
    let say = 0;
    for (let t = 0; t < 2500; t++) {
      akisAdim(d);
      if (t >= 2000) {
        clTop += kuvvetKatsayilari(d, D, uBar).cl;
        say++;
      }
    }
    const clOrt = Math.abs(clTop / say);
    assert.ok(clOrt < 0.02, `bakışık |Cl| = ${clOrt}`);
  });

  it('Schäfer–Turek Re = 20: D = 10 → 20 yakınsaması ve Cd ∈ 5,58 ± %5', () => {
    const kos = (D: number, adimSay: number) => {
      const uBar = 0.03;
      const d = schaferTurekKur(D, 20, uBar);
      let cdTop = 0;
      let say = 0;
      for (let t = 0; t < adimSay; t++) {
        akisAdim(d);
        if (t >= adimSay - 300) {
          cdTop += kuvvetKatsayilari(d, D, uBar).cd;
          say++;
        }
      }
      return cdTop / say;
    };

    const cd10 = kos(10, 3800);
    const cd20 = kos(20, 7500);
    const hedef = 5.58;
    const hata10 = Math.abs(cd10 - hedef) / hedef;
    const hata20 = Math.abs(cd20 - hedef) / hedef;
    assert.ok(hata20 < 0.05, `D=20 Cd=${cd20}, hedef 5,57-5,59 ±%5`);
    assert.ok(hata20 <= hata10 + 0.005, `D=20 (hata ${hata20}) D=10'dan (${hata10}) uzaklaşmamalı`);
  });

  it('Schäfer–Turek Re = 100 (süre sınırlı kopya, D = 14): girdap kopması ve St ≈ 0,30', () => {
    const D = 14;
    const uBar = 0.05;
    const d = schaferTurekKur(D, 100, uBar);
    const clSeri: number[] = [];
    let cdMaks = 0;
    let clMaks = 0;
    const toplamAdim = 18000;
    const olcBasla = 14000; // başlangıç geçişi yaklaşık 13 000 adımda sönüyor

    for (let t = 0; t < toplamAdim; t++) {
      akisAdim(d);
      if (t >= olcBasla && t % 2 === 0) {
        const { cd, cl } = kuvvetKatsayilari(d, D, uBar);
        if (cd > cdMaks) cdMaks = cd;
        if (Math.abs(cl) > clMaks) clMaks = Math.abs(cl);
        clSeri.push(cl);
      }
    }

    const st = strouhalHesapla(clSeri, 2, D, uBar);
    assert.ok(Math.abs(cdMaks - 3.23) / 3.23 < 0.05, `Cd,max=${cdMaks}`);
    assert.ok(Math.abs(clMaks - 1.0) / 1.0 < 0.08, `Cl,max=${clMaks}`);
    assert.ok(Math.abs(st - 0.3) / 0.3 < 0.05, `St=${st}`);
  });

  it('girdaplar çıkışa varınca alan patlamaz ve yoğunluk 1 çevresinde kalır (sahnenin ızgarası, dik levha)', () => {
    const boy = 38;
    const U = 0.065;
    const d = akisKur({ nx: 240, ny: 104, nu: (U * boy) / 120, uGiris: U, girisProfil: 'duz', ustAltDuvar: true });
    engelKoySdf(d, levhaSdf(66, 52, boy, boy * 0.14, Math.PI / 2));
    akisSifirla(d);
    for (let t = 0; t < 6000; t++) akisAdim(d);
    let maks = 0;
    let rho = 0;
    let n = 0;
    for (let i = 0; i < d.ux.length; i++) {
      if (d.tip[i] !== 0) continue;
      const v = Math.hypot(d.ux[i], d.uy[i]);
      assert.ok(Number.isFinite(v), 'hız geçersiz sayı');
      if (v > maks) maks = v;
      rho += d.rho[i];
      n++;
    }
    assert.ok(maks < 5 * U, `en büyük hız = ${maks}`);
    assert.ok(Math.abs(rho / n - 1) < 0.03, `ortalama yoğunluk = ${rho / n}`);
  });
});
