// TRANSMON HESABI (v0.48.0). Arayüzden bağımsız, testli (tests/transmon.test.ts).
//
// Birimler: enerjiler frekans olarak GHz (E/h), zaman µs, açısal frekans rad/µs (1 GHz ↔ 2π·10³ rad/µs).
// Bağıntılar Koch ve ark., Phys. Rev. A 76, 042319 (2007): E_C = e²/2C, E_J = ħ I_c/2e,
//   H = 4 E_C (n − n_g)² − E_J cos φ, yük tabanında: köşegen 4 E_C (n − n_g)², köşegen yanı −E_J/2.
import { rk4 } from '../sim/ode.ts';
import { H, hfKT as _hfKT } from './kubit-fizik.ts';

export const E = 1.602176634e-19; // temel yük (C)
export const HBAR = H / (2 * Math.PI);
export const PHI0 = H / (2 * E); // akı kuantumu (Wb)
export const GHZ = 2 * Math.PI * 1e3; // 1 GHz = 6283,19 rad/µs

/** Yükleme enerjisi E_C/h (GHz), C farad */
export const EC_GHz = (C: number): number => (E * E) / (2 * C) / H / 1e9;
/** Josephson enerjisi E_J/h (GHz): E_J = ħ I_c / 2e, I_c amper */
export const EJ_GHz = (Ic: number): number => (HBAR * Ic) / (2 * E) / H / 1e9;
/** Eklemin endüktansı L_J = ħ/(2e I_c) (henry) */
export const LJ = (Ic: number): number => HBAR / (2 * E * Ic);
/** LC rezonansı 1/(2π√(LC)) (GHz) */
export const lcGHz = (L: number, C: number): number => 1 / (2 * Math.PI * Math.sqrt(L * C)) / 1e9;
/** Plazma frekansı √(8 E_J E_C) (GHz); eklem küçük genlikte bir bobin gibi davranır, bu LC ile aynı sayı */
export const plazmaGHz = (EJ: number, EC: number): number => Math.sqrt(8 * EJ * EC);

// ------------------------------------------------------------------ köşegenleştirme (Jacobi)
/** Simetrik matrisin özdeğer ve özvektörleri (döngülü Jacobi). vektörler sütun sütun: v[k][i] = k. özvektörün i. bileşeni. */
export function jacobiOzdeger(A0: number[][]): { deger: number[]; vektor: number[][] } {
  const n = A0.length, A = A0.map((s) => [...s]), V: number[][] = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
  for (let tur = 0; tur < 60; tur++) {
    let dis = 0;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) dis += A[i][j] * A[i][j];
    if (dis < 1e-26) break;
    for (let p = 0; p < n - 1; p++) for (let q = p + 1; q < n; q++) {
      if (Math.abs(A[p][q]) < 1e-300) continue;
      const th = (A[q][q] - A[p][p]) / (2 * A[p][q]), t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < n; k++) { const akp = A[k][p], akq = A[k][q]; A[k][p] = c * akp - s * akq; A[k][q] = s * akp + c * akq; }
      for (let k = 0; k < n; k++) { const apk = A[p][k], aqk = A[q][k]; A[p][k] = c * apk - s * aqk; A[q][k] = s * apk + c * aqk; }
      for (let k = 0; k < n; k++) { const vkp = V[k][p], vkq = V[k][q]; V[k][p] = c * vkp - s * vkq; V[k][q] = s * vkp + c * vkq; }
    }
  }
  const idx = Array.from({ length: n }, (_, i) => i).sort((a, b) => A[a][a] - A[b][b]);
  return { deger: idx.map((i) => A[i][i]), vektor: idx.map((i) => V.map((s) => s[i])) };
}

export interface Seviyeler {
  /** E_m (GHz), taban durum 0 alınmış, artan sırada */
  E: number[];
  /** taban durumun mutlak enerjisi (GHz); yük dağınıklığı için */
  E0: number;
  /** yük tabanında özvektörler, uzunluk 2·Nc + 1 (n = −Nc … Nc) */
  vek: number[][];
  Nc: number;
}

/** Transmon'un ilk m seviyesi: yük tabanında köşegenleştirme */
export function transmonSeviyeleri(EJ: number, EC: number, ng = 0, Nc = 15, m = 8): Seviyeler {
  const N = 2 * Nc + 1, A = Array.from({ length: N }, () => new Array<number>(N).fill(0));
  for (let i = 0; i < N; i++) { const n = i - Nc; A[i][i] = 4 * EC * (n - ng) ** 2; if (i + 1 < N) A[i][i + 1] = A[i + 1][i] = -EJ / 2; }
  const { deger, vektor } = jacobiOzdeger(A);
  return { E: deger.slice(0, m).map((e) => e - deger[0]), E0: deger[0], vek: vektor.slice(0, m), Nc };
}

