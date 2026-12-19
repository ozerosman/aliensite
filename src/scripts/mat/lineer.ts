// Vektör ve küçük matris işlemleri. Vektör: number[], matris: number[][] (satır satır).
// Matematik motoru ve 3B sahneler ortak kullanır. Boyut hataları Error fırlatır;
// motor bunları ifadedeki yerle birlikte MatHata'ya çevirir.

import type { K } from './karmasik.ts';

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


export interface TersSonuc {
  /** [A | I] */
  baslangic: Matris;
  /** Her satır işlemi ayrı adım; `matris` işlemden sonraki [sol | sağ]. */
  adimlar: EmeAdim[];
  /** Son hali: tersi varsa [I | A⁻¹]. */
  son: Matris;
  pivotlar: number[];
  tekil: boolean;
  /** Tekilse: pivot bulunamayan ilk sütun (0'dan). */
  tekilSutun?: number;
  /** Tersi varsa A⁻¹ (son matrisin sağ yarısı). */
  ters?: Matris;
}

/**
 * Ters matris, Gauss–Jordan ile adım adım: [A | I] → [I | A⁻¹]. Her satır işlemi ayrı adım ve onu yapan
 * matris E ile birlikte; bütün E'lerin çarpımı A⁻¹'dir. Pivot bulunamazsa (det = 0) o sütunda durur.
 */
export function tersAdimlari(A: Matris): TersSonuc {
  const n = kareMi(A, 'Ters matris');
  const I = birimMatris(n);
  const M: Matris = A.map((s, i) => [...s, ...I[i]]);
  const g = gaussJordan(M, n, n, true);
  const tekil = g.pivotlar.length < n;
  return {
    baslangic: g.baslangic,
    adimlar: g.adimlar,
    son: M,
    pivotlar: g.pivotlar,
    tekil,
    tekilSutun: tekil ? g.eksikSutun : undefined,
    ters: tekil ? undefined : M.map((s) => s.slice(n)),
  };
}

// ---------- Özdeğer, rank, çekirdek, eliminasyon ----------
// Matris aracı (2×2 ve 3×3) için. Özdeğerler karakteristik polinomun köklerinden: 2. ve 3. derecede
// kapalı formül (3. derecede Cardano, üç gerçek kök varsa trigonometrik), sonra Newton ile cilalama.
// Karmaşık özdeğerler K ({ re, im }) olarak döner; özvektör sadece gerçek özdeğerler için aranır.

const olcekBul = (m: Matris) => Math.max(1, ...m.flat().map(Math.abs));

/**
 * Karakteristik polinom det(λI − A) = λⁿ + c₁λⁿ⁻¹ + … + cₙ, Faddeev–LeVerrier ile.
 * Dönüş: [1, c₁, …, cₙ]. M₁ = I, c_k = −iz(A·M_k)/k, M_{k+1} = A·M_k + c_k·I.
 */
export function karakteristik(m: Matris): number[] {
  const n = kareMi(m, 'Karakteristik polinom');
  const c = [1];
  let M: Matris = birimMatris(n);
  for (let k = 1; k <= n; k++) {
    c.push(-iz(matrisCarp(m, M)) / k);
    if (k < n) M = matrisTopla(matrisCarp(m, M), matrisOlcekle(birimMatris(n), c[k]));
  }
  return c;
}

