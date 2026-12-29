// Akan uzay: Painlevé–Gullstrand (G = c = M = 1). Sabit T'de uzay düz, içeri b = sqrt(2/r) hızıyla akıyor.
// Işık akan uzayın içinde her yöne 1 hızıyla gidiyor:  dx/dT = p/|p| − b r̂,  dp/dT = ∇(b p·r̂);  w = |p| − b p·r̂ korunuyor.
// Bu, Schwarzschild'in ışık yollarının kendisi. |p|: oradaki serbest düşenin ölçtüğü frekans.
import { R0, TAU_SON, TAU_UFUK, rTau } from './inis-zaman.ts';
export const RA = 20, T_SON = 60, ISIN = 64, DT = 0.1, BITIS_R = 0.12;
export { R0, TAU_SON, TAU_UFUK, rTau };
export const akis = (r: number) => Math.sqrt(2 / r);
type D = [number, number, number, number];
function turev(x: number, y: number, p: number, q: number): D {
  const r2 = x * x + y * y, r = Math.sqrt(r2), k = Math.SQRT2 * r ** -1.5, s = x * p + y * q, n = Math.hypot(p, q); // b r̂ = k x
  return [p / n - k * x, q / n - k * y, k * p - (1.5 * k * s * x) / r2, k * q - (1.5 * k * s * y) / r2];
}
function adim(d: D, h: number): D {
  const g = (a: D, b: D, c: number): D => [a[0] + b[0] * c, a[1] + b[1] * c, a[2] + b[2] * c, a[3] + b[3] * c];
  const a = turev(...d), b = turev(...g(d, a, h / 2)), c = turev(...g(d, b, h / 2)), e = turev(...g(d, c, h));
  return [0, 1, 2, 3].map((i) => d[i] + (h / 6) * (a[i] + 2 * b[i] + 2 * c[i] + e[i])) as D;
}
/** Bir çakış: r0'dan T0'da her yöne ışık. Her kayıt [x, y, frekans]; x yarıçap doğrultusu, y ≥ 0 ona dik. */
export interface Cakis { T0: number; r0: number; yon: [number, number]; n: number; veri: Float32Array }
export function cakisKur(T0: number, r0: number, yon: [number, number] = [1, 0], son = T_SON): Cakis {
  const n = Math.max(2, Math.ceil((son - T0) / DT) + 1), veri = new Float32Array(n * (ISIN + 1) * 3), alt = 4;
  for (let i = 0; i <= ISIN; i++) {
    const a = (i / ISIN) * Math.PI; let d: D = [r0, 0, Math.cos(a), Math.sin(a)], bitti = false;
    for (let k = 0; k < n; k++) {
      const j = (k * (ISIN + 1) + i) * 3; veri[j] = bitti ? 0 : d[0]; veri[j + 1] = bitti ? 0 : d[1]; veri[j + 2] = bitti ? 0 : Math.hypot(d[2], d[3]);
      for (let m = 0; m < alt && !bitti; m++) { const r = Math.hypot(d[0], d[1]); if (r < BITIS_R) { bitti = true; break; } const b = Math.max(1, Math.ceil(0.35 / r)); for (let q = 0; q < b && !bitti; q++) { d = adim(d, DT / alt / b); if (!(Math.hypot(d[0], d[1]) > BITIS_R)) bitti = true; } }
    }
  }
  return { T0, r0, yon, n, veri };
}
/** T anındaki halka, araya doğrusal ara değer */
export function halka(c: Cakis, T: number, cikti: Float32Array): boolean {
  const s = (T - c.T0) / DT; if (s < 0) return false; const k = Math.min(c.n - 2, Math.floor(s)), f = Math.min(1, s - k), w = (ISIN + 1) * 3, v = c.veri;
  for (let i = 0; i < w; i += 3) { const a = k * w + i, b = a + w, olu = v[b + 2] === 0; for (let q = 0; q < 3; q++) cikti[i + q] = olu ? 0 : v[a + q] * (1 - f) + v[b + q] * f; }
  return true;
}
/** Dışa giden ışığın r'den RA'ya varış süresi */
const G = (r: number) => { const x = Math.sqrt(r / 2); return 4 * (x * x / 2 + x + Math.log(x - 1)); };
export const ulasma = (r: number) => (r <= 2 ? Infinity : G(RA) - G(r));
/** RA'daki arkadaşın T anında gördüğü saatim; henüz ışık varmadıysa null */
export function gorulen(T: number): number | null {
  if (T < ulasma(R0)) return null; let a = 0, b = TAU_UFUK; for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (m + ulasma(rTau(m)) > T) b = m; else a = m; } return a;
}
/** RA'da duran arkadaşın kendi saati */
export const ARKADAS = Math.sqrt(1 - 2 / RA);
export const CAKISLAR = [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, TAU_UFUK, 24];