export const f01 = (s: Seviyeler): number => s.E[1] - s.E[0];
export const f12 = (s: Seviyeler): number => s.E[2] - s.E[1];
/** Anharmoniklik α = f12 − f01 (GHz, negatif) */
export const alfa = (s: Seviyeler): number => f12(s) - f01(s);
/** Kuram: f01 ≈ √(8 E_J E_C) − E_C, α ≈ −E_C */
export const f01Kuram = (EJ: number, EC: number): number => Math.sqrt(8 * EJ * EC) - EC;

/** Yük operatörü n̂'nin matris elemanı ⟨m|n̂|k⟩ */
export function nElemani(s: Seviyeler, m: number, k: number): number {
  let t = 0;
  for (let i = 0; i < s.vek[m].length; i++) t += (i - s.Nc) * s.vek[m][i] * s.vek[k][i];
  return t;
}
/** Sürücü bağlaşımları g_m = |⟨m+1|n̂|m⟩| / |⟨1|n̂|0⟩|. Harmonik osilatörde √(m+1). */
export function baglasim(s: Seviyeler): number[] {
  const r = Math.abs(nElemani(s, 1, 0));
  return Array.from({ length: s.E.length - 1 }, (_, m) => Math.abs(nElemani(s, m + 1, m)) / r);
}

/** Seviyenin yük dağınıklığı: n_g = 0 ile n_g = ½ arasındaki enerji farkı (GHz). Koch eşitlik (2.5) ile karşılaştırılır. */
export function yukDagilimi(EJ: number, EC: number, m: number): number {
  const a = transmonSeviyeleri(EJ, EC, 0, 15, m + 1), b = transmonSeviyeleri(EJ, EC, 0.5, 15, m + 1);
  return Math.abs(b.E[m] + b.E0 - (a.E[m] + a.E0));
}
/** Koch 2007, eş. (2.5): ε_m ≈ (−1)^m E_C 2^(4m+5)/m! √(2/π) (E_J/2E_C)^(m/2+3/4) e^(−√(8E_J/E_C)) */
export function yukDagilimiKoch(EJ: number, EC: number, m: number): number {
  let f = 1; for (let k = 2; k <= m; k++) f *= k;
  return EC * 2 ** (4 * m + 5) / f * Math.sqrt(2 / Math.PI) * (EJ / (2 * EC)) ** (m / 2 + 0.75) * Math.exp(-Math.sqrt((8 * EJ) / EC));
}

/** Seviyenin φ uzayındaki dalga fonksiyonu (gerçek, işareti sabit): çift paritede cos, tek paritede sin toplamı */
export function psiPhi(s: Seviyeler, m: number, phi: number): number {
  let t = 0;
  const tek = m % 2 === 1;
  for (let i = 0; i < s.vek[m].length; i++) { const n = i - s.Nc; t += s.vek[m][i] * (tek ? Math.sin(n * phi) : Math.cos(n * phi)); }
  return t;
}

// ------------------------------------------------------------------ çok seviyeli sürüş
export interface SurusModeli {
  /** E_m (GHz), taban durumdan */
  E: number[];
  /** g_m bağlaşımları, uzunluk E.length − 1 */
  g: number[];
}
export const transmonModeli = (s: Seviyeler, M = s.E.length): SurusModeli => ({ E: s.E.slice(0, M), g: baglasim(s).slice(0, M - 1) });
/** LC: eşit basamaklı merdiven, g_m = √(m+1) */
export const lcModeli = (fGHz: number, M: number): SurusModeli => ({ E: Array.from({ length: M }, (_, m) => m * fGHz), g: Array.from({ length: M - 1 }, (_, m) => Math.sqrt(m + 1)) });