/** Baş katsayısı 1 olan, derecesi 1–3 polinomun kökleri: [1, c₁, …, cₙ] → n kök (katlılık kadar tekrarlı). */
export function polinomKokleri(c: number[]): K[] {
  const n = c.length - 1;
  const gercek = (x: number): K => ({ re: x, im: 0 });
  const olcek = Math.max(1, ...c.slice(1).map((v, i) => Math.abs(v) ** (1 / (i + 1))));
  const temiz = (r: K[]): K[] => r.map((z) => (Math.abs(z.im) < 1e-10 * olcek ? gercek(z.re) : z));
  const deger = (x: number) => c.reduce((t, a) => t * x + a, 0);
  const turev = (x: number) => c.slice(0, -1).reduce((t, a, i) => t * x + a * (n - i), 0);
  const cila = (x: number) => {
    for (let i = 0; i < 3; i++) {
      const d = turev(x);
      if (Math.abs(d) < 1e-6 * olcek ** (n - 1)) break;
      x -= deger(x) / d;
    }
    return x;
  };
  if (n === 1) return [gercek(-c[1])];
  if (n === 2) {
    const [, b, k] = c;
    const D = b * b - 4 * k;
    const tol = 1e-12 * Math.max(1, b * b, Math.abs(k));
    if (D > tol) {
      const r = Math.sqrt(D);
      const q = -0.5 * (b + Math.sign(b || 1) * r); // yuvarlama hatası için kararlı biçim
      const x1 = q;
      const x2 = q === 0 ? 0 : k / q;
      return [gercek(x1), gercek(x2)].sort((u, v) => v.re - u.re);
    }
    if (D >= -tol) return [gercek(-b / 2), gercek(-b / 2)];
    const r = Math.sqrt(-D) / 2;
    return temiz([{ re: -b / 2, im: r }, { re: -b / 2, im: -r }]);
  }
  if (n === 3) {
    const [, a, b, k] = c;
    // λ = t − a/3: t³ + p t + q = 0
    const p = b - (a * a) / 3;
    const q = (2 * a ** 3) / 27 - (a * b) / 3 + k;
    const sh = -a / 3;
    const D = (q / 2) ** 2 + (p / 3) ** 3;
    const tol = 1e-12 * olcek ** 6;
    let t: K[];
    if (D > tol) {
      const s = Math.sqrt(D);
      const u = Math.cbrt(-q / 2 + s);
      const v = Math.cbrt(-q / 2 - s);
      t = [{ re: u + v, im: 0 }, { re: -(u + v) / 2, im: (Math.sqrt(3) / 2) * (u - v) }, { re: -(u + v) / 2, im: -(Math.sqrt(3) / 2) * (u - v) }];
    } else if (D >= -tol) {
      if (Math.abs(p) < 1e-9 * olcek ** 2 && Math.abs(q) < 1e-9 * olcek ** 3) t = [gercek(0), gercek(0), gercek(0)];
      else t = [gercek((3 * q) / p), gercek((-3 * q) / (2 * p)), gercek((-3 * q) / (2 * p))];
    } else {
      const r = 2 * Math.sqrt(-p / 3);
      const th = Math.acos(Math.max(-1, Math.min(1, ((3 * q) / (2 * p)) * Math.sqrt(-3 / p)))) / 3;
      t = [0, 1, 2].map((j) => gercek(r * Math.cos(th - (2 * Math.PI * j) / 3)));
    }
    const kokler = t.map((z) => ({ re: z.re + sh, im: z.im }));
    // Üç farklı gerçek kök: Newton ile cilala (katlı köklerde türev küçük, cila kendiliğinden atlanır)
    const gercekler = kokler.every((z) => z.im === 0);
    const sonuc = gercekler ? kokler.map((z) => gercek(cila(z.re))) : kokler;
    return temiz(sonuc).sort((u, v) => v.re - u.re || v.im - u.im);
  }
  throw new Error('Özdeğer şimdilik en çok 3×3 matris için.');
}

/** Özdeğerler (katlılık kadar tekrarlı), karmaşık olabilir. */
export const ozdegerler = (m: Matris): K[] => (kareMi(m, 'Özdeğer'), polinomKokleri(karakteristik(m)));

/** Satır indirgenmiş basamak biçimi (Gauss–Jordan, kısmi pivot). Dönüş: matris ve pivot sütunları. */
function indirge(m: Matris, tol: number): { r: Matris; pivotlar: number[] } {
  const r = m.map((s) => [...s]);
  const [n, sut] = boyut(r);
  const pivotlar: number[] = [];
  let sat = 0;
  for (let c = 0; c < sut && sat < n; c++) {
    let p = sat;
    for (let i = sat + 1; i < n; i++) if (Math.abs(r[i][c]) > Math.abs(r[p][c])) p = i;
    if (Math.abs(r[p][c]) <= tol) continue;
    [r[p], r[sat]] = [r[sat], r[p]];
    const pv = r[sat][c];
    for (let j = 0; j < sut; j++) r[sat][j] /= pv;
    for (let i = 0; i < n; i++) {
      if (i === sat) continue;
      const f = r[i][c];
      if (f !== 0) for (let j = 0; j < sut; j++) r[i][j] -= f * r[sat][j];
    }
    pivotlar.push(c);
    sat++;
  }
  return { r, pivotlar };
}

