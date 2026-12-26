// Küçük yoğun matrisler (satır dizileri) ve LQR için Riccati çözücü. Boyutlar 1–6 olduğundan sade yazıldı.
export type M = number[][];

export const sifir = (n: number, m = n): M => Array.from({ length: n }, () => new Array(m).fill(0));
export const birim = (n: number): M => sifir(n).map((r, i) => ((r[i] = 1), r));
export const devrik = (a: M): M => a[0].map((_, j) => a.map((r) => r[j]));
export const topla = (a: M, b: M, k = 1): M => a.map((r, i) => r.map((v, j) => v + k * b[i][j]));
export const carp = (a: M, b: M): M => a.map((r) => b[0].map((_, j) => r.reduce((s, v, k) => s + v * b[k][j], 0)));
export const olcekle = (a: M, k: number): M => a.map((r) => r.map((v) => v * k));

/** Gauss–Jordan ile ters (kısmi pivot). Tekil matriste hata fırlatır. */
export function ters(a: M): M {
  const n = a.length;
  const b = a.map((r, i) => [...r, ...birim(n)[i]]);
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let k = i + 1; k < n; k++) if (Math.abs(b[k][i]) > Math.abs(b[p][i])) p = k;
    if (Math.abs(b[p][i]) < 1e-14) throw new Error('matris tekil');
    [b[i], b[p]] = [b[p], b[i]];
    const d = b[i][i];
    for (let j = 0; j < 2 * n; j++) b[i][j] /= d;
    for (let k = 0; k < n; k++) {
      if (k === i) continue;
      const f = b[k][i];
      if (f !== 0) for (let j = 0; j < 2 * n; j++) b[k][j] -= f * b[i][j];
    }
  }
  return b.map((r) => r.slice(n));
}

export interface LqrSonuc {
  K: M;
  P: M;
  /** Riccati kalıntısının en büyük elemanı (≈0 olmalı). */
  kalinti: number;
}

const fro = (a: M) => Math.sqrt(a.reduce((s, r) => s + r.reduce((q, v) => q + v * v, 0), 0));

/**
 * Sürekli zamanlı LQR: x' = A x + B u, J = ∫ xᵀQx + uᵀRu dt → u = −K x, K = R⁻¹ Bᵀ P.
 * P, cebirsel Riccati denkleminin  AᵀP + PA − P B R⁻¹ Bᵀ P + Q = 0  çözümüdür.
 * Çözüm: Hamilton matrisi H = [[A, −S], [−Q, −Aᵀ]] (S = B R⁻¹ Bᵀ) için matris işaret fonksiyonu Newton yinelemesiyle
 * bulunur (Z ← ½(cZ + (cZ)⁻¹), her adım ikinci dereceden yakınsar); sonra kararlı alt uzaydan P çıkar.
 */
export function lqr(A: M, B: M, Q: M, R: M): LqrSonuc {
  const n = A.length;
  const At = devrik(A);
  const S = carp(carp(B, ters(R)), devrik(B));
  let Z: M = sifir(2 * n);
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      Z[i][j] = A[i][j];
      Z[i][n + j] = -S[i][j];
      Z[n + i][j] = -Q[i][j];
      Z[n + i][n + j] = -At[i][j];
    }
  for (let it = 0; it < 80; it++) {
    const Zi = ters(Z);
    const c = Math.sqrt(fro(Zi) / fro(Z));
    const Zn = topla(olcekle(Z, c / 2), olcekle(Zi, 1 / (2 * c)));
    const fark = fro(topla(Zn, Z, -1)) / fro(Zn);
    Z = Zn;
    if (fark < 1e-13) break;
  }
  // [W12; W22 + I] P = −[W11 + I; W21]
  const Mx: M = [];
  const Nx: M = [];
  for (let i = 0; i < 2 * n; i++) {
    Mx.push(Array.from({ length: n }, (_, j) => Z[i][n + j] + (i >= n && i - n === j ? 1 : 0)));
    Nx.push(Array.from({ length: n }, (_, j) => -(Z[i][j] + (i < n && i === j ? 1 : 0))));
  }
  const Mt = devrik(Mx);
  let P = carp(ters(carp(Mt, Mx)), carp(Mt, Nx));
  P = P.map((r, i) => r.map((v, j) => 0.5 * (v + P[j][i])));
  const Pn = carp(carp(P, S), P);
  const res = topla(topla(carp(At, P), carp(P, A)), topla(Q, Pn, -1));
  const kalinti = Math.max(...res.flat().map(Math.abs));
  const K = carp(carp(ters(R), devrik(B)), P);
  return { K, P, kalinti };
}
