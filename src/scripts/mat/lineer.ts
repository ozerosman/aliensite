// Vektör ve küçük matris işlemleri. Vektör: number[], matris: number[][] (satır satır).
// Matematik motoru ve 3B sahneler ortak kullanır. Boyut hataları Error fırlatır;
// motor bunları ifadedeki yerle birlikte MatHata'ya çevirir.

export type Vektor = number[];
export type Matris = number[][];

const ayniBoy = (a: Vektor, b: Vektor, ne: string) => {
  if (a.length !== b.length) throw new Error(`${ne} için vektörlerin boyu aynı olmalı (${a.length} ve ${b.length}).`);
};

export const topla = (a: Vektor, b: Vektor): Vektor => (ayniBoy(a, b, 'Toplama'), a.map((x, i) => x + b[i]));
export const cikar = (a: Vektor, b: Vektor): Vektor => (ayniBoy(a, b, 'Çıkarma'), a.map((x, i) => x - b[i]));
export const olcekle = (a: Vektor, k: number): Vektor => a.map((x) => x * k);

/** Nokta (iç) çarpım: a·b = Σ aᵢbᵢ */
export function nokta(a: Vektor, b: Vektor): number {
  ayniBoy(a, b, 'Nokta çarpım');
  return a.reduce((t, x, i) => t + x * b[i], 0);
}

/** Vektörel çarpım (sadece 3 boyutta): a×b, ikisine de dik, boyu |a||b|sin(açı). */
export function capraz(a: Vektor, b: Vektor): Vektor {
  if (a.length !== 3 || b.length !== 3) throw new Error('Vektörel çarpım sadece 3 boyutlu vektörler için tanımlı.');
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

/** Uzunluk (norm): |a| = √(a·a) */
export const uzunluk = (a: Vektor) => Math.sqrt(nokta(a, a));

/** Aynı yönde birim vektör: a / |a| */
export function birim(a: Vektor): Vektor {
  const u = uzunluk(a);
  if (u === 0) throw new Error('Sıfır vektörün yönü yok; birim vektörü tanımsız.');
  return olcekle(a, 1 / u);
}

/** İki vektör arasındaki açı (radyan). */
export const aci = (a: Vektor, b: Vektor) => Math.acos(Math.max(-1, Math.min(1, nokta(a, b) / (uzunluk(a) * uzunluk(b)))));

// ---------- Matrisler ----------

export const boyut = (m: Matris): [number, number] => [m.length, m[0]?.length ?? 0];
const boyutYaz = (m: Matris) => boyut(m).join('×');

export const birimMatris = (n: number): Matris => Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => +(i === j)));

/** Devrik (transpoz): satırlar sütun olur. */
export const devrik = (m: Matris): Matris => m[0].map((_, j) => m.map((s) => s[j]));

export function matrisTopla(a: Matris, b: Matris, isaret = 1): Matris {
  if (boyutYaz(a) !== boyutYaz(b)) throw new Error(`Matris boyutları aynı olmalı (${boyutYaz(a)} ve ${boyutYaz(b)}).`);
  return a.map((s, i) => s.map((x, j) => x + isaret * b[i][j]));
}

export const matrisOlcekle = (m: Matris, k: number): Matris => m.map((s) => s.map((x) => x * k));

/** Matris çarpımı: (A·B)ᵢⱼ = Σₖ Aᵢₖ Bₖⱼ. A'nın sütun sayısı B'nin satır sayısına eşit olmalı. */
export function matrisCarp(a: Matris, b: Matris): Matris {
  const [n, m] = boyut(a);
  const [m2, p] = boyut(b);
  if (m !== m2) throw new Error(`${boyutYaz(a)} ile ${boyutYaz(b)} matrisleri çarpılamaz: soldakinin sütun sayısı sağdakinin satır sayısına eşit olmalı.`);
  return Array.from({ length: n }, (_, i) => Array.from({ length: p }, (_, j) => a[i].reduce((t, x, k) => t + x * b[k][j], 0)));
}

/** Matris × vektör: vektör sütun gibi davranır. */
export function matrisVektor(a: Matris, v: Vektor): Vektor {
  if (boyut(a)[1] !== v.length) throw new Error(`${boyutYaz(a)} matris ${v.length} boyutlu vektörle çarpılamaz.`);
  return a.map((s) => nokta(s, v));
}

const kareMi = (m: Matris, ne: string) => {
  const [n, k] = boyut(m);
  if (n !== k) throw new Error(`${ne} sadece kare matris için tanımlı (bu matris ${n}×${k}).`);
  return n;
};

/** İz: köşegen elemanların toplamı. */
export const iz = (m: Matris) => (kareMi(m, 'İz'), m.reduce((t, s, i) => t + s[i], 0));

/**
 * Determinant, Gauss eleme ile: matrisi üst üçgen yap, köşegeni çarp.
 * Her satır değişimi işareti çevirir. Geometrik anlamı: matrisin alanı/hacmi kaç katına çıkardığı.
 */
export function determinant(m: Matris): number {
  const n = kareMi(m, 'Determinant');
  const a = m.map((s) => [...s]);
  let det = 1;
  for (let k = 0; k < n; k++) {
    let p = k; // en büyük mutlak değerli eleman pivot olsun (yuvarlama hatası azalır)
    for (let i = k + 1; i < n; i++) if (Math.abs(a[i][k]) > Math.abs(a[p][k])) p = i;
    if (a[p][k] === 0) return 0;
    if (p !== k) {
      [a[p], a[k]] = [a[k], a[p]];
      det = -det;
    }
    det *= a[k][k];
    for (let i = k + 1; i < n; i++) {
      const c = a[i][k] / a[k][k];
      for (let j = k; j < n; j++) a[i][j] -= c * a[k][j];
    }
  }
  return det;
}

/** Ters matris, Gauss–Jordan ile: [A | I] → [I | A⁻¹]. Determinant 0 ise tersi yok. */
export function ters(m: Matris): Matris {
  const n = kareMi(m, 'Ters matris');
  const a = m.map((s, i) => [...s, ...birimMatris(n)[i]]);
  for (let k = 0; k < n; k++) {
    let p = k;
    for (let i = k + 1; i < n; i++) if (Math.abs(a[i][k]) > Math.abs(a[p][k])) p = i;
    if (Math.abs(a[p][k]) < 1e-12) throw new Error('Bu matrisin tersi yok (determinantı 0).');
    [a[p], a[k]] = [a[k], a[p]];
    const pivot = a[k][k];
    for (let j = 0; j < 2 * n; j++) a[k][j] /= pivot;
    for (let i = 0; i < n; i++) {
      if (i === k) continue;
      const c = a[i][k];
      for (let j = 0; j < 2 * n; j++) a[i][j] -= c * a[k][j];
    }
  }
  return a.map((s) => s.slice(n));
}