/** Rank: bağımsız satır (sütun) sayısı. */
export function rank(m: Matris, tol = 1e-9): number {
  return indirge(m, tol * olcekBul(m)).pivotlar.length;
}

/** Çekirdek (null space) tabanı: A·v = 0 çözümleri, birim uzunlukta ve birbirine dik. Boşsa []. */
export function cekirdek(m: Matris, tol = 1e-9): Vektor[] {
  const { r, pivotlar } = indirge(m, tol * olcekBul(m));
  const sut = boyut(m)[1];
  const taban: Vektor[] = [];
  for (let f = 0; f < sut; f++) {
    if (pivotlar.includes(f)) continue;
    const v: Vektor = Array(sut).fill(0);
    v[f] = 1;
    pivotlar.forEach((pc, i) => (v[pc] = -r[i][f]));
    // Gram–Schmidt: öncekilere dik yap, birim uzunluğa getir
    for (const u of taban) {
      const d = nokta(v, u);
      for (let j = 0; j < sut; j++) v[j] -= d * u[j];
    }
    const L = uzunluk(v);
    taban.push(v.map((x) => x / L));
  }
  return taban;
}

export interface OzSistem {
  deger: K;
  /** Karakteristik polinomda kaç kez kök (cebirsel katlılık). */
  katlilik: number;
  /** Gerçek özdeğerde özuzayın birim ve dik tabanı; karmaşıkta boş. */
  vektorler: Vektor[];
}

/** Özdeğerler gruplanmış ve gerçek olanlar için özvektörlerle. */
export function ozSistem(m: Matris): OzSistem[] {
  kareMi(m, 'Özdeğer');
  const olcek = olcekBul(m);
  const gruplar: OzSistem[] = [];
  for (const z of ozdegerler(m)) {
    const g = gruplar.find((x) => Math.hypot(x.deger.re - z.re, x.deger.im - z.im) < 1e-6 * olcek);
    if (g) g.katlilik++;
    else gruplar.push({ deger: z, katlilik: 1, vektorler: [] });
  }
  for (const g of gruplar) {
    if (g.deger.im !== 0) continue;
    const fark = m.map((s, i) => s.map((x, j) => x - (i === j ? g.deger.re : 0)));
    g.vektorler = cekirdek(fark, 1e-7);
  }
  return gruplar;
}

/** Bir satır işlemi ve onu yapan matris: E · [A | b]. */
export interface EmeAdim {
  tur: 'degis' | 'olcekle' | 'cikar';
  /** Etkilenen satır (0'dan). */
  i: number;
  /** degis: öteki satır; cikar: çıkarılan satır. */
  j?: number;
  /** olcekle: çarpan; cikar: satır i → satır i − c·satır j. */
  c?: number;
  /** Bu işlemi yapan n×n matris. */
  E: Matris;
  /** İşlemden sonra [A | b]. */
  matris: Matris;
}

export interface EmeSonuc {
  baslangic: Matris;
  adimlar: EmeAdim[];
  /** Son hali (indirgenmiş basamak biçimi). */
  son: Matris;
  pivotlar: number[];
  sonuc: 'tek' | 'sonsuz' | 'yok';
  /** tek: çözüm; sonsuz: serbest değişkenler 0 iken özel çözüm. */
  x?: Vektor;
  /** sonsuz: serbest değişken başına bir yön, çözüm kümesi x + Σ t_k·yon_k. */
  yonler?: Vektor[];
  serbest?: number[];
  /** yok: tutarsız satırın numarası (0'dan). */
  tutarsiz?: number;
}

