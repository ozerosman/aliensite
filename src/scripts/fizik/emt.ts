// EMT-1 (v0.22.0), saf hesap: sonlu çizgi yükü, düzgün yüklü disk, dolu düzgün yüklü küre. SI birimleri. Testler: tests/emt.test.ts
// Her şekil bir öncekinden yapılır: çizgi noktalardan, disk halkalardan, küre disklerden.
export type V3 = [number, number, number];
export const K = 8.9875517923e9;
export const EPS0 = 1 / (4 * Math.PI * K);
/** Yarı uzunluk / yarıçap: 10 cm */
export const A = 0.1;
export type Konu = 'cizgi' | 'disk' | 'kure';

export interface Parca { /** Şekil üstündeki yeri: çizgide x, diskte halka yarıçapı, kürede diskin z'si */ yer: number; q: number; dE: V3 }

// ---------- Kapalı formüller ----------
/** x ekseninde −a..a arasındaki çizgi; P = (x, 0, z). */
export function cizgiE(Q: number, a: number, x: number, z: number): V3 {
  const l = Q / (2 * a), r1 = Math.hypot(a - x, z), r2 = Math.hypot(a + x, z);
  const Ex = K * l * (1 / r1 - 1 / r2);
  // (a−x)/r1 + (a+x)/r2, z → 0'da çizginin uzantısı üstünde birbirini götürür; z ile bölmek orada sayısal gürültü verir
  const Ez = Math.abs(z) < 1e-12 ? 0 : ((K * l) / z) * ((a - x) / r1 + (a + x) / r2);
  return [Ex, 0, Ez];
}
/** Disk xy düzleminde, P eksende z'de. */
export const diskE = (Q: number, R: number, z: number) => (z === 0 ? 0 : ((2 * K * Q) / (R * R)) * (Math.sign(z) - z / Math.hypot(z, R)));
/** Yarıçapı s olan halka, P eksende. */
export const halkaE = (q: number, s: number, z: number) => (K * q * z) / Math.hypot(s, z) ** 3;
export const kureE = (Q: number, R: number, r: number) => (r < R ? (K * Q * r) / R ** 3 : (K * Q) / (r * r));

export function tamE(konu: Konu, Q: number, r: number, x = 0): V3 {
  return konu === 'cizgi' ? cizgiE(Q, A, x, r) : [0, 0, konu === 'disk' ? diskE(Q, A, r) : kureE(Q, A, r)];
}

// ---------- Parçalara bölme ----------
export function parcala(konu: Konu, Q: number, n: number, r: number, x = 0): Parca[] {
  return Array.from({ length: n }, (_, i) => {
    if (konu === 'cizgi') {
      const s = -A + ((2 * A) / n) * (i + 0.5), q = Q / n, d = Math.hypot(x - s, r) ** 3 || Infinity;
      return { yer: s, q, dE: [(K * q * (x - s)) / d, 0, (K * q * r) / d] as V3 };
    }
    if (konu === 'disk') { // eşit genişlikte halkalar: σ·2πs·ds
      const ds = A / n, s = ds * (i + 0.5), q = (Q * 2 * s * ds) / (A * A);
      return { yer: s, q, dE: [0, 0, halkaE(q, s, r)] as V3 };
    }
    // eşit kalınlıkta diskler: yarıçap √(R² − z'²)
    const dz = (2 * A) / n, z = -A + dz * (i + 0.5), b2 = A * A - z * z, q = (Q * 3 * b2 * dz) / (4 * A ** 3);
    // P bu dilimin içindeyse dilimi P'nin altı ve üstü diye ikiye ayır: diskin alanı yüzeyden geçerken yön değiştirir, tek disk saymak burada kaba kalır
    const alt = r - (z - dz / 2), pay = alt / dz;
    if (pay > 0 && pay < 1) return { yer: z, q, dE: [0, 0, diskE(q * pay, Math.sqrt(b2), alt / 2) + diskE(q * (1 - pay), Math.sqrt(b2), (alt - dz) / 2)] as V3 };
    return { yer: z, q, dE: [0, 0, diskE(q, Math.sqrt(b2), r - z)] as V3 };
  });
}
export const topla = (p: Parca[]): V3 => p.reduce<V3>((t, x) => [t[0] + x.dE[0], t[1] + x.dE[1], t[2] + x.dE[2]], [0, 0, 0]);
/** Parçanın içindeki bütün küçük yüklerin itişlerinin, yönlerine bakılmadan toplanmış büyüklüğü (∫ k|dq|/d²). |E| buna bölününce itişlerin ne kadarının sağ kaldığı çıkar. */
export function itis(konu: Konu, p: Parca, r: number): number {
  if (konu === 'cizgi') return boy(p.dE);
  if (konu === 'disk') return (K * Math.abs(p.q)) / (p.yer ** 2 + r * r);
  const b2 = A * A - p.yer ** 2, h2 = Math.max((r - p.yer) ** 2, 1e-12);
  return ((K * Math.abs(p.q)) / b2) * Math.log(1 + b2 / h2);
}
export const hizalanma = (konu: Konu, p: Parca[], r: number) => boy(topla(p)) / p.reduce((t, x) => t + itis(konu, x, r), 0);
export const boy = (v: V3) => Math.hypot(...v);

