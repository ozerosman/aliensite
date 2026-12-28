// RÜZGÂR TÜNELİ Web Worker'ı: D2Q9 TRT Kafes Boltzmann adımını ana iş parçacığını
// kilitlemeden yürütür; alan anlık görüntülerini ve kuvvetleri sahneye iletir.
import {
  HUCRE_AKISKAN,
  HUCRE_ENGEL,
  akisAdim,
  akisKur,
  akisSifirla,
  arabaSdf,
  baglariYenile,
  damlaSdf,
  engelKoySdf,
  kanatSdf,
  kuvvetKatsayilari,
  levhaSdf,
  silindirSdf,
  viskoziteAyarla,
  type AkisDurum,
} from './akis2b';

export type SekilTuru = 'silindir' | 'levha' | 'damla' | 'kanat' | 'araba' | 'cizim';

export interface SekilAyar {
  tur: SekilTuru;
  cx: number;
  cy: number;
  boyut: number;
  aci: number; // radyan
}

export type IsciGirdi =
  | { tip: 'kur'; nx: number; ny: number; re: number; uGiris: number; sekil: SekilAyar }
  | { tip: 'adim'; adet: number }
  | { tip: 'sekil'; sekil: SekilAyar }
  | { tip: 're'; re: number }
  | { tip: 'firca'; x0: number; y0: number; x1: number; y1: number; r: number; sil: boolean }
  | { tip: 'temizle' }
  | { tip: 'sifirla' };

export interface IsciCikti {
  tip: 'kare';
  nx: number;
  ny: number;
  adim: number;
  cd: number;
  cl: number;
  fx: number;
  fy: number;
  ux: Float32Array;
  uy: Float32Array;
  rho: Float32Array;
  maske: Uint8Array;
}

let durum: AkisDurum | null = null;
let aktifSekil: SekilAyar = { tur: 'kanat', cx: 66, cy: 52, boyut: 34, aci: 0.16 };
let aktifRe = 100;

function sekilSdf(s: SekilAyar): (x: number, y: number) => number {
  if (s.tur === 'silindir') return silindirSdf(s.cx, s.cy, s.boyut * 0.5);
  if (s.tur === 'levha') return levhaSdf(s.cx, s.cy, s.boyut, Math.max(3, s.boyut * 0.14), s.aci);
  if (s.tur === 'damla') return damlaSdf(s.cx, s.cy, s.boyut, s.aci);
  if (s.tur === 'araba') return arabaSdf(s.cx, s.cy, s.boyut, s.aci);
  return kanatSdf(s.cx, s.cy, s.boyut, s.aci);
}

function sekilUygula(s: SekilAyar) {
  aktifSekil = s;
  if (!durum) return;
  if (s.tur !== 'cizim') {
    engelKoySdf(durum, sekilSdf(s), true);
  }
  const nu = (durum.uGiris * Math.max(8, s.boyut)) / Math.max(5, aktifRe);
  viskoziteAyarla(durum, nu);
}

function fircaCiz(x0: number, y0: number, x1: number, y1: number, r: number, sil: boolean) {
  if (!durum) return;
  const { nx, ny, tip } = durum;
  const mes = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
  const r2 = r * r;
  for (let s = 0; s <= mes; s++) {
    const t = s / mes;
    const cx = x0 + (x1 - x0) * t;
    const cy = y0 + (y1 - y0) * t;
    const ix0 = Math.max(3, Math.floor(cx - r));
    const ix1 = Math.min(nx - 4, Math.ceil(cx + r));
    const iy0 = Math.max(2, Math.floor(cy - r));
    const iy1 = Math.min(ny - 3, Math.ceil(cy + r));
    for (let y = iy0; y <= iy1; y++) {
      for (let x = ix0; x <= ix1; x++) {
        if ((x - cx) ** 2 + (y - cy) ** 2 <= r2) {
          const idx = y * nx + x;
          tip[idx] = sil ? HUCRE_AKISKAN : HUCRE_ENGEL;
        }
      }
    }
  }
  baglariYenile(durum);
}

function kareGonder() {
  if (!durum) return;
  const ux = new Float32Array(durum.ux);
  const uy = new Float32Array(durum.uy);
  const rho = new Float32Array(durum.rho);
  const maske = new Uint8Array(durum.tip);
  const { cd, cl } = kuvvetKatsayilari(durum, Math.max(8, aktifSekil.boyut), durum.uGiris);
  const mesaj: IsciCikti = {
    tip: 'kare',
    nx: durum.nx,
    ny: durum.ny,
    adim: durum.adim,
    cd,
    cl,
    fx: durum.fx,
    fy: durum.fy,
    ux,
    uy,
    rho,
    maske,
  };
  self.postMessage(mesaj, { transfer: [ux.buffer, uy.buffer, rho.buffer, maske.buffer] });
}

self.onmessage = (e: MessageEvent<IsciGirdi>) => {
  const m = e.data;
  if (m.tip === 'kur') {
    aktifRe = m.re;
    aktifSekil = m.sekil;
    const nu = (m.uGiris * Math.max(8, m.sekil.boyut)) / Math.max(5, m.re);
    durum = akisKur({ nx: m.nx, ny: m.ny, nu, uGiris: m.uGiris, girisProfil: 'duz', ustAltDuvar: true });
    sekilUygula(m.sekil);
    akisSifirla(durum);
    kareGonder();
  } else if (m.tip === 'adim' && durum) {
    const adet = Math.max(1, Math.min(30, m.adet));
    for (let i = 0; i < adet; i++) akisAdim(durum);
    kareGonder();
  } else if (m.tip === 'sekil' && durum) {
    sekilUygula(m.sekil);
    kareGonder();
  } else if (m.tip === 're' && durum) {
    aktifRe = m.re;
    const nu = (durum.uGiris * Math.max(8, aktifSekil.boyut)) / Math.max(5, aktifRe);
    viskoziteAyarla(durum, nu);
  } else if (m.tip === 'firca' && durum) {
    aktifSekil = { ...aktifSekil, tur: 'cizim' };
    fircaCiz(m.x0, m.y0, m.x1, m.y1, m.r, m.sil);
    kareGonder();
  } else if (m.tip === 'temizle' && durum) {
    aktifSekil = { ...aktifSekil, tur: 'cizim' };
    for (let i = 0; i < durum.tip.length; i++) {
      if (durum.tip[i] === HUCRE_ENGEL) durum.tip[i] = HUCRE_AKISKAN;
    }
    baglariYenile(durum);
    akisSifirla(durum);
    kareGonder();
  } else if (m.tip === 'sifirla' && durum) {
    akisSifirla(durum);
    kareGonder();
  }
};
