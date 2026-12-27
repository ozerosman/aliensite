// YILDIZLARIN ÖZ HAREKETİ VE GÖRÜŞ DOĞRULTUSU HIZI (v0.74.0). Saf hesap; DOM yok.
//
// Her yıldız düz bir çizgide, sabit hızla gider:
//   p(t) = u * (1 + v_r * t / d) + (mu_e * e + mu_n * n) * t = u + t * w
// Burada u bugünkü J2000 birim yönü, e doğu ve n kuzey teğet birim vektörleri, d parsek cinsinden uzaklık,
// mu_e ve mu_n radyan/yıl (gokyuzu-hiz.json içinde cos(dec) zaten mu_e'ye dahildir), v_r parsek/yıl.
// Yeni yön p/|p|, yeni uzaklık d*|p|, yeni kadir m + 5*log10(|p|). Uzaklığı bilinmeyende (d <= 0)
// v_r terimi uygulanmaz ve kadir değişmez.
import { PC_IY, yon } from './gokyuzu.ts';
import type { V3 } from './yorunge.ts';

const D = Math.PI / 180;
/** 1 milisaniye-yay (mas) → radyan. */
export const MAS_RAD = Math.PI / (180 * 3600 * 1000);
/** 1 km/s → parsek/yıl. */
export const KMS_PC_YIL = 1.0227122e-6;

export interface YildizGirdi {
  /** Sağ açıklık (derece). */
  ra: number;
  /** Dik açıklık (derece). */
  dec: number;
  /** Bugünkü görünür kadir. */
  kadir: number;
  /** Bugünkü uzaklık (parsek); <= 0 ise bilinmiyor. */
  pc: number;
  /** Doğuya öz hareket, mas/yıl (cos dec dahil). */
  pmRa: number;
  /** Kuzeye öz hareket, mas/yıl. */
  pmDec: number;
  /** Görüş doğrultusu hızı, km/s (artı uzaklaşıyor). */
  rv: number;
}

export interface YildizKayma {
  /** Yeni J2000 birim yönü. */
  v: V3;
  /** Yeni uzaklık (parsek; bilinmeyende 0). */
  pc: number;
  /** Yeni uzaklık (ışık yılı; bilinmeyende 0). */
  iy: number;
  /** |p|: uzaklık oranı (d_yeni / d_bugün; bilinmeyende de |p|). */
  oran: number;
  /** Yeni görünür kadir. */
  kadir: number;
}

/** Tek yıldız için t yıl sonraki (veya önceki) konum, uzaklık ve kadir. t = 0 bugünü birebir verir. */
export function yildizKaydir(y: YildizGirdi, t: number): YildizKayma {
  const u = yon(y.ra, y.dec);
  const bil = y.pc > 0;
  if (t === 0) {
    const pc = bil ? y.pc : 0;
    return { v: u, pc, iy: pc * PC_IY, oran: 1, kadir: y.kadir };
  }
  const a = y.ra * D, d = y.dec * D;
  const sa = Math.sin(a), ca = Math.cos(a), sd = Math.sin(d), cd = Math.cos(d);
  // e = doğu, n = kuzey birim teğet vektörleri
  const ex = -sa, ey = ca, ez = 0;
  const nx = -sd * ca, ny = -sd * sa, nz = cd;
  const me = y.pmRa * MAS_RAD;
  const mn = y.pmDec * MAS_RAD;
  const s = bil ? 1 + (y.rv * KMS_PC_YIL * t) / y.pc : 1;
  const px = u[0] * s + (me * ex + mn * nx) * t;
  const py = u[1] * s + (me * ey + mn * ny) * t;
  const pz = u[2] * s + (me * ez + mn * nz) * t;
  const r = Math.hypot(px, py, pz) || 1;
  const pc = bil ? y.pc * r : 0;
  const kadir = bil ? y.kadir + 5 * Math.log10(r) : y.kadir;
  return { v: [px / r, py / r, pz / r], pc, iy: pc * PC_IY, oran: r, kadir };
}

/**
 * 5071 yıldız için bir kez kurulan düz diziler: kaydırırken yeni nesne ya da dizi ayrılmaz.
 * p(t) = u0 + t * w; burada w = (v_r / d) * u0 + mu_e * e + mu_n * n.
 */
