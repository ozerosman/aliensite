import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  adim,
  enerji,
  kumAdim,
  levhaKur,
  ozFrekans,
  ozSekilBaslat,
  profilKur,
  yukseklikOku,
} from '../src/scripts/fizik/levha.ts';

/** Bir zaman serisinin sıfır geçişlerinden ortalama salınım frekansını (Hz) ölçer. */
function frekansOlc(d: ReturnType<typeof levhaKur>, x: number, y: number, sure: number): number {
  const adimSay = Math.round(sure / d.dt);
  let onceki = yukseklikOku(d, x, y);
  let ilkGecis = -1;
  let sonGecis = -1;
  let gecisSay = 0;

  for (let s = 0; s < adimSay; s++) {
    adim(d, null);
    const simdi = yukseklikOku(d, x, y);
    if (onceki <= 0 && simdi > 0) {
      // Doğrusal ara değerleme ile tam sıfır geçiş anı
      const kesir = -onceki / (simdi - onceki);
      const tGecis = d.t - d.dt + kesir * d.dt;
      if (ilkGecis < 0) ilkGecis = tGecis;
      sonGecis = tGecis;
      gecisSay++;
    }
    onceki = simdi;
  }
  assert.ok(gecisSay >= 4, `yeterli sıfır geçişi bulunamadı: ${gecisSay}`);
  return (gecisSay - 1) / (sonGecis - ilkGecis);
}

