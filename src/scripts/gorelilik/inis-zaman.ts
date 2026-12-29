// Düşenin ve uzaktakinin zamanı (G = c = M = 1). Düşen, uzaktan durgun başlamış biri: hızı her yerde b = sqrt(2/r).
// Uzaktaki aynı yarıçap doğrultusunda duruyor; ışığın ona varma süresinin sabit payı çıkarıldı (ilk çakış t = 0'da varıyor).
//   Giden ışık:  dt/dtau = 1/(1 − b),  g = 1 − b    → ufukta sonsuz
//   Gelen ışık:  dt/dtau = 1/(1 + b)                → ufukta 1/2, merkeze kadar sonlu
// x = sqrt(r/2) yazınca ikisi de elle integre ediliyor.
export const R0 = 14;
const K = Math.SQRT2 / 3;
const X = (r: number) => Math.sqrt(Math.max(0, r) / 2);
const giden = (x: number) => 4 * (x ** 3 / 3 + x * x / 2 + x + Math.log(x - 1));
const gelen = (x: number) => 4 * (x ** 3 / 3 - x * x / 2 + x - Math.log(x + 1));
/** Kendi saatimle merkeze ve ufka varış */
export const TAU_SON = K * R0 ** 1.5, TAU_UFUK = K * (R0 ** 1.5 - 2 ** 1.5);
export const tauR = (r: number) => K * (R0 ** 1.5 - Math.max(0, r) ** 1.5);
export const rTau = (tau: number) => Math.max(0, R0 ** 1.5 - tau / K) ** (2 / 3);
/** Bu anda yolladığım ışık arkadaşıma ne zaman varıyor. Ufukta ve içinde sonsuz. */
export const varis = (tau: number) => { const x = X(rTau(tau)); return x <= 1 + 1e-13 ? Infinity : giden(X(R0)) - giden(x); };
/** Arkadaşımın t anında gördüğü ben: saatim kaçı gösteriyor. Hep TAU_UFUK'tan küçük. */
export function gorunenTau(t: number): number {
  let a = -60, b = Math.log(X(R0) - 1); const h = giden(X(R0)) - t; // y = ln(x − 1) üzerinde ikiye bölme
  for (let i = 0; i < 70; i++) { const y = (a + b) / 2; if (4 * ((1 + Math.exp(y)) ** 3 / 3 + (1 + Math.exp(y)) ** 2 / 2 + 1 + Math.exp(y) + y) > h) b = y; else a = y; }
  return tauR(2 * (1 + Math.exp((a + b) / 2)) ** 2);
}
/** Arkama bakınca arkadaşımın saatinin gösterdiği */
export const gorunenT = (tau: number) => gelen(X(R0)) - gelen(X(rTau(tau)));
/** Benden çıkan ışığın ona varınca frekans oranı; ufkun içinde 0 */
export const gGiden = (r: number) => Math.max(0, 1 - Math.sqrt(2 / r));
/** Onun ışığının bana varınca frekans oranı */
export const gGelen = (r: number) => 1 / (1 + Math.sqrt(2 / r));
