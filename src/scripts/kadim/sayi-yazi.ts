// Sayıları Türkçe yazıya çevirir (v0.30). Ondalık ayracı virgül, 60 tabanı gösteriminde virgül basamak ayracı olduğu için
// ikisi aynı satırda geçtiğinde ondalık değerin başına "≈" ya da birim konur.

const ust: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' };

/** 4,2×10⁻⁷ gibi; `anlam` anlamlı basamak sayısı. */
export function bilimsel(x: number, anlam = 2): string {
  if (x === 0) return '0';
  const isaret = x < 0 ? '−' : '';
  const e = Math.floor(Math.log10(Math.abs(x)));
  const m = Math.abs(x) / Math.pow(10, e);
  const yazi = m.toFixed(anlam - 1).replace('.', ',');
  return `${isaret}${yazi}×10${String(e).split('').map((c) => ust[c] ?? c).join('')}`;
}

/** Sabit ondalık, Türkçe ayraç: 1,41421296 */
export const sabit = (x: number, hane: number) => x.toFixed(hane).replace('.', ',');

/** 1/216000 gibi küçük sayılar için bilimsel, büyükler için sabit. */
export function akilli(x: number, hane = 8): string {
  const a = Math.abs(x);
  return a !== 0 && (a < 1e-4 || a >= 1e9) ? bilimsel(x, 3) : sabit(x, hane);
}
