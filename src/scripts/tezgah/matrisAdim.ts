// Matris aracının "Ters", "Devrik" ve "Özdeğer" sekmelerinin saf tarafı (v0.13): DOM yok, testler doğrudan çağırır.
// Hesap mat/lineer.ts'ten gelir; burada her adımın söylediği şey (TeX ve düz metin) ve doğrulamalar var.
import { tersAdimlari, karakteristik, determinant, ozSistem, matrisCarp, devrik, birimMatris, iz, type Matris, type Vektor, type EmeAdim, type TersSonuc } from '../mat/index.ts';
import { sayiTex, sayiMetin, matrisTex } from './matris.ts';

export { tersAdimlari };
export type { TersSonuc };

const EKSEN = ['x', 'y', 'z'];
export const SAT = (i: number) => `S_{${i + 1}}`;

// ------------------------------------------------------------------------------- Satır işlemleri (Ax = b ve Ters ortak)

export function adimTex(a: EmeAdim): string {
  if (a.tur === 'degis') return `${SAT(a.i)} \\leftrightarrow ${SAT(a.j!)}`;
  if (a.tur === 'olcekle') return `${SAT(a.i)} \\to ${sayiTex(a.c!)}\\,${SAT(a.i)}`;
  return `${SAT(a.i)} \\to ${SAT(a.i)} ${a.c! >= 0 ? '-' : '+'} ${sayiTex(Math.abs(a.c!))}\\,${SAT(a.j!)}`;
}

export function adimNeden(a: EmeAdim): string {
  if (a.tur === 'degis') return `Pivot için ${a.i + 1}. ve ${a.j! + 1}. satırın yerini değiştir: pivot yerinde sıfır olmasın.`;
  if (a.tur === 'olcekle') return `${a.i + 1}. satırı pivot 1 olacak kadar ölçekle.`;
  return `${a.j! + 1}. satırın katını ${a.i + 1}. satırdan çıkar: pivot sütununda ${a.i + 1}. satır sıfırlansın.`;
}

/**
 * Bir satır işleminin düzlemde (uzayda) ne yaptığı: E matrisinin geometrisi. Üç tür var, her biri tek bir
 * basit dönüşüm: satır değiş = yansıma, satırı ölçekle = germe, katını çıkar = kayma.
 */
export function adimGeo(a: EmeAdim, n: number): string {
  const ad = (k: number) => EKSEN[k];
  if (a.tur === 'degis') {
    const [p, q] = [a.i, a.j!];
    const hedef = n === 2 ? 'doğrusuna' : 'düzlemine';
    return `Yansıma: ${ad(p)} ile ${ad(q)} koordinatları yer değiştiriyor; ${n === 2 ? 'düzlem' : 'uzay'} ${ad(p)} = ${ad(q)} ${hedef} göre yansıyor.`;
  }
  if (a.tur === 'olcekle') {
    const c = a.c!;
    const k = Math.abs(c);
    const eylem = Math.abs(k - 1) < 1e-12 ? 'aynı kalıyor' : k > 1 ? `${sayiMetin(k)} kat geriliyor` : `${sayiMetin(k)} katına sıkışıyor`;
    return `Germe: ${ad(a.i)} yönündeki uzunluklar ${eylem}${c < 0 ? ' ve ters yöne çevriliyor' : ''}; öteki yönler yerinde.`;
  }
  const c = a.c!;
  return `Kayma: her noktanın ${ad(a.i)} bileşeni, ${ad(a.j!)} bileşeninin ${sayiMetin(Math.abs(c))} katı kadar ${c >= 0 ? 'azalıyor' : 'artıyor'} (${ad(a.i)} eksenine paralel kayma); ${n === 2 ? 'alan' : 'hacim'} değişmiyor.`;
}

// ------------------------------------------------------------------------------- Ters

/** Sol blok: [sol | sağ] matrisinin ilk n sütunu. */
export const solBlok = (M: Matris, n: number): Matris => M.map((s) => s.slice(0, n));
/** Sağ blok: son n sütunu. */
export const sagBlok = (M: Matris, n: number): Matris => M.map((s) => s.slice(n));

