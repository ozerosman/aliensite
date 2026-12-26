// 2B KAMERA VE DEFTER IZGARASI (v0.36). Saf hesap.
//
// Kamera bir "çapa"yla kurulur: matematik uzayındaki bir nokta (ax, ay) ekranın (fx, fy) oranına
// düşer; sx ve sy piksel/birim. Yakınlaşmada çapa deliğin kendisi olunca delik ekranda kaymaz, ve
// sx ile sy ayrı ayrı (üstel olarak) değişince x ve y ayrı büyüyebilir (etiketli).

import { lerp, logLerp } from './zaman.ts';

export interface KameraDeger {
  ax: number;
  ay: number;
  fx: number;
  fy: number;
  sx: number;
  sy: number;
}

export class Kamera {
  w = 1;
  h = 1;
  d: KameraDeger = { ax: 0, ay: 0, fx: 0.5, fy: 0.5, sx: 50, sy: 50 };
  boyutla(w: number, h: number) {
    this.w = w;
    this.h = h;
  }
  ayarla(d: KameraDeger) {
    this.d = d;
  }
  X = (x: number) => this.d.fx * this.w + (x - this.d.ax) * this.d.sx;
  Y = (y: number) => this.d.fy * this.h - (y - this.d.ay) * this.d.sy;
  xTers = (px: number) => this.d.ax + (px - this.d.fx * this.w) / this.d.sx;
  yTers = (py: number) => this.d.ay - (py - this.d.fy * this.h) / this.d.sy;
  /** Görünen x ve y aralığı (yarım genişlik). */
  get hx() {
    return this.w / (2 * this.d.sx);
  }
  get hy() {
    return this.h / (2 * this.d.sy);
  }
}

/** Yarım aralıklardan kamera değeri: (ax, ay) ekranın (fx, fy) oranında, görünen yarım aralık hx × hy. */
export function aralikKamera(w: number, h: number, ax: number, ay: number, hx: number, hy: number, fx = 0.5, fy = 0.5): KameraDeger {
  return { ax, ay, fx, fy, sx: w / (2 * hx), sy: h / (2 * hy) };
}

/** İki kamerayı karıştırır: ölçekler üstel, çapa ekran oranı ve konumu: çapa a ile b'nin ekrandaki yerleri arasında doğrusal. */
export function kameraKaristir(a: KameraDeger, b: KameraDeger, u: number, w: number, h: number): KameraDeger {
  // Çapayı ortak bir noktaya taşı: b'nin çapasının a kamerasındaki ekran yeri
  const sx = logLerp(a.sx, b.sx, u);
  const sy = logLerp(a.sy, b.sy, u);
  // Karışımın ekran konumu: a'daki ve b'deki ekran yerleri doğrusal karışır, çapa olarak b'nin noktası alınır
  const bx = a.fx * w + (b.ax - a.ax) * a.sx;
  const by = a.fy * h - (b.ay - a.ay) * a.sy;
  return {
    ax: b.ax,
    ay: b.ay,
    fx: lerp(bx / w, b.fx, u),
    fy: lerp(by / h, b.fy, u),
    sx,
    sy,
  };
}

/** Defter kareleri: iç içe aralıklar 1, 0.5, 0.1, 0.05, … (her biri öncekini tam böler). */
export const ARALIKLAR: number[] = (() => {
  const a: number[] = [];
  for (let n = 12; n >= -12; n--) {
    a.push(10 ** n, 5 * 10 ** (n - 1));
  }
  return a;
})();

export interface IzgaraSeviye {
  adim: number;
  /** 0..1: bu aralığın çizgileri ne kadar görünür. */
  alfa: number;
  /** ekranda iki çizgi arası (piksel) */
  piksel: number;
}

const yumus3 = (u: number) => {
  const x = Math.min(1, Math.max(0, u));
  return x * x * (3 - 2 * x);
};

/**
 * Hangi aralıkların çizileceği. Aralığın ekranda ölçüsü `kare` pikselin (defter karesi) altına inince
 * çizgiler silikleşir ve `kare/2` civarında kaybolur: yakınlaşınca yeni kareler kendiliğinden doğar,
 * uzaklaşınca kaybolur. Her çizgi aynı soluk kalınlıkta; üst üste gelen (kaba) çizgiler kendiliğinden
 * parlak görünür, defterin her beşinci çizgisi gibi.
 */
export function izgaraSeviyeleri(pikselBirim: number, kare = 26, enFazlaPiksel = 4000): IzgaraSeviye[] {
  const s: IzgaraSeviye[] = [];
  for (const adim of ARALIKLAR) {
    const piksel = adim * pikselBirim;
    if (piksel > enFazlaPiksel) continue;
    const alfa = yumus3((piksel - kare * 0.45) / (kare * 0.55));
    if (alfa <= 0.003) continue;
    s.push({ adim, alfa, piksel });
  }
  return s;
}

/** Eksen etiketleri için en küçük okunur aralık: etiketler arası en az `en` piksel. */
export function etiketAdimi(pikselBirim: number, en = 64): number {
  for (let i = ARALIKLAR.length - 1; i >= 0; i--) if (ARALIKLAR[i] * pikselBirim >= en) return ARALIKLAR[i];
  return ARALIKLAR[0];
}

/** Türkçe ondalık virgüllü sayı. `adim` etiket aralığı: kaç basamak gerektiğini söyler. */
export function sayiYaz(v: number, adim = 0.01): string {
  if (!Number.isFinite(v)) return '—';
  const bas = Math.min(12, Math.max(0, Math.ceil(-Math.log10(adim) - 1e-9)));
  const s = Math.abs(v) < adim * 1e-6 ? (0).toFixed(bas) : v.toFixed(bas);
  return s.replace('-', '−').replace('.', ',');
}

/** 450 → "×450", 43 000 → "×43 000" (ince boşluk). */
export function carpanYaz(k: number): string {
  if (k < 1.05) return '×1';
  const r = k >= 100 ? Math.round(k / 10 ** (Math.floor(Math.log10(k)) - 1)) * 10 ** (Math.floor(Math.log10(k)) - 1) : k >= 10 ? Math.round(k) : +k.toFixed(1);
  return '×' + String(r).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');
}
