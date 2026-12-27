// PETEK HESABI (saf): alanı 1 olan düzgün çokgenle döşeme. Duvarı iki göz paylaşır.
export const BICIM = { ucgen: 3, kare: 4, altigen: 6 } as const;
export type Bicim = keyof typeof BICIM;
/** Alanı 1 olan düzgün n-genin çevresi: 2√(n tan(π/n)) */
export const cevre = (n: number) => 2 * Math.sqrt(n * Math.tan(Math.PI / n));
export type N2 = [number, number];
/** Merkeze yakından uzağa `adet` göz; her göz köşeleriyle. Birim: göz alanı 1. */
export function gozler(b: Bicim, adet: number): N2[][] {
  const n = BICIM[b], a = cevre(n) / n, L: { m: N2; k: N2[] }[] = [], R = 14;
  if (b === 'kare') for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) L.push({ m: [i * a, j * a], k: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [i * a + (x * a) / 2, j * a + (y * a) / 2]) });
  else if (b === 'altigen') for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) { const x = Math.sqrt(3) * a * (i + (j % 2 ? 0.5 : 0)), y = 1.5 * a * j; L.push({ m: [x, y], k: [0, 1, 2, 3, 4, 5].map((t) => [x + a * Math.cos(Math.PI / 6 + (t * Math.PI) / 3), y + a * Math.sin(Math.PI / 6 + (t * Math.PI) / 3)]) }); }
  else { const h = (a * Math.sqrt(3)) / 2; for (let j = -R; j <= R; j++) for (let i = -2 * R; i <= 2 * R; i++) { const x = (i * a) / 2, y = j * h, yuk = (((i + j) % 2) + 2) % 2 === 0; L.push({ m: [x, y + (yuk ? h * 0.33 : h * 0.67)], k: yuk ? [[x - a / 2, y], [x + a / 2, y], [x, y + h]] : [[x - a / 2, y + h], [x + a / 2, y + h], [x, y]] }); } }
  return L.sort((p, q) => Math.hypot(...p.m) - Math.hypot(...q.m)).slice(0, adet).map((x) => x.k);
}
/** Ortak duvarlar bir kez sayılarak toplam duvar uzunluğu */
export function duvar(g: N2[][]): number { const s = new Map<string, number>(), an = (p: N2) => `${Math.round(p[0] * 1e3)},${Math.round(p[1] * 1e3)}`; for (const k of g) k.forEach((p, i) => { const q = k[(i + 1) % k.length]; s.set([an(p), an(q)].sort().join('|'), Math.hypot(p[0] - q[0], p[1] - q[1])); }); return [...s.values()].reduce((a, b) => a + b, 0); }
/** Gidilen çiçeklerin rengini karıştırır (doğrusal ortalama) */
export const karistir = (r: string[]) => { if (!r.length) return '#e6c27a'; const t = [0, 0, 0]; for (const c of r) [1, 3, 5].forEach((i, k) => (t[k] += parseInt(c.slice(i, i + 2), 16) ** 2)); return `#${t.map((v) => Math.round(Math.sqrt(v / r.length)).toString(16).padStart(2, '0')).join('')}`; };