export type Zarf = (t: number) => number;
/** Dikdörtgen darbe: Ω(t) = Ω₀, süre T (µs) boyunca. Alan = Ω₀ T. */
export const dikdortgen = (Om: number, T: number): Zarf => (t) => (t >= 0 && t <= T ? Om : 0);
/** Gauss darbe: süre T boyunca kesilmiş, σ = T/4, alanı (∫Ω dt) = aci olacak biçimde ölçeklenmiş. Aci: dönme açısı (π gibi). */
export function gauss(aci: number, T: number): Zarf {
  const sg = T / 4, c = T / 2;
  // ∫₀ᵀ e^(−(t−c)²/2σ²) dt, sayısal
  let a = 0; const n = 400; for (let k = 0; k < n; k++) { const t = ((k + 0.5) * T) / n; a += Math.exp(-((t - c) ** 2) / (2 * sg * sg)) * (T / n); }
  const A = aci / a;
  return (t) => (t >= 0 && t <= T ? A * Math.exp(-((t - c) ** 2) / (2 * sg * sg)) : 0);
}

/** Sürücü fd (GHz) ile dönen çerçevede Schrödinger denklemi (dönen dalga yaklaşımı). Dönen: seviyelerin nüfusları. */
export function surusNufusu(model: SurusModeli, fd: number, zarf: Zarf, T: number, { adimIs = 0.08 }: { adimIs?: number } = {}): number[][] {
  const M = model.E.length, dl = model.E.map((e, m) => GHZ * (e - m * fd));
  const hiz = Math.max(...dl.map(Math.abs), 1) + 1;
  const n = Math.max(200, Math.ceil((T * hiz) / adimIs)), h = T / n;
  let y: number[] = new Array(2 * M).fill(0); y[0] = 1; // c_m = y[m] + i y[M+m]
  const f = (t: number, u: number[]): number[] => {
    const om = zarf(t), d = new Array<number>(2 * M).fill(0);
    for (let m = 0; m < M; m++) {
      let hr = dl[m] * u[m], hi = dl[m] * u[M + m];
      if (m > 0) { const c = (om * model.g[m - 1]) / 2; hr += c * u[m - 1]; hi += c * u[M + m - 1]; }
      if (m < M - 1) { const c = (om * model.g[m]) / 2; hr += c * u[m + 1]; hi += c * u[M + m + 1]; }
      d[m] = hi; d[M + m] = -hr; // c' = −i H c
    }
    return d;
  };
  const iz: number[][] = [];
  const pop = (u: number[]) => Array.from({ length: M }, (_, m) => u[m] * u[m] + u[M + m] * u[M + m]);
  const kayit = Math.max(1, Math.floor(n / 120));
  for (let k = 0; k < n; k++) { if (k % kayit === 0) iz.push(pop(y)); y = rk4(f, k * h, y, h); }
  iz.push(pop(y));
  return iz;
}
/** Sürüşün son nüfusları */
export const sonNufus = (iz: number[][]): number[] => iz[iz.length - 1];

/** Poisson dağılımı (LC'nin tutarlı durumu): P_m = e^(−n̄) n̄^m / m!, M terim */
export function poisson(nbar: number, M: number): number[] {
  const p = [Math.exp(-nbar)];
  for (let m = 1; m < M; m++) p.push((p[m - 1] * nbar) / m);
  return p;
}
/** LC'de rezonant sürüşün ortalama basamak sayısı: n̄ = (∫Ω dt / 2)² */
export const lcOrtalamaBasamak = (alan: number): number => (alan / 2) ** 2;

/**
 * Darbeyi kısaltınca |2⟩'ye kaçak. Aci (π) sabit tutulur, süre T değişir (Ω ∝ 1/T).
 * Döndürür: T için |2⟩ ve daha yukarıdakilerin toplam nüfusu, ve |1⟩ nüfusu.
 */
export function kacak(model: SurusModeli, fd: number, T: number, aci: number, zarfTuru: 'gauss' | 'dikdortgen' = 'gauss'): { kacak: number; p1: number; p0: number } {
  const zarf = zarfTuru === 'gauss' ? gauss(aci, T) : dikdortgen(aci / T, T);
  const son = sonNufus(surusNufusu(model, fd, zarf, T));
  return { kacak: son.slice(2).reduce((a, b) => a + b, 0), p1: son[1], p0: son[0] };
}

/** Darbenin bant genişliği (kabaca): Δf ≈ 1/T. T µs ise Δf GHz = 1/(1000·T). |α| ile karşılaştırılır. */
export const bantGenisligiGHz = (T_us: number): number => 1 / (1e3 * T_us);

// ------------------------------------------------------------------ sıcaklık, termal foton
/** LC'de ortalama termal foton sayısı n̄ = 1/(e^(hf/kT) − 1) */
export const termalFoton = (fGHz: number, T: number): number => 1 / Math.expm1(_hfKT(fGHz, T));
