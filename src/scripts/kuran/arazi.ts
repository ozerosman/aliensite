// KURAN · Harita arazisi (v0.19): yükseklik verisini okuma, örnekleme ve renklendirme. Saf modül (DOM yok),
// testleri tests/kuran-arazi.test.ts'de.
//
// Veri biçimi: Terrarium PNG (R·256 + G + B/256 − 32768 metre), her piksel bir hücrenin merkezinde; kutu
// [boylam0, enlem0, boylam1, enlem1] derece, eşdikdörtgen (enlem-boylam) ızgara. araclar/kuran/yukseklik-isle.py üretir.
import { DER } from './astro.ts';

export const R_DUNYA = 6371; // km

export type Sinir = [number, number, number, number];

export interface Dem {
  sinir: Sinir;
  w: number;
  h: number;
  /** metre */
  yuk: Float32Array;
  /** eğim (yükseklik/yatay mesafe, boyutsuz; 0,1 ≈ 5,7°) */
  egim: Float32Array;
}

export const terrariumYukseklik = (r: number, g: number, b: number) => r * 256 + g + b / 256 - 32768;

/** RGBA piksel dizisinden DEM kurar; eğim, hücre boyutları (enleme göre) hesaba katılarak merkezi farktan alınır. */
export function demKur(sinir: Sinir, w: number, h: number, rgba: ArrayLike<number>): Dem {
  const yuk = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) yuk[i] = terrariumYukseklik(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]);
  const egim = new Float32Array(w * h);
  const dLon = (sinir[2] - sinir[0]) / w;
  const dLat = (sinir[3] - sinir[1]) / h;
  const dy = R_DUNYA * 1000 * dLat * DER;
  for (let j = 0; j < h; j++) {
    const enlem = sinir[3] - (j + 0.5) * dLat;
    const dx = R_DUNYA * 1000 * dLon * DER * Math.cos(enlem * DER);
    const j0 = Math.max(0, j - 1);
    const j1 = Math.min(h - 1, j + 1);
    for (let i = 0; i < w; i++) {
      const i0 = Math.max(0, i - 1);
      const i1 = Math.min(w - 1, i + 1);
      const gx = (yuk[j * w + i1] - yuk[j * w + i0]) / ((i1 - i0) * dx);
      const gy = (yuk[j1 * w + i] - yuk[j0 * w + i]) / ((j1 - j0) * dy);
      egim[j * w + i] = Math.hypot(gx, gy);
    }
  }
  return { sinir, w, h, yuk, egim };
}

/** Kutu içinde mi */
export const icinde = (d: { sinir: Sinir }, lon: number, lat: number) =>
  lon >= d.sinir[0] && lon <= d.sinir[2] && lat >= d.sinir[1] && lat <= d.sinir[3];

function ikiDogrusal(dizi: Float32Array, w: number, h: number, fx: number, fy: number): number {
  const x = Math.max(0, Math.min(w - 1, fx));
  const y = Math.max(0, Math.min(h - 1, fy));
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const x1 = Math.min(w - 1, x0 + 1);
  const y1 = Math.min(h - 1, y0 + 1);
  const tx = x - x0;
  const ty = y - y0;
  const a = dizi[y0 * w + x0] * (1 - tx) + dizi[y0 * w + x1] * tx;
  const b = dizi[y1 * w + x0] * (1 - tx) + dizi[y1 * w + x1] * tx;
  return a * (1 - ty) + b * ty;
}

/** Konumdaki yükseklik (m) ve eğim; kutunun dışında null. Kenarlarda en yakın hücreye sıkıştırılır. */
export function demOrnekle(d: Dem, lon: number, lat: number): { yuk: number; egim: number } | null {
  if (!icinde(d, lon, lat)) return null;
  const fx = ((lon - d.sinir[0]) / (d.sinir[2] - d.sinir[0])) * d.w - 0.5;
  const fy = ((d.sinir[3] - lat) / (d.sinir[3] - d.sinir[1])) * d.h - 0.5;
  return { yuk: ikiDogrusal(d.yuk, d.w, d.h, fx, fy), egim: ikiDogrusal(d.egim, d.w, d.h, fx, fy) };
}

/** Düz arazi (veri yok) için kara rengi */
export const DUZ_KARA: [number, number, number] = [168, 146, 104];

const BASAMAKLAR: [number, [number, number, number]][] = [
  [0, [190, 168, 120]],
  [500, [176, 146, 98]],
  [1100, [146, 114, 80]],
  [1900, [120, 99, 84]],
  [2900, [152, 142, 134]],
  [4200, [216, 214, 210]],
];
const KAYA: [number, number, number] = [92, 86, 82];

/** Yüksekliğe (m) ve eğime göre kara rengi: basamaklı hipsometrik ton, dik yamaçta kayaya doğru kararır. */
export function yukseklikRengi(m: number, egim: number): [number, number, number] {
  let a = BASAMAKLAR[0];
  let b = BASAMAKLAR[BASAMAKLAR.length - 1];
  if (m <= a[0]) b = a;
  else if (m >= b[0]) a = b;
  else
    for (let i = 0; i < BASAMAKLAR.length - 1; i++)
      if (m >= BASAMAKLAR[i][0] && m < BASAMAKLAR[i + 1][0]) {
        a = BASAMAKLAR[i];
        b = BASAMAKLAR[i + 1];
        break;
      }
  const t = b[0] === a[0] ? 0 : (m - a[0]) / (b[0] - a[0]);
  const s = Math.max(0, Math.min(1, (egim - 0.04) / 0.28));
  const k = s * s * (3 - 2 * s) * 0.65;
  return [0, 1, 2].map((i) => Math.round((a[1][i] + (b[1][i] - a[1][i]) * t) * (1 - k) + KAYA[i] * k)) as [number, number, number];
}
