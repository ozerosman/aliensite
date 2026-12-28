// ZAR MASASI, hesap (v0.79.0). Yığın, bütün yollar ve fener. Olasılıklar dagilim.ts'te. Çizim yok; testli.
import { ADIL_ZAR, HILELI_ZAR } from './dagilim.ts';

/** Sütunlar hâlinde yığın. Hiçbir atış silinmez: en yüksek sütun `sinir`i (tam boy zar) aşınca bütün zarlar 1/m boyuna iner
 *  ve bir sütunda m zar yan yana durur. Böylece aynı yere m² kat atış sığar. */
export class Yigin {
  N = 0; m = 1; sinir: number; readonly satir: number[][][];
  constructor(sutun: number, sinir = Infinity) { this.sinir = sinir; this.satir = Array.from({ length: sutun }, () => []); }
  /** Atışı ekler. sira: sütundaki yeri; kuculdu: m büyüdü, bütün yığın yeniden dizilecek */
  ekle(k: number, deger: number[] = []): { sira: number; kuculdu: boolean } {
    this.N++; const s = this.satir[k], e = this.m; s.push(deger);
    while (this.boy(s.length) > this.sinir) this.m++;
    return { sira: s.length - 1, kuculdu: this.m > e };
  }
  /** c atışlık sütunun yüksekliği (tam boy zar) */
  boy(c: number, m = this.m) { return Math.ceil(c / m) / m; }
  get sayac() { return this.satir.map((s) => s.length); }
  get tepe() { return this.boy(Math.max(0, ...this.satir.map((s) => s.length))); }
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
