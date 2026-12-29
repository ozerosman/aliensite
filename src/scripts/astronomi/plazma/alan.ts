// Güneş yüzeyindeki lekelerin manyetik alanı ve alan çizgileri. Uzunluk birimi Güneş yarıçapı.
// Her leke yüzeyin biraz altında duran bir kutup: B = Σ q r / r³. Akımsız (en düşük enerjili) alan.
export type V = [number, number, number];
/** yon: lekenin merkezden yönü (birim), q: işaretli akı, derin: yüzeyin altındaki derinlik */
export interface Leke { yon: V; q: number; derin: number }
export const R_KM = 695700, DUNYA_R = 6371 / R_KM, KAYNAK_R = 2.5, NOKTA = 144;

export const boy = (a: V) => Math.hypot(a[0], a[1], a[2]);
export const birim = (a: V): V => { const n = boy(a) || 1; return [a[0] / n, a[1] / n, a[2] / n]; };
export const nok = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const capraz = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Kutuplar [x,y,z,q]. Akı toplamı sıfır olsun diye artanın eşi Güneş'in öbür yüzünde duruyor. */
export function kutuplar(L: Leke[], arka: V): number[][] {
  const k = L.map((l) => { const r = 1 - l.derin; return [l.yon[0] * r, l.yon[1] * r, l.yon[2] * r, l.q]; });
  const net = L.reduce((t, l) => t + l.q, 0);
  if (Math.abs(net) > 1e-9) k.push([-arka[0] * 0.8, -arka[1] * 0.8, -arka[2] * 0.8, -net]);
  return k;
}
export function alan(K: number[][], x: number, y: number, z: number, c: V): V {
  let a = 0, b = 0, d = 0;
  for (const k of K) { const X = x - k[0], Y = y - k[1], Z = z - k[2], r2 = X * X + Y * Y + Z * Z, w = k[3] / (r2 * Math.sqrt(r2)); a += w * X; b += w * Y; d += w * Z; }
  c[0] = a; c[1] = b; c[2] = d; return c;
}
export interface Iz { son: number; tepe: number; uzun: number }
const A: V = [0, 0, 0];
/**
 * Yüzeydeki bir noktadan çizgiyi izler, NOKTA tane [x,y,z,s] yazar (s: yol boyu).
 * son: vardığı lekenin sırası, −1 uzaya açılıyor. tepe: en büyük yükseklik.
 */
export function izle(K: number[][], lekeSay: number, bas: V, s0: number, cikti: Float32Array, o: number): Iz {
  let [x, y, z] = bas, s = 0, tepe = 0, son = -2, n = 1;
  cikti[o] = x; cikti[o + 1] = y; cikti[o + 2] = z; cikti[o + 3] = 0;
  for (; n < NOKTA; n++) {
    let en = 9; for (const k of K) en = Math.min(en, Math.hypot(x - k[0], y - k[1], z - k[2]));
    const h = Math.min(0.045, Math.max(0.004, en * 0.11)); // kutba yakınken küçük adım
    alan(K, x, y, z, A); let m = (s0 * h) / 2 / (boy(A) || 1e-12);
    alan(K, x + A[0] * m, y + A[1] * m, z + A[2] * m, A); m = (s0 * h) / (boy(A) || 1e-12);
    const X = x + A[0] * m, Y = y + A[1] * m, Z = z + A[2] * m, r = Math.hypot(X, Y, Z);
    if (r < 1) { // yüzeye döndü: kesişme noktasında bitir
      const r0 = Math.hypot(x, y, z), t = Math.min(1, Math.max(0, (r0 - 1) / (r0 - r || 1))); x += (X - x) * t; y += (Y - y) * t; z += (Z - z) * t; s += h * t;
      let e = 9; for (let i = 0; i < lekeSay; i++) { const k = K[i], u = Math.hypot(x - k[0], y - k[1], z - k[2]); if (u < e && k[3] * s0 < 0) { e = u; son = i; } }
    } else { x = X; y = Y; z = Z; s += h; tepe = Math.max(tepe, r - 1); if (r > KAYNAK_R) son = -1; }
    const j = o + n * 4; cikti[j] = x; cikti[j + 1] = y; cikti[j + 2] = z; cikti[j + 3] = s;
    if (son !== -2) { n++; break; }
  }
  for (; n < NOKTA; n++) { const j = o + n * 4; cikti[j] = x; cikti[j + 1] = y; cikti[j + 2] = z; cikti[j + 3] = s; }
  return { son: son === -2 ? -1 : son, tepe, uzun: s };
}
/** Lekenin üstünde, kutuptan (egim, acı) yönünde çıkan çizginin yüzeyi deldiği nokta */
export function ayak(l: Leke, egim: number, aci: number): V {
  const u = l.yon, a = birim(capraz(Math.abs(u[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], u)), b = capraz(u, a), r = 1 - l.derin;
  const c = Math.cos(egim), s = Math.sin(egim), p = s * Math.cos(aci), q = s * Math.sin(aci);
  const d: V = [u[0] * c + a[0] * p + b[0] * q, u[1] * c + a[1] * p + b[1] * q, u[2] * c + a[2] * p + b[2] * q];
  const t = -r * c + Math.sqrt(r * r * c * c + 1 - r * r);
  return birim([u[0] * r + d[0] * t, u[1] * r + d[1] * t, u[2] * r + d[2] * t]).map((v) => v * 1.0002) as V;
}
