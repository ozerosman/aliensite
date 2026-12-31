// Lazer sahnelerinin ortak çizim parçaları (v0.16). Renkler hep sözlükten (sozlukRenkleri) ve paletten
// (renkler) gelir; koda renk gömülmez.
import type { Renkler } from '../sim/grafik';
import type { SozlukAdi } from '../gorsel/renkler';
import { ustYaz } from './bicim';

export type Sozluk = Record<SozlukAdi, string>;

export interface Cizim {
  x: CanvasRenderingContext2D;
  W: number;
  H: number;
  C: Sozluk;
  R: Renkler;
}

export const kis = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

/** #rrggbb → rgba (a: 0..1). Başka biçim gelirse olduğu gibi bırakır. */
export function rgba(c: string, a: number): string {
  if (/^#[0-9a-f]{6}$/i.test(c)) {
    const n = parseInt(c.slice(1), 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${kis(a, 0, 1)})`;
  }
  return c;
}

/** İki #rrggbb rengi karıştırır (u = 0 → a, u = 1 → b). */
export function karis(a: string, b: string, u: number): string {
  if (!/^#[0-9a-f]{6}$/i.test(a) || !/^#[0-9a-f]{6}$/i.test(b)) return u > 0.5 ? b : a;
  const p = parseInt(a.slice(1), 16);
  const q = parseInt(b.slice(1), 16);
  const f = (sh: number) => Math.round(((p >> sh) & 255) * (1 - u) + ((q >> sh) & 255) * u);
  return `rgb(${f(16)}, ${f(8)}, ${f(0)})`;
}

/** Tohumlu rastgele sayı üretici (mulberry32): her ziyarette aynı atom dizilimi. */
export function rastgele(tohum: number): () => number {
  let t = tohum >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

const yaziTipi = (b: number) => `${b}px "Inter Variable", system-ui, sans-serif`;
/** "N_u / N" → [["N", düz], ["u", alt], [" / N", düz]] */
const parcala = (s: string): [string, boolean][] => s.split(/(_[\p{L}\p{N}]+)/u).filter(Boolean).map((t) => (t[0] === '_' && t.length > 1 ? [t.slice(1), true] : [t, false]));
/** Alt indisler küçük yazılınca metnin eni */
export function yaziEni(x: CanvasRenderingContext2D, s: string, boyut = 11) {
  let w = 0;
  for (const [t, alt] of parcala(s)) {
    x.font = yaziTipi(alt ? boyut * 0.74 : boyut);
    w += x.measureText(t).width;
  }
  return w;
}

export function yazi(
  x: CanvasRenderingContext2D, s: string, px: number, py: number, renk: string,
  { boyut = 11, hiza = 'left' as CanvasTextAlign, opak = 1, taban = 'middle' as CanvasTextBaseline } = {},
) {
  x.textBaseline = taban;
  x.fillStyle = rgba(renk, opak);
  const p = parcala(s);
  if (p.length === 1) {
    x.font = yaziTipi(boyut);
    x.textAlign = hiza;
    x.fillText(s, px, py);
    return;
  }
  const w = yaziEni(x, s, boyut);
  let q = hiza === 'right' || hiza === 'end' ? px - w : hiza === 'center' ? px - w / 2 : px;
  x.textAlign = 'left';
  for (const [t, alt] of p) {
    x.font = yaziTipi(alt ? boyut * 0.74 : boyut);
    x.fillText(t, q, py + (alt ? boyut * 0.3 : 0));
    q += x.measureText(t).width;
  }
}

export function cizgi(
  x: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, renk: string,
  { kalin = 1.2, opak = 1, kesikli = false } = {},
) {
  x.strokeStyle = rgba(renk, opak);
  x.lineWidth = kalin;
  x.setLineDash(kesikli ? [5, 5] : []);
  x.beginPath();
  x.moveTo(x0, y0);
  x.lineTo(x1, y1);
  x.stroke();
  x.setLineDash([]);
}

export function yolDikdortgen(x: CanvasRenderingContext2D, px: number, py: number, w: number, h: number, r = 6) {
  const q = Math.min(r, w / 2, h / 2);
  x.beginPath();
  x.moveTo(px + q, py);
  x.arcTo(px + w, py, px + w, py + h, q);
  x.arcTo(px + w, py + h, px, py + h, q);
  x.arcTo(px, py + h, px, py, q);
  x.arcTo(px, py, px + w, py, q);
  x.closePath();
}

export function dikdortgen(
  x: CanvasRenderingContext2D, px: number, py: number, w: number, h: number,
  { dolgu, kenar, kalin = 1.2, yaricap = 6, dolguOpak = 1, kenarOpak = 1 }: { dolgu?: string; kenar?: string; kalin?: number; yaricap?: number; dolguOpak?: number; kenarOpak?: number } = {},
) {
  yolDikdortgen(x, px, py, w, h, yaricap);
  if (dolgu) {
    x.fillStyle = rgba(dolgu, dolguOpak);
    x.fill();
  }
  if (kenar) {
    x.strokeStyle = rgba(kenar, kenarOpak);
    x.lineWidth = kalin;
    x.stroke();
  }
}

/** Yumuşak ışıma: merkezde renk, kenarda saydam. */
export function isima(x: CanvasRenderingContext2D, px: number, py: number, r: number, renk: string, a = 0.5) {
  const g = x.createRadialGradient(px, py, 0, px, py, r);
  g.addColorStop(0, rgba(renk, a));
  g.addColorStop(1, rgba(renk, 0));
  x.fillStyle = g;
  x.beginPath();
  x.arc(px, py, r, 0, Math.PI * 2);
  x.fill();
}

export function daire(x: CanvasRenderingContext2D, px: number, py: number, r: number, { dolgu, kenar, kalin = 1.2, dolguOpak = 1, kenarOpak = 1 }: { dolgu?: string; kenar?: string; kalin?: number; dolguOpak?: number; kenarOpak?: number } = {}) {
  x.beginPath();
  x.arc(px, py, r, 0, Math.PI * 2);
  if (dolgu) {
    x.fillStyle = rgba(dolgu, dolguOpak);
    x.fill();
  }
  if (kenar) {
    x.strokeStyle = rgba(kenar, kenarOpak);
    x.lineWidth = kalin;
    x.stroke();
  }
}

/** Dalga paketi: kısa, yumuşak zarflı bir sinüs. Foton ya da ışık atımı için. */
export function dalga(
  x: CanvasRenderingContext2D, px: number, py: number, uzun: number, genlik: number, renk: string,
  { faz = 0, opak = 1, kalin = 1.6, dalgaBoyu = 7, yon = 1 } = {},
) {
  x.strokeStyle = rgba(renk, opak);
  x.lineWidth = kalin;
  x.beginPath();
  const n = Math.max(8, Math.round(uzun / 2));
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const zarf = Math.sin(Math.PI * u) ** 2;
    const sx = px + yon * (u - 0.5) * uzun;
    const sy = py + genlik * zarf * Math.sin((u * uzun) / dalgaBoyu * Math.PI * 2 + faz);
    i ? x.lineTo(sx, sy) : x.moveTo(sx, sy);
  }
  x.stroke();
}

export function okBasi(x: CanvasRenderingContext2D, px: number, py: number, yon: number, renk: string, boy = 8, opak = 1) {
  x.fillStyle = rgba(renk, opak);
  x.beginPath();
  x.moveTo(px, py);
  x.lineTo(px - yon * boy, py - boy * 0.5);
  x.lineTo(px - yon * boy, py + boy * 0.5);
  x.closePath();
  x.fill();
}

/** Metin kutusu: koyu zeminli küçük rozet. Dönüş: genişlik. */
export function rozet(x: CanvasRenderingContext2D, s: string, px: number, py: number, renk: string, zemin: string, { boyut = 11, hiza = 'left' as 'left' | 'right' | 'center', dolguOpak = 0.75 } = {}) {
  const w = yaziEni(x, s, boyut) + 14;
  const h = boyut + 10;
  const sol = hiza === 'left' ? px : hiza === 'right' ? px - w : px - w / 2;
  dikdortgen(x, sol, py - h / 2, w, h, { dolgu: zemin, dolguOpak, kenar: renk, kenarOpak: 0.7, yaricap: h / 2, kalin: 1 });
  yazi(x, s, sol + 7, py, renk, { boyut });
  return w;
}

/** Log eksen etiketi: us(-3) → "10⁻³" */
export const us = (n: number) => '10' + ustYaz(n);