/** k adım sonra sol blok: R_k = E_k…E₁·A (k = 0 ise A). Sahnede bu matris çizilir: her işlem şekli birim kareye yaklaştırır. */
export function tersSolBlok(t: TersSonuc, k: number, n: number): Matris {
  return solBlok(k === 0 ? t.baslangic : t.adimlar[k - 1].matris, n);
}
/** k adım sonra sağ blok: T_k = E_k…E₁ (son adımda A⁻¹). */
export function tersSagBlok(t: TersSonuc, k: number, n: number): Matris {
  return sagBlok(k === 0 ? t.baslangic : t.adimlar[k - 1].matris, n);
}

/** A·T = I mı? Ters doğrulaması: çarpım ve birimden en büyük sapma. */
export function tersKontrol(A: Matris, T: Matris): { carpim: Matris; sapma: number; tamam: boolean } {
  const C = matrisCarp(A, T);
  const I = birimMatris(A.length);
  const sapma = Math.max(...C.flat().map((x, i) => Math.abs(x - I.flat()[i])));
  const olcek = Math.max(1, ...A.flat().map(Math.abs), ...T.flat().map(Math.abs));
  return { carpim: C, sapma, tamam: sapma < 1e-8 * olcek * olcek };
}

/**
 * 2×2'de kısa formül: A = [[a, b], [c, d]] ise A⁻¹ = 1/(ad − bc) · [[d, −b], [−c, a]]. `neden`: formülün nereden geldiği.
 * det = 0 ise formül yok (null).
 */
export function tersFormul2x2(A: Matris): { genel: string; sayili: string; neden: string } | null {
  if (A.length !== 2) return null;
  const [[a, b], [c, d]] = A;
  const det = a * d - b * c;
  if (Math.abs(det) < 1e-12 * Math.max(1, Math.abs(a * d), Math.abs(b * c))) return null;
  const negTex = (x: number) => sayiTex(x === 0 ? 0 : -x);
  return {
    genel: 'A^{-1} = \\frac{1}{ad - bc}\\begin{bmatrix} d & -b \\\\ -c & a \\end{bmatrix}',
    sayili: `A^{-1} = \\frac{1}{${sayiTex(det)}}\\begin{bmatrix} ${sayiTex(d)} & ${negTex(b)} \\\\ ${negTex(c)} & ${sayiTex(a)} \\end{bmatrix}`,
    neden:
      'Birim kare A ile ad − bc kat alana gidiyor (determinant). Köşegeni değiş tokuş edip diğer ikisinin işaretini çevirdiğin matris, A ile çarpılınca ' +
      'bu sayıyı köşegene koyuyor: A · [[d, −b], [−c, a]] = (ad − bc) · I. Geriye alanı o kadar geri bölmek kalıyor; bu yüzden 1/(ad − bc).',
  };
}

/** Pivot bulunamayınca: ters neden yok? */
export function tersTekilNeden(n: number, sutun: number): string {
  const sekil = n === 2 ? 'düzlem bir doğruya' : 'uzay bir düzleme (ya da doğruya)';
  return (
    `${sutun + 1}. sütunda pivot yapacak sıfırdan farklı sayı kalmadı: işlemler bu sütunu sıfırladı. Bu, ${sekil} çöküyor demek ` +
    `(det = 0): birden çok nokta aynı noktaya gidiyor, geri dönerken hangisine döneceğini bilemezsin. Geri getiren bir dönüşüm yok, yani ters yok.`
  );
}

// ------------------------------------------------------------------------------- Devrik

const nokta = (u: Vektor, v: Vektor) => u.reduce((t, x, i) => t + x * v[i], 0);
const matVek = (M: Matris, v: Vektor): Vektor => M.map((s) => nokta(s, v));

/** Devrikin tanımlayıcı özelliği: (Av)·w = v·(Aᵀw). İki taraf da döner; eşit olmaları gerekir. */
export function devrikNokta(A: Matris, v: Vektor, w: Vektor): { Av: Vektor; Atw: Vektor; sol: number; sag: number } {
  const At = devrik(A);
  const Av = matVek(A, v);
  const Atw = matVek(At, w);
  return { Av, Atw, sol: nokta(Av, w), sag: nokta(v, Atw) };
}

/** A = Aᵀ mı? */
export function simetrikMi(A: Matris): boolean {
  const olcek = Math.max(1, ...A.flat().map(Math.abs));
  return A.every((s, i) => s.every((x, j) => Math.abs(x - A[j][i]) < 1e-9 * olcek));
}

// ------------------------------------------------------------------------------- Özdeğer ve özvektör