describe('titreşen levha ve Chladni kumu (21)', () => {
  it('kare zar öz frekansları f11, f12, f22, f13, f23 formül ve simülasyonla ±%0,2 uyuşur', () => {
    const modlar: Array<[number, number, number, number, number]> = [
      [1, 1, 0.707107, 0.5, 0.5],
      [1, 2, 1.118034, 0.5, 0.25],
      [2, 2, 1.414214, 0.25, 0.25],
      [1, 3, 1.581139, 0.5, 1 / 6],
      [2, 3, 1.802776, 0.25, 1 / 6],
    ];

    for (const [m, nMod, beklenen, px, py] of modlar) {
      const fForm = ozFrekans(m, nMod);
      assert.ok(
        Math.abs(fForm - beklenen) < 1e-6,
        `f_${m}${nMod} formül=${fForm}, beklenen=${beklenen}`,
      );

      const d = levhaKur({ n: 129, sonum: 0, sekil: 'kare', kumSayisi: 0 });
      ozSekilBaslat(d, m, nMod, 1);
      const olculen = frekansOlc(d, px, py, 8);
      const bagil = Math.abs(olculen - beklenen) / beklenen;
      assert.ok(
        bagil < 0.002,
        `f_${m}${nMod}: ölçülen=${olculen.toFixed(6)}, beklenen=${beklenen}, fark=${(bagil * 100).toFixed(4)}%`,
      );
    }
  });

  it('sönümsüz ve itmesiz yarım adımlı enerji 5000 adımda %0,1 den az sapar', () => {
    const d = levhaKur({ n: 129, sonum: 0, sekil: 'kare', kumSayisi: 0 });
    profilKur(
      d,
      (x, y) =>
        Math.sin(Math.PI * x) * Math.sin(2 * Math.PI * y) +
        0.4 * Math.sin(3 * Math.PI * x) * Math.sin(Math.PI * y),
    );
    const e0 = enerji(d);
    assert.ok(e0 > 0);

    let maxSapma = 0;
    for (let s = 0; s < 5000; s++) {
      adim(d, null);
      if (s % 250 === 0 || s === 4999) {
        const sapma = Math.abs(enerji(d) - e0) / e0;
        if (sapma > maxSapma) maxSapma = sapma;
      }
    }
    assert.ok(maxSapma < 0.001, `5000 adımda enerji sapması=${(maxSapma * 100).toFixed(6)}%`);
  });

  it('f22 ile ortadan kaymış sürmede kumun ≥ %60 ı iki orta çizginin 0,06 yakınına toplanır; tam ortadan (2,2) uyanmaz', () => {
    // 1) Ortadan kaymış sürme (0,25; 0,25): (2,2) modu uyanır, düğümler x=0,5 ve y=0,5
    const d = levhaKur({ n: 129, sonum: 0.12, sekil: 'kare', kumSayisi: 6000, tohum: 77 });
    const itme = { x: 0.25, y: 0.25, frekans: ozFrekans(2, 2), guc: 30 };

    // Önce kararlı duran dalga otursun
    const isinma = Math.round(14 / d.dt);
    for (let s = 0; s < isinma; s++) adim(d, itme);

    // Sonra titreşim sürerken kum taneleri düğüm çizgilerine toplansın
    const kumSure = Math.round(6 / d.dt);
    for (let s = 0; s < kumSure; s++) {
      adim(d, itme);
      kumAdim(d, 0.024);
    }

    let cizgide = 0;
    for (let k = 0; k < d.kumSayisi; k++) {
      if (Math.abs(d.kumX[k] - 0.5) <= 0.06 || Math.abs(d.kumY[k] - 0.5) <= 0.06) {
        cizgide++;
      }
    }
    const oran = cizgide / d.kumSayisi;
    assert.ok(oran >= 0.6, `f22 orta çizgilere toplanan kum=${(oran * 100).toFixed(1)}% (< %60)`);

    // 2) Tam ortadan (0,5; 0,5) sürme: (2,2) modunun ortası düğümdür → (2,2) izdüşümü sıfır kalır
    const dOrta = levhaKur({ n: 129, sonum: 0.12, sekil: 'kare', kumSayisi: 0 });
    const itmeOrta = { x: 0.5, y: 0.5, frekans: ozFrekans(2, 2), guc: 30 };
    for (let s = 0; s < isinma; s++) adim(dOrta, itmeOrta);

    let bilesen22 = 0;
    const { n, dx, u } = dOrta;
    for (let j = 1; j < n - 1; j++) {
      const sy = Math.sin(2 * Math.PI * j * dx);
      const satir = j * n;
      for (let i = 1; i < n - 1; i++) {
        bilesen22 += u[satir + i] * Math.sin(2 * Math.PI * i * dx) * sy;
      }
    }
    bilesen22 *= 4 * dx * dx;
    assert.ok(
      Math.abs(bilesen22) < 1e-10,
      `tam ortadan sürülünce (2,2) uyanmamalı: bilesen22=${bilesen22}`,
    );
  });

  it('f12 = f21 köşegenden sürülünce düğüm çizgisi öbür köşegen olur', () => {
    const d = levhaKur({ n: 129, sonum: 0.1, sekil: 'kare', kumSayisi: 6000, tohum: 99 });
    // Ana köşegen x = y üzerinde (0,25; 0,25) noktasından sürme → düğüm çizgisi x + y = 1 köşegeni
    const itme = { x: 0.25, y: 0.25, frekans: ozFrekans(1, 2), guc: 25 };

    const isinma = Math.round(16 / d.dt);
    for (let s = 0; s < isinma; s++) adim(d, itme);
    const kumSure = Math.round(6 / d.dt);
    for (let s = 0; s < kumSure; s++) {
      adim(d, itme);
      kumAdim(d, 0.024);
    }

    // Düğüm köşegeni x + y = 1 boyunca genlik, karın köşegeni x = y genliğinin çok altında olmalı
    let dugumGenlik = 0;
    let karinGenlik = 0;
    let adet = 0;
    for (let s = 0.2; s <= 0.8; s += 0.05) {
      const ix1 = Math.round(s / d.dx);
      const iy1 = Math.round((1 - s) / d.dx);
      const iy2 = Math.round(s / d.dx);
      dugumGenlik += d.genlik[iy1 * d.n + ix1];
      karinGenlik += d.genlik[iy2 * d.n + ix1];
      adet++;
    }
    assert.ok(
      dugumGenlik / Math.max(1e-9, karinGenlik) < 0.1,
      `köşegen düğüm oranı yüksek: dugum=${dugumGenlik / adet}, karin=${karinGenlik / adet}`,
    );

    // Kum taneleri x + y = 1 düğüm köşegenine, x = y karın köşegeninden (kesişim dışı) kat kat fazla toplanmalı
    let dugumKosegen = 0;
    let karinKosegen = 0;
    for (let k = 0; k < d.kumSayisi; k++) {
      const dDugum = Math.abs(d.kumX[k] + d.kumY[k] - 1) * Math.SQRT1_2;
      const dKarin = Math.abs(d.kumX[k] - d.kumY[k]) * Math.SQRT1_2;
      if (dDugum <= 0.06) dugumKosegen++;
      else if (dKarin <= 0.06) karinKosegen++;
    }
    const oran = dugumKosegen / d.kumSayisi;
    assert.ok(oran >= 0.35, `köşegen düğüm çizgisinde kum=${(oran * 100).toFixed(1)}% (tekdüze ≈ %16)`);
    assert.ok(
      dugumKosegen > karinKosegen * 3,
      `düğüm köşegeni (${dugumKosegen}) karın köşegeninden (${karinKosegen}) en az 3 kat fazla olmalı`,
    );

    // Öbür köşegenden (0,25; 0,75) sürülünce düğüm çizgisi x = y köşegenine döner
    const dTers = levhaKur({ n: 129, sonum: 0.1, sekil: 'kare', kumSayisi: 1, tohum: 99 });
    const itmeTers = { x: 0.25, y: 0.75, frekans: ozFrekans(1, 2), guc: 25 };
    for (let s = 0; s < isinma; s++) adim(dTers, itmeTers);
    let anaGenlik = 0;
    let tersGenlik = 0;
    for (let s = 0.2; s <= 0.8; s += 0.05) {
      const ix1 = Math.round(s / dTers.dx);
      const iyAna = Math.round(s / dTers.dx);
      const iyTers = Math.round((1 - s) / dTers.dx);
      anaGenlik += dTers.genlik[iyAna * dTers.n + ix1];
      tersGenlik += dTers.genlik[iyTers * dTers.n + ix1];
    }
    assert.ok(
      anaGenlik / Math.max(1e-9, tersGenlik) < 0.1,
      `ters köşegenden sürmede x=y düğüm olmalı: ana=${anaGenlik}, ters=${tersGenlik}`,
    );
  });

  it('daire zar: ikinci ile birinci öz frekansın oranı 1,593 (±%2)', () => {
    // 1. mod (0,1): eksenel simetrik başlangıç
    const d1 = levhaKur({ n: 129, sonum: 0, sekil: 'daire', kumSayisi: 0 });
    profilKur(d1, (x, y) => {
      const r = Math.hypot(x - 0.5, y - 0.5) / 0.5;
      return r < 1 ? Math.cos(0.5 * Math.PI * r) : 0;
    });
    const f1 = frekansOlc(d1, 0.5, 0.5, 10);

    // 2. mod (1,1): dipol simetrik başlangıç (x − 0,5) · f(r)
    const d2 = levhaKur({ n: 129, sonum: 0, sekil: 'daire', kumSayisi: 0 });
    profilKur(d2, (x, y) => {
      const dx0 = x - 0.5;
      const r = Math.hypot(dx0, y - 0.5) / 0.5;
      return r < 1 ? (dx0 / 0.5) * Math.sin(Math.PI * r) : 0;
    });
    const f2 = frekansOlc(d2, 0.72, 0.5, 10);

    const oran = f2 / f1;
    const bagil = Math.abs(oran - 1.593) / 1.593;
    assert.ok(
      bagil <= 0.02,
      `daire f2/f1 = ${oran.toFixed(4)} (f1=${f1.toFixed(4)}, f2=${f2.toFixed(4)}), beklenen 1,593 ±%2`,
    );
  });
});