// ---------- Limitler ----------
export interface Limit { ad: string; tex: string; E(Q: number, r: number): number; /** Bu limitin iyi olduğu bölge */ yer: 'yakin' | 'uzak' }
export const LIMITLER: Record<Konu, Limit[]> = {
  cizgi: [
    { ad: 'sonsuz tel', tex: '\\frac{2k\\lambda}{r}', E: (Q, r) => (K * Math.abs(Q)) / (A * r), yer: 'yakin' },
    { ad: 'nokta yük', tex: '\\frac{kQ}{r^2}', E: (Q, r) => (K * Math.abs(Q)) / (r * r), yer: 'uzak' },
  ],
  disk: [
    { ad: 'sonsuz düzlem', tex: '\\frac{\\sigma}{2\\varepsilon_0}', E: (Q) => (2 * K * Math.abs(Q)) / (A * A), yer: 'yakin' },
    { ad: 'nokta yük', tex: '\\frac{kQ}{r^2}', E: (Q, r) => (K * Math.abs(Q)) / (r * r), yer: 'uzak' },
  ],
  kure: [
    { ad: 'içeride', tex: '\\frac{kQr}{R^3}', E: (Q, r) => (K * Math.abs(Q) * r) / A ** 3, yer: 'yakin' },
    { ad: 'nokta yük', tex: '\\frac{kQ}{r^2}', E: (Q, r) => (K * Math.abs(Q)) / (r * r), yer: 'uzak' },
  ],
};

// ---------- Alanın her yerdeki değeri (alan çizgileri için), (ρ, z) yarı düzlemi ----------
/** Tam eliptik integraller K(m), E(m): aritmetik-geometrik ortalama. */
export function eliptik(m: number): [number, number] {
  let a = 1, g = Math.sqrt(1 - m), c2 = m, t = 0.5, s = 0.5 * m;
  for (let i = 0; i < 40 && Math.abs(c2) > 1e-16; i++) { const an = (a + g) / 2, c = (a - g) / 2; g = Math.sqrt(a * g); a = an; t *= 2; c2 = c * c; s += t * c2; }
  const Kt = Math.PI / (2 * a);
  return [Kt, Kt * (1 - s)];
}
/** Halkanın eksen dışındaki alanı: [Eρ, Ez] */
export function halkaAlan(q: number, s: number, rho: number, z: number): [number, number] {
  if (rho < 1e-9) return [0, halkaE(q, s, z)];
  const al = (s - rho) ** 2 + z * z, be = Math.sqrt((s + rho) ** 2 + z * z), [Kt, Et] = eliptik(1 - al / (be * be));
  return [((K * q) / (Math.PI * rho * be)) * (Kt - ((s * s - rho * rho + z * z) / al) * Et), ((2 * K * q * z) / (Math.PI * al * be)) * Et];
}
const HALKA = 48;
/** cizgi: u = x (eksen boyunca), v = dik uzaklık. disk, küre: u = ρ, v = z. */
export function alan2(konu: Konu, Q: number, u: number, v: number): [number, number] {
  if (konu === 'cizgi') { const e = cizgiE(Q, A, u, v); return [e[0], e[2]]; }
  if (konu === 'kure') { const r = Math.hypot(u, v); if (r < 1e-12) return [0, 0]; const e = kureE(Q, A, r) / r; return [e * u, e * v]; }
  let a = 0, b = 0;
  for (let i = 0; i < HALKA; i++) { const s = (A / HALKA) * (i + 0.5), h = halkaAlan((Q * 2 * s) / (A * HALKA), s, u, v); a += h[0]; b += h[1]; }
  return [a, b];
}
/** (u, v)'den başlayıp alan boyunca `uz` uzaklığına kadar izler (RK4, eşit yay adımı). Hep dışarı doğru: yükün işareti yalnız okun yönünü değiştirir. */
export function alanCizgisi(konu: Konu, u: number, v: number, uz: number, adim = A / 14): [number, number][] {
  const yon = (a: number, b: number): [number, number] => { const e = alan2(konu, 1e-9, a, b), l = Math.hypot(...e) || 1; return [e[0] / l, e[1] / l]; };
  const n: [number, number][] = [[u, v]];
  for (let i = 0; i < 900 && Math.hypot(u, v) < uz; i++) {
    const h = adim * Math.min(3, 0.5 + Math.hypot(u, v) / A);
    const k1 = yon(u, v), k2 = yon(u + (h / 2) * k1[0], v + (h / 2) * k1[1]), k3 = yon(u + (h / 2) * k2[0], v + (h / 2) * k2[1]), k4 = yon(u + h * k3[0], v + h * k3[1]);
    u += (h / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
    v += (h / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
    n.push([u, v]);
  }
  return n;
}
/** Çizgi başlangıçları: her biri eşit yük payından çıkar; n, |Q| ile orantılı seçilir. Yalnız v > 0 yarısı. */
export function baslangiclar(konu: Konu, n: number): [number, number][] {
  if (konu === 'cizgi') return Array.from({ length: n }, (_, i) => [-A + (2 * A * (i + 0.5)) / n, A * 0.03]);
  if (konu === 'disk') return Array.from({ length: n }, (_, i) => [A * Math.sqrt((i + 0.5) / n), A * 0.02]);
  return Array.from({ length: n }, (_, i) => { const t = Math.acos(1 - (2 * (i + 0.5)) / n); const r = A * Math.cbrt(((i * 7) % n + 0.5) / n); return [r * Math.sin(t), r * Math.cos(t)]; });
}