/** A − λI */
export const aEksiLambda = (A: Matris, lam: number): Matris => A.map((s, i) => s.map((x, j) => (i === j ? x - lam : x)));

/** det(A − λI): sahnede λ kaydırıcısıyla gezilen fonksiyon; özdeğerlerde sıfır. */
export const detAEksiLambda = (A: Matris, lam: number): number => determinant(aEksiLambda(A, lam));

/** (A − λI) matrisi sembolik: köşegende "a − λ". */
export function aEksiLambdaTex(A: Matris): string {
  const govde = A.map((s, i) => s.map((x, j) => (i !== j ? sayiTex(x) : Math.abs(x) < 1e-12 ? '-\\lambda' : `${sayiTex(x)} - \\lambda`)).join(' & ')).join(' \\\\ ');
  return `\\begin{bmatrix} ${govde} \\end{bmatrix}`;
}

/** Katsayı dizisinden (baş katsayı 1) polinom TeX'i: [1, c₁, …, cₙ] → λⁿ + c₁λⁿ⁻¹ + … */
export function polinomTex(c: number[], d = '\\lambda'): string {
  const n = c.length - 1;
  let o = '';
  c.forEach((k, i) => {
    if (Math.abs(k) < 1e-12) return;
    const us = n - i;
    const m = Math.abs(k);
    const katsayi = us > 0 && Math.abs(m - 1) < 1e-12 ? '' : sayiTex(m);
    const govde = us === 0 ? katsayi : us === 1 ? `${katsayi}${d}` : `${katsayi}${d}^{${us}}`;
    o += o ? (k < 0 ? ' - ' : ' + ') + govde : (k < 0 ? '-' : '') + govde;
  });
  return o || '0';
}

export interface OzAdimlar {
  n: number;
  /** det(λI − A) = λⁿ + c₁λⁿ⁻¹ + … + cₙ */
  c: number[];
  polTex: string;
  /** n = 2: genel biçim λ² − (a + d)λ + (ad − bc); n = 3 için null. */
  genelTex: string | null;
  /** Gerçek özdeğer var mı (grafik eksenle kesişiyor mu) */
  kokler: { deger: number; katlilik: number; vektorler: Vektor[] }[];
  karmasik: { re: number; im: number } | null;
  /** Gerçek özdeğer aralığı: grafiğin x ekseni için */
  aralik: [number, number];
}

/** Özdeğer sekmesinin hesapladığı her şey. */
export function ozAdimlari(A: Matris): OzAdimlar {
  const n = A.length;
  const c = karakteristik(A);
  const gruplar = ozSistem(A);
  const kokler = gruplar.filter((g) => g.deger.im === 0).map((g) => ({ deger: g.deger.re, katlilik: g.katlilik, vektorler: g.vektorler }));
  const kar = gruplar.find((g) => g.deger.im > 0);
  const karmasik = kar ? { re: kar.deger.re, im: kar.deger.im } : null;
  const hepsi = gruplar.map((g) => g.deger.re);
  const merkez = iz(A) / n;
  const yaricap = Math.max(1.5, ...A.flat().map(Math.abs)) * (n === 3 ? 1.6 : 1.4);
  let lo = Math.min(merkez - yaricap, ...hepsi) - 0.5;
  let hi = Math.max(merkez + yaricap, ...hepsi) + 0.5;
  if (hi - lo < 3) {
    lo -= 1;
    hi += 1;
  }
  const genelTex = n === 2 ? '\\lambda^{2} - (a + d)\\,\\lambda + (ad - bc)' : null;
  return { n, c, polTex: polinomTex(c), genelTex, kokler, karmasik, aralik: [lo, hi] };
}

/** Kontrol adımı: v özvektörse A·v = λ·v. İki tarafı ve aralarındaki en büyük sapmayı döndürür. */
export function ozKontrol(A: Matris, lam: number, v: Vektor): { Av: Vektor; lv: Vektor; sapma: number } {
  const Av = matVek(A, v);
  const lv = v.map((x) => lam * x);
  return { Av, lv, sapma: Math.max(...Av.map((x, i) => Math.abs(x - lv[i]))) };
}

/** Küçük yardımcı: matris ve λ için "(A − λI) = …" satırı (sayılı). */
export const aEksiLambdaSayili = (A: Matris, lam: number): string => matrisTex(aEksiLambda(A, lam).map((s) => s.map((x) => (Math.abs(x) < 1e-12 ? 0 : x))));
