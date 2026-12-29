// Anlatımın hesapları (G = c = M = 1; km ve gün M87* için).
import { GUNES_RG_KM, GUNES_TG_SN, M87_GUNES_KUTLESI } from './inis.ts';
import { akis } from './akan-uzay.ts';
export const GUN_M = (GUNES_TG_SN * M87_GUNES_KUTLESI) / 86400, RG_KM = GUNES_RG_KM * M87_GUNES_KUTLESI;
/** Yerinde duran saatin hızı: akan uzaya göre b ile giden ışık saati, kök(1 − b²) */
export const yavaslama = (r: number) => Math.sqrt(1 - akis(r) ** 2);
/** Ufkun km üstünde 1 saat bekleyince dışarıda geçen saat. d = r − 2; kök((2 + d)/d), ufka çok yakında da duyarlı */
export const bekle = (km: number) => { const d = km / RG_KM; return Math.sqrt((2 + d) / d); };
/** r0'dan dışa yollanan ışığın dT sonraki yeri: dr/dT = 1 − b */
export function isikYeri(r0: number, dT: number): number {
  let r = r0; const n = Math.max(1, Math.ceil(dT / 0.05)), h = dT / n, f = (q: number) => 1 - akis(Math.max(q, 0.02));
  for (let i = 0; i < n; i++) { const a = f(r), b = f(r + (h / 2) * a); r += h * b; if (r < 0.05) return 0; } return r;
}
const tr = (v: number, n: number) => v.toFixed(n).replace('.', ',');
export const kmYaz = (km: number) => km < 0.95 ? `${Math.round(km * 1000)} m` : km < 9.5 ? `${tr(km, 1).replace(',0', '')} km` : km < 999.5 ? `${Math.round(km)} km` : km < 9.995e5 ? `${tr(km / 1e3, km < 1e4 ? 1 : 0).replace(',0', '')} bin km` : km < 9.995e8 ? `${tr(km / 1e6, km < 1e7 ? 1 : 0).replace(',0', '')} milyon km` : `${tr(km / 1e9, km < 1e10 ? 1 : 0).replace(',0', '')} milyar km`;
export const sureYaz = (sa: number) => sa < 1 ? `${Math.round(sa * 60)} dakika` : sa < 48 ? `${tr(sa, 1).replace(',0', '')} saat` : sa < 24 * 60 ? `${Math.round(sa / 24)} gün` : sa < 8766 * 2 ? `${Math.round(sa / 730.5)} ay` : `${Math.round(sa / 8766)} yıl`;
