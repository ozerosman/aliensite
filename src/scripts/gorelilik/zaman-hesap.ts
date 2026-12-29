// Anlatımın hesapları (G = c = M = 1; km ve gün M87* için).
import { GUNES_RG_KM, GUNES_TG_SN, M87_GUNES_KUTLESI } from './inis.ts';
import { R0, TAU_SON, TAU_UFUK, rTau } from './inis-zaman.ts';
export { R0, TAU_SON, TAU_UFUK, rTau };
/** Uzaktan durgun bırakılıp düşenin r'deki hızı (ışık hızı 1) */
export const dususHizi = (r: number) => Math.sqrt(2 / r);
export const GUN_M = (GUNES_TG_SN * M87_GUNES_KUTLESI) / 86400, RG_KM = GUNES_RG_KM * M87_GUNES_KUTLESI;
/** Yerinde duran saatin uzaktakine göre hızı: kök(1 − 2/r) */
export const yavaslama = (r: number) => Math.sqrt(1 - 2 / r);
/** Dünya'da h km yüksekteki saat yerdekinden günde kaç saniye ileri gidiyor (yalnız kütleçekimi) */
export const dunyaFarki = (hKm: number) => { const R = 6371, RG = 4.4350e-6; return 86400 * RG * (1 / R - 1 / (R + hKm)); };
/** Hızlanan roket (c = 1): taban x = 1'de, tavan x = X2'de. Tabanın n. çakışının tavan saatiyle varışı */
export const X2 = 1.35, roketVaris = (tau: number) => X2 * (tau + Math.log(X2));
/** Ufkun km üstünde 1 saat bekleyince dışarıda geçen saat. d = r − 2; kök((2 + d)/d), ufka çok yakında da duyarlı */
export const bekle = (km: number) => { const d = km / RG_KM; return Math.sqrt((2 + d) / d); };
/** r0'dan dışa yollanan ışığın, düşenin saatiyle dT sonraki yeri: dr/dT = 1 − kök(2/r) */
export function isikYeri(r0: number, dT: number): number {
  let r = r0; const n = Math.max(1, Math.ceil(dT / 0.05)), h = dT / n, f = (q: number) => 1 - dususHizi(Math.max(q, 0.02));
  for (let i = 0; i < n; i++) { const a = f(r), b = f(r + (h / 2) * a); r += h * b; if (r < 0.05) return 0; } return r;
}
export const RA = 20, T_SON = 60;
const G = (r: number) => { const q = Math.sqrt(r / 2); return 4 * (q * q / 2 + q + Math.log(q - 1)); };
/** Dışa giden ışığın r'den RA'ya varış süresi */
export const ulasma = (r: number) => (r <= 2 ? Infinity : G(RA) - G(r));
/** RA'daki arkadaşın T anında gördüğü saatim; henüz ışık varmadıysa null */
export function gorulen(T: number): number | null {
  if (T < ulasma(R0)) return null; let a = 0, b = TAU_UFUK; for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (m + ulasma(rTau(m)) > T) b = m; else a = m; } return a;
}
const tr = (v: number, n: number) => v.toFixed(n).replace('.', ',');
export const kmYaz = (km: number) => km < 0.95 ? `${Math.round(km * 1000)} m` : km < 9.5 ? `${tr(km, 1).replace(',0', '')} km` : km < 999.5 ? `${Math.round(km)} km` : km < 9.995e5 ? `${tr(km / 1e3, km < 1e4 ? 1 : 0).replace(',0', '')} bin km` : km < 9.995e8 ? `${tr(km / 1e6, km < 1e7 ? 1 : 0).replace(',0', '')} milyon km` : `${tr(km / 1e9, km < 1e10 ? 1 : 0).replace(',0', '')} milyar km`;
export const sureYaz = (sa: number) => sa < 1 ? `${Math.round(sa * 60)} dakika` : sa < 48 ? `${tr(sa, 1).replace(',0', '')} saat` : sa < 24 * 60 ? `${Math.round(sa / 24)} gün` : sa < 8766 * 2 ? `${Math.round(sa / 730.5)} ay` : `${Math.round(sa / 8766)} yıl`;
export const farkYaz = (sn: number) => sn < 1e-9 ? `${tr(sn * 1e12, sn < 1e-11 ? 1 : 0)} pikosaniye` : sn < 1e-6 ? `${tr(sn * 1e9, sn < 1e-8 ? 1 : 0)} nanosaniye` : `${tr(sn * 1e6, 1)} mikrosaniye`;
