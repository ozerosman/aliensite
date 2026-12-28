// ZAR MASASI, hesap (v0.79.0). Yığın, bütün yollar ve fener. Olasılıklar dagilim.ts'te. Çizim yok; testli.
import { ADIL_ZAR, HILELI_ZAR } from './dagilim.ts';

export const KATLAR = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000];

/** Sütunlar hâlinde yığın. Bir sütun `sinir` sırayı aşınca her sıra daha çok atışı temsil eder (kat). */
export class Yigin {
  N = 0; kat = 1;
  readonly sayac: number[]; readonly satir: number[][][]; sinir: number;
  constructor(sutun: number, sinir = Infinity) { this.sinir = sinir; this.sayac = Array(sutun).fill(0); this.satir = Array.from({ length: sutun }, () => []); }
  /** Atışı ekler. sira: yeni sıranın yeri ya da −1 (atış var olan sıraya sayıldı). sikisti: kat büyüdü, bütün yığın yenilendi. */
  ekle(k: number, deger: number[] = []): { sira: number; sikisti: boolean } {
    this.N++; this.sayac[k]++;
    const s = this.satir[k];
    if (Math.round(this.sayac[k] / this.kat) <= s.length) return { sira: -1, sikisti: false };
    s.push(deger);
    if (s.length <= this.sinir) return { sira: s.length - 1, sikisti: false };
    const eski = this.kat;
    this.kat = KATLAR[KATLAR.indexOf(this.kat) + 1] ?? this.kat * 2;
    this.satir.forEach((q, i) => { const n = Math.round(this.sayac[i] / this.kat), a = this.kat / eski; const y = Array.from({ length: n }, (_, j) => q[Math.min(q.length - 1, Math.floor(j * a))]); q.length = 0; q.push(...y); });
    return { sira: -1, sikisti: true };
  }
  get tepe() { return Math.max(0, ...this.satir.map((s) => s.length)); }
}

/** n zarın gelebileceği bütün yollar (6ⁿ), her biri bir kez. */
export function butunYollar(n: number): number[][] {
  let y: number[][] = [[]];
  for (let i = 0; i < n; i++) y = y.flatMap((d) => [1, 2, 3, 4, 5, 6].map((v) => [...d, v]));
  return y;
}
/** Toplamı `t` eden yol sayısı. */
export const yolSayisi = (n: number, t: number): number => { let s = [1]; for (let i = 0; i < n; i++) { const y = Array(s.length + 6).fill(0); s.forEach((a, j) => { for (let v = 1; v <= 6; v++) y[j + v] += a; }); s = y; } return s[t] ?? 0; };
export function zarAt(rng: () => number, hileli: boolean): number { const p = hileli ? HILELI_ZAR : ADIL_ZAR; let u = rng(), i = 0; while (i < 5 && u >= p[i]) u -= p[i++]; return i + 1; }

/** FENER: çizgiden `uzak` cm geride, her yöne eşit olasılıkla yanan ışık. Çizgiye vurduğu yer (cm): uzak·tan θ, θ ∈ (−90°, 90°). */
export const FENER_CM = 10, KUTU_CM = 5, FENER_KUTU = 24;
export const fenerAcisi = (rng: () => number) => Math.PI * (Math.min(1 - 1e-9, Math.max(1e-9, rng())) - 0.5);
export const fenerYeri = (aci: number, uzak = FENER_CM) => uzak * Math.tan(aci);
/** Kutunun numarası; masaya sığmıyorsa −1. */
export const fenerKutusu = (cm: number) => { const k = Math.floor(cm / KUTU_CM) + FENER_KUTU / 2; return k >= 0 && k < FENER_KUTU ? k : -1; };
/** Bir kutuya düşme olasılığı (tam, birikimliden). */
export const fenerKutuOlasiligi = (k: number, uzak = FENER_CM) => { const a = (k - FENER_KUTU / 2) * KUTU_CM; return (Math.atan((a + KUTU_CM) / uzak) - Math.atan(a / uzak)) / Math.PI; };
