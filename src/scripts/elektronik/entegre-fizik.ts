// Üç parçanın en alt katında ortak olan kavşak fiziği (DOM'suz, testli). Sahne: gorev/kavsak.ts.
export const VT = 0.02585; // kT/q, 300 K (V)
export const PHI0 = 0.75; // V, silisiyum emitör–taban kavşağı için tipik engel (yaklaşık, çizim için)

/** Emitör–taban engeli: Φb = Φ0 − Vbe (V); engel çökünce 0. */
export const engel = (vbe: number) => Math.max(0, PHI0 - vbe);

/**
 * Kuyruk akımını paylaşan iki emitör: her kuyruk elektronu için iki geçiş zamanı yarışır.
 * Zamanlar üsteldir, hızları exp(±Vd/2VT) ile orantılı (Q1'de Vbe Vd/2 fazla, Q2'de Vd/2 eksik). Kazanan elektronu alır.
 * u1, u2 ∈ [0,1) düzgün rastgele sayılar. Uzun vadede Q1'in payı 1/(1 + e^(−Vd/VT)) olur: bu burada yazılı değil, yarıştan çıkar.
 */
export function yaris(Vd: number, u1: number, u2: number): 1 | 2 {
  const T1 = -Math.log(1 - u1) / Math.exp(Vd / (2 * VT));
  const T2 = -Math.log(1 - u2) / Math.exp(-Vd / (2 * VT));
  return T1 < T2 ? 1 : 2;
}

/** Tek kavşakta geçiş hızı (olay/s): deneme sayısı K ile Boltzmann çarpanı exp(−Φb/kT); dış devre üst sınırı. K sahnede seyreltilmiştir. */
export function gecisHizi(Vbe: number, K = 2.5e5, sinir = Infinity): number {
  return Math.min(sinir, K * Math.exp(-engel(Vbe) / VT));
}

/** Emitördeki bir elektronun ısıl enerjisi (eV): Boltzmann, ε = −kT ln U. */
export const isilEnerji = (u: number) => -VT * Math.log(1 - u);

/** Poisson çekimi; rnd düzgün [0,1) üretici. Büyük ortalamada normal yaklaşımı (Knuth küçük ortalamada). */
export function poisson(l: number, rnd: () => number): number {
  if (l <= 0) return 0;
  if (l > 30) return Math.max(0, Math.round(l + Math.sqrt(l) * (rnd() + rnd() + rnd() + rnd() - 2) * 1.7320508));
  const L = Math.exp(-l);
  let k = 0, p = 1;
  do { k++; p *= rnd(); } while (p > L);
  return k - 1;
}
