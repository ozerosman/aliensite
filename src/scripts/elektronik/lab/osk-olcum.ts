// OSİLOSKOBUN ÖLÇÜMLERİ VE CANLI EKRANI (v0.86.0). Saf hesap; DOM yok. Ölçümler ekrandaki eğrinin noktalarından çıkar.
import type { Iz, Osk } from './devre.ts';
import { gecisler, vpp, zamanOrtalama } from './olcu.ts';

export type OlcumAd = 'vpp' | 'ort' | 'rms' | 'f' | 'dol' | 'max' | 'min' | 'per' | 'yuk' | 'dus';
export const OLCUMLER: { id: OlcumAd; ad: string; birim: string }[] = [
  { id: 'vpp', ad: 'Vpp', birim: 'V' }, { id: 'ort', ad: 'Ortalama', birim: 'V' }, { id: 'rms', ad: 'RMS', birim: 'V' }, { id: 'f', ad: 'Frekans', birim: 'Hz' }, { id: 'dol', ad: 'Doluluk', birim: '%' },
  { id: 'max', ad: 'En yüksek', birim: 'V' }, { id: 'min', ad: 'En düşük', birim: 'V' }, { id: 'per', ad: 'Periyot', birim: 's' }, { id: 'yuk', ad: 'Yükselme', birim: 's' }, { id: 'dus', ad: 'Düşme', birim: 's' },
];
type D = ArrayLike<number>;
const kes = (t: D, v: D, a: number, b: number): [number[], number[]] => { const x: number[] = [], y: number[] = []; for (let i = 0; i < t.length; i++) if (t[i] >= a && t[i] <= b) { x.push(t[i]); y.push(v[i]); } return [x, y]; };
/** Ölçülemiyorsa null (ör. ekranda tam bir periyot yok). Ortalama ve RMS varsa tam periyotlardan alınır; o yüzden yatay ayar sonucu değiştirmez. */
export function olc(ad: OlcumAd, t: D, v: D): number | null {
  const n = Math.min(t.length, v.length); if (n < 3) return null;
  let lo = Infinity, hi = -Infinity; for (let i = 0; i < n; i++) { lo = Math.min(lo, v[i]); hi = Math.max(hi, v[i]); }
  if (ad === 'max') return hi; if (ad === 'min') return lo; if (ad === 'vpp') return vpp(v);
  const salin = hi - lo > 1e-4 + 0.002 * Math.max(Math.abs(hi), Math.abs(lo)), orta = (lo + hi) / 2, yk = salin ? gecisler(t, v, orta, 'yuk') : [], T = yk.length > 1 ? (yk[yk.length - 1] - yk[0]) / (yk.length - 1) : null;
  if (ad === 'per') return T; if (ad === 'f') return T ? 1 / T : null;
  if (ad === 'ort' || ad === 'rms') { if (salin && !T) return null; const [x, y] = T ? kes(t, v, yk[0], yk[yk.length - 1]) : kes(t, v, -Infinity, Infinity); if (x.length < 2) return null; return ad === 'ort' ? zamanOrtalama(x, y) : Math.sqrt(Math.max(0, zamanOrtalama(x, y.map((q) => q * q)))); }
  if (ad === 'dol') { if (!T) return null; const in_ = gecisler(t, v, orta, 'in').find((x) => x > yk[0]); return in_ === undefined ? null : (100 * (in_ - yk[0])) / T; }
  if (!salin) return null; const a = lo + 0.1 * (hi - lo), b = lo + 0.9 * (hi - lo);
  if (ad === 'yuk') { for (const x of gecisler(t, v, b, 'yuk')) { const s = gecisler(t, v, a, 'yuk').filter((q) => q <= x).pop(); if (s !== undefined) return x - s; } return null; }
  for (const x of gecisler(t, v, a, 'in')) { const s = gecisler(t, v, b, 'in').filter((q) => q <= x).pop(); if (s !== undefined) return x - s; } return null;
}

/** Ham örneklerden ekran penceresi kurar. bas: pencerenin başladığı an; tetik: pencere başına göre tetik anı ya da null. */
export function pencere(kaynak: Iz, o: Osk, T: number[], A: number[], B: number[], bas: number, tetik: number | null): Iz {
  const sure = 10 * o.tdiv; let i = 0, j = T.length; while (i < T.length && T[i] < bas) i++; while (j > i && T[j - 1] > bas + sure) j--;
  const t = Float64Array.from(T.slice(i, j), (x) => x - bas); let a = Float64Array.from(A.slice(i, j)), b = Float64Array.from(B.slice(i, j));
  if (o.ch1.ac && a.length > 1) { const q = zamanOrtalama(t, a); a = a.map((x) => x - q); } if (o.ch2.ac && b.length > 1) { const q = zamanOrtalama(t, b); b = b.map((x) => x - q); }
  return { ...kaynak, t, ch1: a, ch2: b, math: a.map((x, k) => x - b[k]), sure, tetikSure: tetik, olc: { ...kaynak.olc, vpp1: vpp(a), vpp2: vpp(b), faz: null, tau: null, f1: olc('f', t, a), f2: olc('f', t, b) } };
}

/** Canlı devrenin örnek belleği: kayan ekran, "Normal" ve "Tek" tetik buradan beslenir. */
export class Bellek {
  T: number[] = []; A: number[] = []; B: number[] = []; an = 0; bekleyen: number | null = null; hazirSonra = 0;
  sil() { this.T.length = this.A.length = this.B.length = 0; this.bekleyen = null; this.hazirSonra = this.an; }
  /** Bir örnek ekler; istenen tetik oluşup pencere dolunca tetik anını döndürür. */
  ekle(t: number, a: number, b: number, o: Osk, ara: boolean): number | null {
    const n = this.T.length, v0 = n ? (o.tetikKaynak === 'ch1' ? this.A[n - 1] : this.B[n - 1]) : NaN, v1 = o.tetikKaynak === 'ch1' ? a : b, L = o.tetikSeviye; this.T.push(t); this.A.push(a); this.B.push(b); this.an = t;
    if (ara && this.bekleyen === null && t > this.hazirSonra && (o.kenar === 'yuk' ? v0 < L && v1 >= L : v0 > L && v1 <= L)) this.bekleyen = t;
    if (this.bekleyen !== null && t >= this.bekleyen + (10 - (o.tp ?? 2)) * o.tdiv) { const x = this.bekleyen; this.bekleyen = null; this.hazirSonra = t; return x; }
    return null;
  }
  kirp(sure: number) { const s = this.an - sure * 1.3 - 0.05; if (this.T.length > 400 && this.T[200] < s) { let i = 0; while (this.T[i] < s) i++; this.T.splice(0, i); this.A.splice(0, i); this.B.splice(0, i); } }
}
