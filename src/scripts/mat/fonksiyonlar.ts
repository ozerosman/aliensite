// Matematik motorunun tanıdığı fonksiyonlar ve sabitler.
// Yeni fonksiyon eklemek: FONKSIYONLAR tablosuna bir satır (ve istersen katex.ts'e yazılışı).
import * as L from './lineer.ts';

export type Deger = number | L.Vektor | L.Matris;

export const turu = (d: Deger): 'sayı' | 'vektör' | 'matris' =>
  typeof d === 'number' ? 'sayı' : Array.isArray(d[0]) ? 'matris' : 'vektör';

export interface FonksiyonTanim {
  /** Argüman sayısı: tek sayı ya da [en az, en çok] (en çok: Infinity olabilir). */
  arg: number | [number, number];
  /** true ise bütün argümanlar sayı olmalı. */
  sayi?: boolean;
  f: (...a: any[]) => Deger;
  /** Kısa Türkçe açıklama (yardım listeleri için). */
  aciklama: string;
}

/**
 * Gama fonksiyonu, Lanczos yaklaşımıyla (15 basamak civarı doğru).
 * Γ(n) = (n−1)! tam sayılarda; faktöriyeli tam sayı olmayanlara genişletir: 0.5! = Γ(1.5) = √π/2.
 */
export function gama(x: number): number {
  if (x < 0.5) return Math.PI / (Math.sin(Math.PI * x) * gama(1 - x)); // yansıma formülü
  const g = 7;
  const c = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059,
    12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7,
  ];
  x -= 1;
  let a = c[0];
  const t = x + g + 0.5;
  for (let i = 1; i < g + 2; i++) a += c[i] / (x + i);
  return Math.sqrt(2 * Math.PI) * t ** (x + 0.5) * Math.exp(-t) * a;
}

/**
 * Aritmetik-geometrik ortalama: a ile b'nin aritmetik ve geometrik ortalamasını alıp aynısını
 * tekrar et; iki dizi aynı sayıya çok hızlı yaklaşır (her adımda doğru basamak sayısı ikiye katlanır).
 * Tam eliptik integral bununla tek satır: K(k) = π / (2 · agm(1, √(1 − k²))).
 */
export function agm(a: number, b: number): number {
  if (!(a >= 0 && b >= 0)) return NaN;
  for (let i = 0; i < 60 && Math.abs(a - b) > 1e-15 * Math.max(a, b); i++) [a, b] = [(a + b) / 2, Math.sqrt(a * b)];
  return (a + b) / 2;
}

const tamsayiyaYuvarla = (x: number) => (Math.abs(x - Math.round(x)) < 1e-9 * Math.max(1, Math.abs(x)) ? Math.round(x) : x);
export const faktoriyel = (n: number) => (Number.isInteger(n) && n >= 0 && n < 171 ? tamsayiyaYuvarla(gama(n + 1)) : gama(n + 1));

const s1 = (f: (x: number) => number, aciklama: string): FonksiyonTanim => ({ arg: 1, sayi: true, f, aciklama });

export const FONKSIYONLAR: Record<string, FonksiyonTanim> = {
  sin: s1(Math.sin, 'sinüs (radyan)'),
  cos: s1(Math.cos, 'kosinüs (radyan)'),
  tan: s1(Math.tan, 'tanjant'),
  cot: s1((x) => 1 / Math.tan(x), 'kotanjant'),
  sec: s1((x) => 1 / Math.cos(x), 'sekant'),
  csc: s1((x) => 1 / Math.sin(x), 'kosekant'),
  asin: s1(Math.asin, 'ters sinüs (arcsin)'),
  acos: s1(Math.acos, 'ters kosinüs (arccos)'),
  atan: s1(Math.atan, 'ters tanjant (arctan)'),
  atan2: { arg: 2, sayi: true, f: Math.atan2, aciklama: 'atan2(y, x): (x, y) noktasının açısı, −π..π' },
  sinh: s1(Math.sinh, 'hiperbolik sinüs'),
  cosh: s1(Math.cosh, 'hiperbolik kosinüs'),
  tanh: s1(Math.tanh, 'hiperbolik tanjant'),
  asinh: s1(Math.asinh, 'ters hiperbolik sinüs'),
  acosh: s1(Math.acosh, 'ters hiperbolik kosinüs'),
  atanh: s1(Math.atanh, 'ters hiperbolik tanjant'),
  exp: s1(Math.exp, 'e üzeri x'),
  ln: s1(Math.log, 'doğal logaritma (e tabanında)'),
  log: {
    arg: [1, 2],
    sayi: true,
    f: (x: number, b?: number) => (b === undefined ? Math.log10(x) : Math.log(x) / Math.log(b)),
    aciklama: 'log(x): 10 tabanında; log(x, b): b tabanında',
  },
  sqrt: s1(Math.sqrt, 'karekök'),
  cbrt: s1(Math.cbrt, 'küpkök'),
  abs: {
    arg: 1,
    f: (x: Deger) => {
      if (typeof x === 'number') return Math.abs(x);
      if (turu(x) === 'vektör') return L.uzunluk(x as L.Vektor);
      return L.determinant(x as L.Matris);
    },
    aciklama: 'mutlak değer; vektörde uzunluk',
  },
  sign: s1(Math.sign, 'işaret: −1, 0 ya da 1'),
  floor: s1(Math.floor, 'aşağı yuvarlama'),
  ceil: s1(Math.ceil, 'yukarı yuvarlama'),
  round: s1(Math.round, 'en yakın tam sayıya yuvarlama'),
  mod: { arg: 2, sayi: true, f: (a: number, b: number) => ((a % b) + b) % b, aciklama: 'mod(a, b): a’nın b’ye bölümünden kalan' },
  min: { arg: [1, Infinity], sayi: true, f: Math.min, aciklama: 'en küçük' },
  max: { arg: [1, Infinity], sayi: true, f: Math.max, aciklama: 'en büyük' },
  hypot: { arg: [1, Infinity], sayi: true, f: Math.hypot, aciklama: '√(a² + b² + …)' },
  gamma: s1(gama, 'gama fonksiyonu Γ(x)'),
  agm: { arg: 2, sayi: true, f: agm, aciklama: 'agm(a, b): aritmetik-geometrik ortalama (eliptik integralde)' },
  // ---- Vektör ve matris ----
  dot: { arg: 2, f: L.nokta, aciklama: 'nokta çarpım a·b' },
  cross: { arg: 2, f: L.capraz, aciklama: 'vektörel çarpım a×b (3 boyut)' },
  norm: { arg: 1, f: L.uzunluk, aciklama: 'vektörün uzunluğu |a|' },
  unit: { arg: 1, f: L.birim, aciklama: 'aynı yönde birim vektör' },
  angle: { arg: 2, f: L.aci, aciklama: 'iki vektör arasındaki açı (radyan)' },
  det: { arg: 1, f: L.determinant, aciklama: 'determinant' },
  inv: { arg: 1, f: L.ters, aciklama: 'ters matris' },
  transpose: { arg: 1, f: L.devrik, aciklama: 'devrik (transpoz)' },
  trace: { arg: 1, f: L.iz, aciklama: 'iz (köşegen toplamı)' },
  eye: { arg: 1, sayi: true, f: L.birimMatris, aciklama: 'n×n birim matris' },
};

/** Sabitler. Değişken olarak aynı ad verilirse değişken öncelikli olur. */
export const SABITLER: Record<string, number> = {
  pi: Math.PI,
  π: Math.PI,
  e: Math.E,
  tau: 2 * Math.PI,
  τ: 2 * Math.PI,
  inf: Infinity,
  '∞': Infinity,
};
