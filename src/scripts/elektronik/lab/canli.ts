// GERÇEK ZAMANLI AKIŞ (v0.86.0). Saf hesap; DOM yok. Masada zamanla değişen bir devre varsa (555, röle, motor, dolan kondansatör)
// aynı çözücü gerçek süreyle ilerletilir: LED gerçekten yanıp söner, motor hızlanır, kondansatör dolar.
import { Benzetim, type Devre } from './cozucu.ts';
import type { Kurulum, Masa } from './devre.ts';

/** 555'li devrenin periyodu: küçük adımdan başlar, salınımı görene kadar adımı büyütür. Salınmıyorsa null. */
export function salinimPeriyodu(d: Devre): number | null {
  const t5 = d.el.findIndex((e) => e.t === 'T'); if (t5 < 0) return null;
  const olc = (h: number, n: number, be: boolean): number | null => { const S = new Benzetim(d); S.sifirla(); S.kos(0, n * h, h, undefined, be); const c = S.olaylar.filter((o) => o.el === t5 && o.hal).map((o) => o.t); return c.length >= 3 ? (c[c.length - 1] - c[1]) / (c.length - 2) : null; };
  for (let h = 1e-6; h < 0.6; h *= 4) { const P = olc(h, 400, true); if (P) return olc(P / 200, 900, false) ?? P; } // kaba bulunca ince adımla yeniden ölç
  return null;
}
/** Bundan hızlı salınımı göz seçmez: ortalaması gösterilir */
export const GOZ_SINIRI = 0.045;
/** Devre gerçek zamanda mı akmalı: üreteç bağlı değil, içinde enerji ya da hâl saklayan bir şey var ve salınımı gözle izlenebilir */
export const canliMi = (K: Kurulum, periyot: number | null) => K.uretecEl < 0 && (periyot === null || periyot > GOZ_SINIRI) && K.devre.el.some((e) => e.t === 'C' || e.t === 'L' || e.t === 'K' || e.t === 'T');

export class Canli {
  S: Benzetim; anahtar: string[] = []; durgun = 0; v: Float64Array; akim: Float64Array;
  m: Masa; K: Kurulum;
  constructor(m: Masa, K: Kurulum, eski: Canli | null = null) {
    this.m = m; this.K = K; this.S = new Benzetim(K.devre); this.S.sifirla(); this.anahtar = K.devre.el.map((_, i) => '#' + i);
    for (const [id, l] of K.parcaEl) l.forEach((e, i) => { this.anahtar[e] = `${id}:${i}`; });
    if (eski) { const y = new Map(eski.anahtar.map((a, i) => [a, i])); this.S.tasi(eski.S, this.anahtar.map((a) => (a[0] === '#' ? -1 : y.get(a) ?? -1))); }
    this.v = Float64Array.from(this.S.v.subarray(0, K.devre.n)); this.akim = new Float64Array(K.devre.el.length);
  }
  /** Gerçek dt saniye ilerler. cb: her küçük adımda. */
  ilerle(dt: number, cb?: (t: number, v: Float64Array, akim: Float64Array) => void): void {
    const once = Float64Array.from(this.v), h = this.K.devre.n > 18 ? 1e-3 : 5e-4;
    this.S.olaylar.length = 0; this.S.kos(0, dt, h, cb && ((t, s) => cb(t, s.v, s.akim)), true);
    this.v.set(this.S.v.subarray(0, this.v.length)); this.akim.set(this.S.sonAkim);
    let f = 0; for (let i = 0; i < once.length; i++) f = Math.max(f, Math.abs(this.v[i] - once[i])); this.durgun = f < 2e-4 * dt + 1e-9 ? this.durgun + dt : 0;
  }
  hal(el: number) { return this.S.hal(el); }
}
