import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  MALZEME_CAM,
  MALZEME_METAL,
  dikdortgenKoy,
  maxwellAdim,
  maxwellKur,
  type Kaynak,
} from '../src/scripts/fizik/maxwell2b.ts';

function yakin(actual: number, expected: number, tol: number, ad: string) {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${ad}: beklenen ${expected} ± ${tol}, çıkan ${actual} (fark ${Math.abs(actual - expected)})`,
  );
}

describe('İki boyutlu Maxwell FDTD (23)', () => {
  it('darbe tepe hızı boşlukta 1 ve n = 2 camda 0,5 (±%1)', () => {
    const mid = 90;
    const bos = maxwellKur({ nx: 300, ny: 180, katman: 20 });
    const kBos: Kaynak[] = [{ tur: 'darbe', x: 50, y: mid, y0: 20, y1: 159, dalgaBoyu: 24, faz: 0, genlik: 1, t0: 45, genislik: 8 }];

    let tTepe1 = 0;
    let m1 = 0;
    let tTepe2 = 0;
    let m2 = 0;
    const x1 = 100;
    const x2 = 160;
    for (let s = 0; s < 380; s++) {
      maxwellAdim(bos, kBos);
      const v1 = bos.ez[mid * bos.nx + x1];
      const v2 = bos.ez[mid * bos.nx + x2];
      if (v1 > m1) {
        m1 = v1;
        tTepe1 = bos.zaman;
      }
      if (v2 > m2) {
        m2 = v2;
        tTepe2 = bos.zaman;
      }
    }
    const hizBos = (x2 - x1) / (tTepe2 - tTepe1);
    yakin(hizBos, 1.0, 0.01, 'boşlukta hız');

    const cam = maxwellKur({ nx: 260, ny: 180, katman: 20 });
    dikdortgenKoy(cam, 0, 0, cam.nx, cam.ny, MALZEME_CAM, 2.0);
    const kCam: Kaynak[] = [{ tur: 'darbe', x: 50, y: mid, y0: 20, y1: 159, dalgaBoyu: 24, faz: 0, genlik: 1, t0: 55, genislik: 12 }];

    tTepe1 = 0;
    m1 = 0;
    tTepe2 = 0;
    m2 = 0;
    const cx1 = 90;
    const cx2 = 130;
    for (let s = 0; s < 480; s++) {
      maxwellAdim(cam, kCam);
      const v1 = cam.ez[mid * cam.nx + cx1];
      const v2 = cam.ez[mid * cam.nx + cx2];
      if (v1 > m1) {
        m1 = v1;
        tTepe1 = cam.zaman;
      }
      if (v2 > m2) {
        m2 = v2;
        tTepe2 = cam.zaman;
      }
    }
    const hizCam = (cx2 - cx1) / (tTepe2 - tTepe1);
    yakin(hizCam, 0.5, 0.005, 'n=2 camda hız');
  });

  it('dik gelişte n = 2 yansıması (-1/3, güç 1/9 ±%3), çeyrek dalga kaplama (<0,01) ve metal (-1 ±%2)', () => {
    const nx = 280;
    const ny = 320;
    const mid = ny >> 1;
    const xKaynak = 45;
    const xOlc = 105;
    const xYuzey = 145;
    const kaynak: Kaynak[] = [{ tur: 'darbe', x: xKaynak, y: mid, y0: 20, y1: ny - 21, dalgaBoyu: 40, faz: 0, genlik: 1, t0: 70, genislik: 18 }];

    const ref = maxwellKur({ nx, ny, katman: 20 });
    const cam = maxwellKur({ nx, ny, katman: 20 });
    dikdortgenKoy(cam, xYuzey, 0, nx, ny, MALZEME_CAM, 2.0);
    const metal = maxwellKur({ nx, ny, katman: 20 });
    dikdortgenKoy(metal, xYuzey, 0, xYuzey + 4, ny, MALZEME_METAL);

    let gelenTepe = 0;
    let camYansMin = 0;
    let metalYansMin = 0;
    let gelenEnerji = 0;
    let camYansEnerji = 0;

    for (let s = 0; s < 420; s++) {
      maxwellAdim(ref, kaynak);
      maxwellAdim(cam, kaynak);
      maxwellAdim(metal, kaynak);

      const eRef = ref.ez[mid * nx + xOlc];
      const eCamYans = cam.ez[mid * nx + xOlc] - eRef;
      const eMetYans = metal.ez[mid * nx + xOlc] - eRef;

      if (s >= 110 && s <= 270) {
        if (eRef > gelenTepe) gelenTepe = eRef;
        gelenEnerji += eRef * eRef;
      }
      if (s >= 270) {
        if (eCamYans < camYansMin) camYansMin = eCamYans;
        if (eMetYans < metalYansMin) metalYansMin = eMetYans;
        camYansEnerji += eCamYans * eCamYans;
      }
    }

    const rCam = camYansMin / gelenTepe;
    const RCam = camYansEnerji / gelenEnerji;
    const rMetal = metalYansMin / gelenTepe;

    yakin(rCam, -1 / 3, (1 / 3) * 0.03, 'n=2 yansıyan genlik oranı');
    yakin(RCam, 1 / 9, (1 / 9) * 0.03, 'n=2 yansıyan güç');
    yakin(rMetal, -1.0, 0.02, 'metal yansıma');

    // Çeyrek dalga yansıma önleyici kaplama: λ = 40, n = √2, kalınlık = λ/(4√2) ≈ 7 hücre
    const knx = 280;
    const kny = 180;
    const kMid = kny >> 1;
    const lambda = 40;
    const kalinlik = Math.round(lambda / (4 * Math.SQRT2));
    const kSinus: Kaynak[] = [{ tur: 'duz-dalga', x: 55, y: kMid, y0: 20, y1: kny - 21, dalgaBoyu: lambda, faz: 0, genlik: 1 }];
    const refS = maxwellKur({ nx: knx, ny: kny, katman: 20 });
    const kapli = maxwellKur({ nx: knx, ny: kny, katman: 20 });
    dikdortgenKoy(kapli, 160, 0, 160 + kalinlik, kny, MALZEME_CAM, Math.SQRT2);
    dikdortgenKoy(kapli, 160 + kalinlik, 0, knx, kny, MALZEME_CAM, 2.0);

    for (let s = 0; s < 560; s++) {
      maxwellAdim(refS, kSinus);
      maxwellAdim(kapli, kSinus);
    }
    let eGelen2 = 0;
    let eYans2 = 0;
    const perAdim = Math.round(lambda / refS.dt);
    for (let s = 0; s < perAdim; s++) {
      maxwellAdim(refS, kSinus);
      maxwellAdim(kapli, kSinus);
      const er = refS.ez[kMid * knx + 115];
      const ey = kapli.ez[kMid * knx + 115] - er;
      eGelen2 += er * er;
      eYans2 += ey * ey;
    }
    const RKapli = eYans2 / eGelen2;
    assert.ok(RKapli < 0.01, `kaplamalı yansıyan güç < 0,01 olmalı, çıkan ${RKapli}`);
  });

  it('metal kanalda kesim altı (a = 20, λ = 60) üstel sönüm κ ±%5', () => {
    const nx = 180;
    const ny = 84;
    const a = 20;
    const lambda = 60;
    const yUst = (ny >> 1) - (a >> 1);
    const yAlt = yUst + a;
    const yOrta = yUst + (a >> 1);

    const d = maxwellKur({ nx, ny, katman: 20 });
    dikdortgenKoy(d, 0, 0, nx, yUst + 1, MALZEME_METAL);
    dikdortgenKoy(d, 0, yAlt, nx, ny, MALZEME_METAL);

    const k: Kaynak[] = [{ tur: 'duz-dalga', x: 35, y: yOrta, y0: yUst + 1, y1: yAlt - 1, dalgaBoyu: lambda, faz: 0, genlik: 1 }];
    for (let s = 0; s < 1800; s++) maxwellAdim(d, k);

    // İki sürme periyodu (= 3 kesim periyodu) üzerinde sürme frekansının genliğini ölç
    const x1 = 44;
    const x2 = 56;
    let c1 = 0;
    let s1 = 0;
    let c2 = 0;
    let s2 = 0;
    const olcAdim = Math.round((2 * lambda) / d.dt);
    for (let s = 0; s < olcAdim; s++) {
      maxwellAdim(d, k);
      const faz = (2 * Math.PI * d.zaman) / lambda;
      const cf = Math.cos(faz);
      const sf = Math.sin(faz);
      const v1 = d.ez[yOrta * nx + x1];
      const v2 = d.ez[yOrta * nx + x2];
      c1 += v1 * cf;
      s1 += v1 * sf;
      c2 += v2 * cf;
      s2 += v2 * sf;
    }
    const kappaOlc = Math.log(Math.hypot(c1, s1) / Math.hypot(c2, s2)) / (x2 - x1);
    const kappaBek = Math.sqrt((Math.PI / a) ** 2 - ((2 * Math.PI) / lambda) ** 2);
    yakin(kappaOlc, kappaBek, kappaBek * 0.05, 'kanal sönüm katsayısı κ');
  });

  it('çift yarık (d = 60, λ = 20): ilk aydınlık 19,5° (±1,5°)', () => {
    const nx = 260;
    const ny = 280;
    const midY = ny >> 1;
    const dYarik = 60;
    const lambda = 20;
    const xPerde = 70;
    const y1 = midY - dYarik / 2;
    const y2 = midY + dYarik / 2;

    const d = maxwellKur({ nx, ny, katman: 20, ortAlfa: 0.02 });
    dikdortgenKoy(d, xPerde, 0, xPerde + 3, ny, MALZEME_METAL);
    dikdortgenKoy(d, xPerde, y1 - 2, xPerde + 3, y1 + 2, 0);
    dikdortgenKoy(d, xPerde, y2 - 2, xPerde + 3, y2 + 2, 0);

    const k: Kaynak[] = [{ tur: 'duz-dalga', x: 32, y: midY, y0: 20, y1: ny - 21, dalgaBoyu: lambda, faz: 0, genlik: 1 }];
    for (let s = 0; s < 650; s++) maxwellAdim(d, k);

    const L = 140;
    const xEkran = xPerde + L;
    let enIyiY = midY;
    let enIyiVal = -1;
    for (let y = midY + 25; y <= midY + 85; y++) {
      const val = d.ortEz2[y * nx + xEkran];
      if (val > enIyiVal) {
        enIyiVal = val;
        enIyiY = y;
      }
    }
    const aciDerece = (Math.atan2(enIyiY - midY, L) * 180) / Math.PI;
    const beklenen = (Math.asin(1 / 3) * 180) / Math.PI;
    yakin(aciDerece, beklenen, 1.5, 'çift yarık ilk aydınlık açısı');
  });

  it('kenar soğurucusundan (PML) dönen genlik gelenin %2 sinden az', () => {
    const ny = 160;
    const mid = ny >> 1;
    const k: Kaynak[] = [{ tur: 'darbe', x: 55, y: mid, y0: 20, y1: ny - 21, dalgaBoyu: 24, faz: 0, genlik: 1, t0: 45, genislik: 9 }];

    // Aynı darbe daha uzun ızgarada (kenar yansıması ulaşmadan) referans alınır:
    // fark yalnız sağ PML kenarından dönen dalgayı verir (2B 1/√t kuyruğu elenir).
    const dar = maxwellKur({ nx: 200, ny, katman: 20 });
    const genis = maxwellKur({ nx: 360, ny, katman: 20 });

    let gelenTepe = 0;
    let donenTepe = 0;
    const xOlc = 140;
    for (let s = 0; s < 500; s++) {
      maxwellAdim(dar, k);
      maxwellAdim(genis, k);
      const eRef = genis.ez[mid * genis.nx + xOlc];
      const eDon = dar.ez[mid * dar.nx + xOlc] - eRef;
      if (Math.abs(eRef) > gelenTepe) gelenTepe = Math.abs(eRef);
      if (Math.abs(eDon) > donenTepe) donenTepe = Math.abs(eDon);
    }
    const oran = donenTepe / gelenTepe;
    assert.ok(oran < 0.02, `PML yansıması < %2 olmalı, çıkan %${(oran * 100).toFixed(3)}`);
  });
});