export interface OzTablo {
  n: number;
  /** Bugünkü birim yönler (3*i + 0..2). */
  u0: Float64Array;
  /** Hız vektörleri w (1/yıl, 3*i + 0..2). */
  w: Float64Array;
  /** Bugünkü uzaklık (ışık yılı; bilinmeyende 0). */
  iy0: Float64Array;
  /** Bugünkü kadir. */
  k0: Float64Array;
}

/** `gokyuzu.json` (yildiz: 6 sayı/yıldız) ve `gokyuzu-hiz.json` (hiz: 3 sayı/yıldız) dizilerinden tablo kurar. */
export function ozTabloKur(yildiz: ArrayLike<number>, hiz: ArrayLike<number>): OzTablo {
  const n = Math.min(Math.floor(yildiz.length / 6), Math.floor(hiz.length / 3));
  const u0 = new Float64Array(n * 3);
  const w = new Float64Array(n * 3);
  const iy0 = new Float64Array(n);
  const k0 = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const ra = yildiz[6 * i] / 1000;
    const dec = yildiz[6 * i + 1] / 1000;
    const m = yildiz[6 * i + 2] / 100;
    const pc = yildiz[6 * i + 4] / 10;
    const pmRa = hiz[3 * i];
    const pmDec = hiz[3 * i + 1];
    const rv = hiz[3 * i + 2] / 10;

    const a = ra * D, d = dec * D;
    const sa = Math.sin(a), ca = Math.cos(a), sd = Math.sin(d), cd = Math.cos(d);
    const ux = cd * ca, uy = cd * sa, uz = sd;
    const ex = -sa, ey = ca;
    const nx = -sd * ca, ny = -sd * sa, nz = cd;
    const me = pmRa * MAS_RAD;
    const mn = pmDec * MAS_RAD;
    const vrOran = pc > 0 ? (rv * KMS_PC_YIL) / pc : 0;

    const j = 3 * i;
    u0[j] = ux; u0[j + 1] = uy; u0[j + 2] = uz;
    w[j] = vrOran * ux + me * ex + mn * nx;
    w[j + 1] = vrOran * uy + me * ey + mn * ny;
    w[j + 2] = vrOran * uz + mn * nz;
    iy0[i] = pc > 0 ? pc * PC_IY : 0;
    k0[i] = m;
  }
  return { n, u0, w, iy0, k0 };
}

export interface OzHedef {
  v: V3;
  kadir: number;
  iy: number;
}

/** Mevcut yıldız dizisini yerinde günceller (sıfır bellek ayırma). t = 0 bugünkü değerleri birebir geri yükler. */
export function ozUygula(tablo: OzTablo, t: number, hedef: OzHedef[]): void {
  const { n, u0, w, iy0, k0 } = tablo;
  const m = Math.min(n, hedef.length);
  if (t === 0) {
    for (let i = 0; i < m; i++) {
      const y = hedef[i], j = 3 * i;
      y.v[0] = u0[j]; y.v[1] = u0[j + 1]; y.v[2] = u0[j + 2];
      y.iy = iy0[i];
      y.kadir = k0[i];
    }
    return;
  }
  for (let i = 0; i < m; i++) {
    const y = hedef[i], j = 3 * i;
    const px = u0[j] + w[j] * t;
    const py = u0[j + 1] + w[j + 1] * t;
    const pz = u0[j + 2] + w[j + 2] * t;
    const r = Math.hypot(px, py, pz) || 1;
    const inv = 1 / r;
    y.v[0] = px * inv;
    y.v[1] = py * inv;
    y.v[2] = pz * inv;
    const d0 = iy0[i];
    if (d0 > 0) {
      y.iy = d0 * r;
      y.kadir = k0[i] + 5 * Math.log10(r);
    } else {
      y.iy = 0;
      y.kadir = k0[i];
    }
  }
}

/** Kaydırıcı yazısı: "bugün", "42 000 yıl sonra", "42 000 yıl önce". */
export function yilYazisi(t: number): string {
  const y = Math.round(t);
  if (y === 0) return 'bugün';
  const s = Math.abs(y).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return y > 0 ? `${s} yıl sonra` : `${s} yıl önce`;
}
