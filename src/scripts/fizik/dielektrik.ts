// İKİ KATMANLI DİELEKTRİK (v0.25.0), saf hesap. SI. Testler: tests/dielektrik.test.ts
// n: 1. maddeden 2.'ye bakan yön (aşağı). Bağlı yük, bir maddenin yüzeyinde P'nin yüzeyden dışarı bileşeni.
import { EPS0 } from './emt.ts';
export interface Madde { id: string; ad: string; eps: number }
/** Bağıl geçirgenlikler oda sıcaklığında, düşük frekansta yaklaşık değerler. */
export const MADDELER: Madde[] = [
  { id: 'hava', ad: 'Hava', eps: 1 },
  { id: 'teflon', ad: 'Teflon', eps: 2.1 },
  { id: 'fr4', ad: 'FR-4 (devre kartı)', eps: 4.5 },
  { id: 'cam', ad: 'Cam', eps: 6 },
  { id: 'silisyum', ad: 'Silisyum', eps: 11.7 },
  { id: 'su', ad: 'Saf su', eps: 80 },
];
/** Bir maddedeki alan [yüzey boyunca, n boyunca] */
export type V2 = [number, number];
export interface Sonuc { E1: V2; E2: V2; D1: V2; D2: V2; P1: V2; P2: V2; /** ara yüzeydeki bağlı yük, C/m² */ sigmaB: number }
const tamamla = (e1: number, e2: number, E1: V2, E2: V2): Sonuc => {
  const c = (k: number, v: V2): V2 => [k * v[0], k * v[1]], P1 = c(EPS0 * (e1 - 1), E1), P2 = c(EPS0 * (e2 - 1), E2);
  return { E1, E2, D1: c(EPS0 * e1, E1), D2: c(EPS0 * e2, E2), P1, P2, sigmaB: P1[1] - P2[1] };
};
/** Sınırda serbest yük yok: yüzey boyunca E, dik yönde D değişmez. Açı dikten, radyan. */
export function kirilma(e1: number, e2: number, aci: number, E: number): Sonuc & { aci2: number } {
  const E1: V2 = [E * Math.sin(aci), E * Math.cos(aci)], E2: V2 = [E1[0], (E1[1] * e1) / e2];
  return { ...tamamla(e1, e2, E1, E2), aci2: Math.atan2(E2[0], E2[1]) };
}
export interface Plaka { V: number; /** plakalar arası, m */ d: number; /** alan, m² */ A: number }
export interface KSonuc extends Sonuc { V1: number; V2: number; C: number; sigma: number; /** + plakaya ve − plakaya değen yüzlerdeki bağlı yük */ ust: number; alt: number }
/** Paralel plaka: üstte + plaka. t: 1. maddenin kalınlık payı. sigma verilirse yük sabit (pil sökük), yoksa gerilim sabit. */
export function kondansator(e1: number, e2: number, t: number, p: Plaka, sigma?: number): KSonuc {
  const C = (EPS0 * p.A) / (p.d * (t / e1 + (1 - t) / e2)), s = sigma ?? (C * p.V) / p.A, E1 = s / (EPS0 * e1), E2 = s / (EPS0 * e2);
  const r = tamamla(e1, e2, [0, E1], [0, E2]);
  return { ...r, V1: E1 * t * p.d, V2: E2 * (1 - t) * p.d, C, sigma: s, ust: -r.P1[1], alt: r.P2[1] };
}