/**
 * Gauss–Jordan çekirdeği: M = [A | sağ taraf] üzerinde (yerinde), yalnız ilk `sut` sütunda pivot arar.
 * `eksikteDur`: pivotsuz bir sütun çıkınca durur (ters için: pivot yoksa ters yok, gerisini yapmanın anlamı yok).
 */
function gaussJordan(M: Matris, n: number, sut: number, eksikteDur = false) {
  const tol = 1e-10 * olcekBul(M);
  const temizle = () => M.forEach((s) => s.forEach((x, j) => (s[j] = Math.abs(x) < tol ? 0 : x === 0 ? 0 : x)));
  temizle();
  const baslangic = M.map((s) => [...s]);
  const adimlar: EmeAdim[] = [];
  const kaydet = (a: Omit<EmeAdim, 'E' | 'matris'>, E: Matris) => adimlar.push({ ...a, E, matris: M.map((s) => [...s]) });
  const pivotlar: number[] = [];
  let eksikSutun = -1;
  let r = 0;
  for (let c = 0; c < sut && r < n; c++) {
    let p = -1;
    for (let i = r; i < n; i++)
      if (Math.abs(M[i][c]) > tol) {
        p = i;
        break;
      }
    if (p < 0) {
      if (eksikteDur) {
        eksikSutun = c;
        break;
      }
      continue;
    }
    if (p !== r) {
      [M[p], M[r]] = [M[r], M[p]];
      const E = birimMatris(n);
      [E[p], E[r]] = [E[r], E[p]];
      kaydet({ tur: 'degis', i: r, j: p }, E);
    }
    const pv = M[r][c];
    if (Math.abs(pv - 1) > 1e-12) {
      for (let j = 0; j < M[r].length; j++) M[r][j] /= pv;
      const E = birimMatris(n);
      E[r][r] = 1 / pv;
      temizle();
      kaydet({ tur: 'olcekle', i: r, c: 1 / pv }, E);
    }
    for (let i = 0; i < n; i++) {
      if (i === r || Math.abs(M[i][c]) <= tol) continue;
      const f = M[i][c];
      for (let j = 0; j < M[i].length; j++) M[i][j] -= f * M[r][j];
      M[i][c] = 0;
      const E = birimMatris(n);
      E[i][r] = -f;
      temizle();
      kaydet({ tur: 'cikar', i, j: r, c: f }, E);
    }
    pivotlar.push(c);
    r++;
  }
  return { baslangic, adimlar, pivotlar, r, tol, eksikSutun };
}

/**
 * [A | b] üzerinde Gauss–Jordan: her satır işlemi ayrı bir adım (satır değiş, satırı ölçekle, bir
 * katını çıkar), her adımda yapan matris E ve işlemden sonraki matris. Pivot olarak sütunun ilk
 * sıfır olmayan elemanı seçilir (kesirler sade kalsın diye en büyüğü değil).
 */
export function elemeAdimlari(A: Matris, b: Vektor): EmeSonuc {
  const [n, sut] = boyut(A);
  if (b.length !== n) throw new Error(`b ${n} elemanlı olmalı (${b.length} verildi).`);
  const M: Matris = A.map((s, i) => [...s, b[i]]);
  const { baslangic, adimlar, pivotlar, r, tol } = gaussJordan(M, n, sut);
  const sonuc: EmeSonuc = { baslangic, adimlar, son: M, pivotlar, sonuc: 'tek' };
  for (let i = r; i < n; i++)
    if (Math.abs(M[i][sut]) > tol) {
      sonuc.sonuc = 'yok';
      sonuc.tutarsiz = i;
      return sonuc;
    }
  const x: Vektor = Array(sut).fill(0);
  pivotlar.forEach((pc, i) => (x[pc] = M[i][sut]));
  sonuc.x = x;
  if (pivotlar.length < sut) {
    sonuc.sonuc = 'sonsuz';
    sonuc.serbest = [...Array(sut).keys()].filter((j) => !pivotlar.includes(j));
    sonuc.yonler = sonuc.serbest.map((f) => {
      const d: Vektor = Array(sut).fill(0);
      d[f] = 1;
      pivotlar.forEach((pc, i) => (d[pc] = -M[i][f]));
      return d;
    });
  }
  return sonuc;
}
