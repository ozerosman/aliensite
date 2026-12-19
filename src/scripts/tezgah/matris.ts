// Matris aracının saf hesap tarafı: DOM yok, tuval yok; testler doğrudan bunu çağırır.
//
// Hücreler ifade olabilir (cos(theta), 1/2, s*2); tek harfli adlar ve Yunan harf adları parametre
// olur ve kaydırıcıya bağlanır. İki matris A ve B; işlem A, AB, BA, A⁻¹, Aᵀ ya da Aⁿ.
import { ayristir, adlar, derleAgac, FONKSIYONLAR, SABITLER, MatHata, matrisCarp, ters, devrik, birimMatris, determinant, iz, rank, cekirdek, ozSistem, type Matris, type Vektor, type OzSistem } from '../mat/index.ts';
import { parametreAdiMi } from './fonksiyon.ts';

export type Parametreler = Record<string, number>;
export type Islem = 'A' | 'AB' | 'BA' | 'ters' | 'devrik' | 'us';

export const ISLEMLER: { id: Islem; ad: string }[] = [
  { id: 'A', ad: 'A' },
  { id: 'AB', ad: 'AB' },
  { id: 'BA', ad: 'BA' },
  { id: 'ters', ad: 'A⁻¹' },
  { id: 'devrik', ad: 'Aᵀ' },
  { id: 'us', ad: 'Aⁿ' },
];

export interface MHata {
  mat: 'A' | 'B';
  i: number;
  j: number;
  hata: MatHata;
}

export interface MDerli {
  parametreler: string[];
  hatalar: MHata[];
  /** Parametre değerleriyle iki sayısal matris; hata varsa null. */
  bagla(p: Parametreler): { A: Matris; B: Matris } | null;
}

/** Hücre metinlerinden (satır satır) A ve B'yi derler. Boş hücre 0. */
export function matrisDerle(a: string[][], b: string[][]): MDerli {
  const hatalar: MHata[] = [];
  const parametreler: string[] = [];
  type Hucre = (g: Record<string, number>) => number;
  const derleMat = (m: string[][], ad: 'A' | 'B'): Hucre[][] =>
    m.map((satir, i) =>
      satir.map((kaynak, j): Hucre => {
        const metin = kaynak.trim();
        if (!metin) return () => 0;
        try {
          const agac = ayristir(metin, (x) => Object.hasOwn(FONKSIYONLAR, x));
          const ps: string[] = [];
          for (const x of adlar(agac)) {
            if (Object.hasOwn(SABITLER, x)) continue;
            if (!parametreAdiMi(x)) throw new MatHata(`'${x}' tanınmayan bir ad; parametreler tek harf (s, a, θ).`, 0, metin.length, metin);
            ps.push(x);
          }
          const d = derleAgac(agac, { degiskenler: ps }, metin);
          const deneme = d.hesapla(Object.fromEntries(ps.map((p) => [p, 1])));
          if (typeof deneme !== 'number') throw new MatHata('Hücre bir sayı olmalı.', 0, metin.length, metin);
          for (const p of ps) if (!parametreler.includes(p)) parametreler.push(p);
          return (g) => {
            const v = d.hesapla(g);
            return typeof v === 'number' ? v : NaN;
          };
        } catch (e) {
          hatalar.push({ mat: ad, i, j, hata: e instanceof MatHata ? e : new MatHata(String(e), 0, metin.length, metin) });
          return () => NaN;
        }
      }),
    );
  const A = derleMat(a, 'A');
  const B = derleMat(b, 'B');
  return {
    parametreler,
    hatalar,
    bagla(p) {
      if (hatalar.length) return null;
      const g: Record<string, number> = {};
      for (const x of parametreler) g[x] = p[x] ?? 1;
      return { A: A.map((s) => s.map((h) => h(g))), B: B.map((s) => s.map((h) => h(g))) };
    },
  };
}

/** Seçilen işlemin sonucu: M, geometrik olarak uygulanan matris. */
export function islemUygula(islem: Islem, A: Matris, B: Matris, us = 2): { M: Matris; hata?: string } {
  try {
    switch (islem) {
      case 'A':
        return { M: A };
      case 'AB':
        return { M: matrisCarp(A, B) };
      case 'BA':
        return { M: matrisCarp(B, A) };
      case 'ters':
        return { M: ters(A) };
      case 'devrik':
        return { M: devrik(A) };
      case 'us': {
        let M = birimMatris(A.length);
        for (let i = 0; i < us; i++) M = matrisCarp(A, M);
        return { M };
      }
    }
  } catch (e) {
    return { M: A, hata: e instanceof Error ? e.message : String(e) };
  }
}

/** Birim matristen M'ye yumuşak geçiş: (1 − t)I + tM. */
export function araMatris(M: Matris, t: number): Matris {
  return M.map((s, i) => s.map((x, j) => (1 - t) * (i === j ? 1 : 0) + t * x));
}

export interface MatAnaliz {
  n: number;
  det: number;
  iz: number;
  rank: number;
  /** det ≠ 0 */
  tersVar: boolean;
  oz: OzSistem[];
  /** karmaşık özdeğer var mı (özvektör doğrusu çizilmez) */
  karmasik: boolean;
  simetrik: boolean;
  /** simetrikse farklı özdeğerlerin özvektörleri birbirine dik mi (her zaman doğru olmalı) */
  dikOz: boolean;
  cekirdek: Vektor[];
}

const yakinSifir = (x: number, olcek: number) => Math.abs(x) < 1e-9 * Math.max(1, olcek);

export function matrisIncele(M: Matris): MatAnaliz {
  const n = M.length;
  const olcek = Math.max(1, ...M.flat().map(Math.abs));
  const det = determinant(M);
  const oz = ozSistem(M);
  const simetrik = M.every((s, i) => s.every((x, j) => yakinSifir(x - M[j][i], olcek)));
  let dikOz = true;
  const vs = oz.flatMap((g) => g.vektorler.map((v) => ({ v, l: g.deger.re })));
  for (let i = 0; i < vs.length; i++)
    for (let j = i + 1; j < vs.length; j++)
      if (Math.abs(vs[i].l - vs[j].l) > 1e-6 * olcek && Math.abs(vs[i].v.reduce((t, x, k) => t + x * vs[j].v[k], 0)) > 1e-6) dikOz = false;
  return {
    n,
    det,
    iz: iz(M),
    rank: rank(M),
    tersVar: !yakinSifir(det, olcek ** n),
    oz,
    karmasik: oz.some((g) => g.deger.im !== 0),
    simetrik,
    dikOz,
    cekirdek: cekirdek(M),
  };
}

// ------------------------------------------------------------------------------- Biçimleme

/** x ≈ p/q (q ≤ maxPayda) ise [p, q], değilse null. */
export function kesirBul(x: number, maxPayda = 120): [number, number] | null {
  if (!Number.isFinite(x)) return null;
  if (Number.isInteger(x)) return [x, 1];
  for (let q = 2; q <= maxPayda; q++) {
    const p = Math.round(x * q);
    if (Math.abs(x - p / q) < 1e-9 * Math.max(1, Math.abs(x))) {
      // 0.9999999999 → 2/2 değil 1: kesri sadeleştir
      let a = Math.abs(p);
      let b = q;
      while (b) [a, b] = [b, a % b];
      return [p / a, q / a];
    }
  }
  return null;
}

/** LaTeX: tam sayı, kesir (\frac) ya da 4 anlamlı basamaklı ondalık. */
export function sayiTex(x: number): string {
  if (!Number.isFinite(x)) return Number.isNaN(x) ? '\\text{—}' : x > 0 ? '\\infty' : '-\\infty';
  if (Math.abs(x) < 1e-12) return '0';
  const k = kesirBul(x);
  if (k) {
    const [p, q] = k;
    return q === 1 ? String(p) : `${p < 0 ? '-' : ''}\\frac{${Math.abs(p)}}{${q}}`;
  }
  return String(+x.toPrecision(4));
}

/** Düz metin: "3/2", "−2", "0.866". */
export function sayiMetin(x: number): string {
  if (!Number.isFinite(x)) return Number.isNaN(x) ? '—' : x > 0 ? '∞' : '−∞';
  if (Math.abs(x) < 1e-12) return '0';
  const k = kesirBul(x);
  const s = k ? (k[1] === 1 ? String(k[0]) : `${k[0]}/${k[1]}`) : String(+x.toPrecision(4));
  return s.replace('-', '−');
}

export function matrisTex(M: Matris, ayrac = -1): string {
  const sut = M[0]?.length ?? 0;
  const govde = M.map((s) => s.map(sayiTex).join(' & ')).join(' \\\\ ');
  if (ayrac < 0) return `\\begin{bmatrix} ${govde} \\end{bmatrix}`;
  return `\\left[\\begin{array}{${'c'.repeat(ayrac)}|${'c'.repeat(sut - ayrac)}} ${govde} \\end{array}\\right]`;
}

/**
 * Sütunları renk sözlüğüyle boyanmış matris (v0.11): 1. sütun x̂, 2. ŷ, 3. ẑ renginde; sahnedeki
 * A·e₁, A·e₂, A·e₃ oklarıyla aynı. \renk makrosu src/scripts/gorsel/formul.ts'te.
 */
export function matrisTexRenkli(M: Matris): string {
  const ad = ['x', 'y', 'z'];
  const govde = M.map((s) => s.map((x, k) => (k < 3 ? `\\renk{${ad[k]}}{${sayiTex(x)}}` : sayiTex(x))).join(' & ')).join(' \\\\ ');
  return `\\begin{bmatrix} ${govde} \\end{bmatrix}`;
}

export const vektorTex = (v: Vektor) => `\\begin{bmatrix} ${v.map(sayiTex).join(' \\\\ ')} \\end{bmatrix}`;

// ------------------------------------------------------------------------------- Hazır örnekler

export interface MOrnek {
  id: string;
  ad: string;
  n: 2 | 3;
  A: string[][];
  B?: string[][];
  islem?: Islem;
  us?: number;
  parametreler?: Parametreler;
  /** Ax = b için örnek b */
  b?: string[];
  aciklama: string;
}

const I2 = [['1', '0'], ['0', '1']];
const I3 = [['1', '0', '0'], ['0', '1', '0'], ['0', '0', '1']];

export const MORNEKLER: MOrnek[] = [
  { id: 'donme', ad: 'Dönme (2×2)', n: 2, A: [['cos(theta)', '-sin(theta)'], ['sin(theta)', 'cos(theta)']], B: I2, parametreler: { theta: 0.9 }, b: ['1', '0.5'], aciklama: 'Hiçbir doğru yerinde kalmıyor: gerçek özvektör yok, özdeğerler e^(±iθ).' },
  { id: 'olcekleme', ad: 'Germe (2×2)', n: 2, A: [['2', '0'], ['0', '0.5']], B: I2, b: ['4', '1'], aciklama: 'Eksenler özvektör; x yönü 2 katına uzuyor, y yönü yarıya iniyor; alan aynı kalıyor (det = 1).' },
  { id: 'kayma', ad: 'Kayma (2×2)', n: 2, A: [['1', '1'], ['0', '1']], B: I2, b: ['3', '1'], aciklama: 'Tek özvektör doğrusu (x ekseni): özdeğer 1 iki kez ama yalnızca bir yön.' },
  { id: 'yansima', ad: 'Yansıma (y = x) (2×2)', n: 2, A: [['0', '1'], ['1', '0']], B: I2, b: ['2', '1'], aciklama: 'det = −1: yön ters dönüyor. Özdeğerler +1 (y = x doğrusu) ve −1 (dik doğru).' },
  { id: 'izdusum', ad: 'İzdüşüm, det = 0 (2×2)', n: 2, A: [['0.5', '0.5'], ['0.5', '0.5']], B: I2, b: ['1', '1'], aciklama: 'Düzlem y = x doğrusuna çöküyor; kırmızı doğru (y = −x) sıfıra giden vektörler: çekirdek.' },
  { id: 'fibonacci', ad: 'Fibonacci (2×2)', n: 2, A: [['1', '1'], ['1', '0']], B: I2, islem: 'us', us: 6, b: ['8', '5'], aciklama: 'Aⁿ = [[Fₙ₊₁, Fₙ], [Fₙ, Fₙ₋₁]]. n büyürken ızgara büyük özdeğerin (altın oran) doğrusuna yatıyor.' },
  { id: 'simetrik', ad: 'Simetrik matris (2×2)', n: 2, A: [['2', '1'], ['1', '2']], B: I2, b: ['3', '3'], aciklama: 'Simetrik matriste özvektörler birbirine dik: (1, 1) ve (1, −1).' },
  { id: 'bilesik', ad: 'Dönme ve ölçeklemenin bileşkesi (2×2)', n: 2, A: [['cos(theta)', '-sin(theta)'], ['sin(theta)', 'cos(theta)']], B: [['s', '0'], ['0', '1']], islem: 'AB', parametreler: { theta: 0.8, s: 2 }, b: ['1', '1'], aciklama: 'AB: önce B (x yönünde uzat), sonra A (döndür). BA farklı: önce döndür, sonra uzat.' },
  { id: 'donme3', ad: 'Dönme, z ekseni (3×3)', n: 3, A: [['cos(theta)', '-sin(theta)', '0'], ['sin(theta)', 'cos(theta)', '0'], ['0', '0', '1']], B: I3, parametreler: { theta: 0.9 }, b: ['1', '1', '1'], aciklama: 'z ekseni (özdeğer 1) yerinde kalıyor; küp eksen çevresinde dönüyor, hacim aynı.' },
  { id: 'olcekleme3', ad: 'Ölçekleme (3×3)', n: 3, A: [['2', '0', '0'], ['0', '1', '0'], ['0', '0', '0.5']], B: I3, b: ['2', '1', '1'], aciklama: 'Üç eksen özvektör; hacim 1 katı (2 · 1 · 0.5).' },
  { id: 'simetrik3', ad: 'Simetrik matris (3×3)', n: 3, A: [['2', '1', '0'], ['1', '2', '0'], ['0', '0', '3']], B: I3, b: ['3', '3', '3'], aciklama: 'Özdeğerler 3 (iki kez) ve 1; özvektörler dik.' },
  { id: 'kayma3', ad: 'Kayma (3×3)', n: 3, A: [['1', '0.5', '0'], ['0', '1', '0.5'], ['0', '0', '1']], B: I3, b: ['1', '1', '1'], aciklama: 'Üst üçgen: özdeğerler köşegen (hepsi 1) ama tek özvektör doğrusu.' },
  { id: 'izdusum3', ad: 'İzdüşüm, det = 0 (3×3)', n: 3, A: [['1', '0', '0'], ['0', '1', '0'], ['0', '0', '0']], B: I3, b: ['1', '2', '0'], aciklama: 'Küp xy düzlemine çöküyor; z ekseni çekirdek.' },
];
export const mOrnekBul = (id: string) => MORNEKLER.find((o) => o.id === id);

// ------------------------------------------------------------------------------- v0.12 · Düz dille okuma

/** |det| 1'e bu kadar yakınsa "değişmiyor" denir (dönme matrisinde det = 0,99999… çıkabiliyor). */
const DET_TOL = 1e-9;

export type HacimDegisimi = 'ayni' | 'buyur' | 'kuculur' | 'coker';

/** det'e göre alan (2×2) ya da hacim (3×3) ne oluyor? 1'e çok yakın |det| "ayni" sayılır. */
export function hacimDegisimi(det: number, tersVar = true): HacimDegisimi {
  if (!tersVar) return 'coker';
  const k = Math.abs(det);
  if (Math.abs(k - 1) <= DET_TOL) return 'ayni';
  return k > 1 ? 'buyur' : 'kuculur';
}

/** Karmaşık özdeğer için "r katı ölçeklenip θ° dönme" cümlesindeki ölçek parçası: r ≈ 1 ise değişim yok. */
export function olcekParcasi(r: number): string {
  if (Math.abs(r - 1) <= DET_TOL) return 'uzaklıkları değiştirmeden';
  return `${sayiMetin(+r.toPrecision(4))} kat ${r > 1 ? 'büyütüp' : 'küçültüp'}`;
}

const EKSEN_ADI = ['x', 'y', 'z'];

/** Özvektörü en büyük bileşeni 1 olacak biçimde yazar; eksen üstündeyse "x yönünde" gibi söyler. */
function yonAdi(v: Vektor): string {
  const m = Math.max(...v.map(Math.abs));
  const u = v.map((x) => x / m);
  const eksen = u.findIndex((x) => Math.abs(Math.abs(x) - 1) < 1e-9);
  if (eksen >= 0 && u.every((x, i) => i === eksen || Math.abs(x) < 1e-9)) return `${EKSEN_ADI[eksen]} yönünde`;
  return `(${tamSayiYon(u).join(', ')}) doğrultusunda`;
}

/** (−2/3, 1) yerine (−2, 3): bileşenleri küçük tam sayılara çevirebiliyorsak çevirir, yoksa kesir/ondalık yazar. */
function tamSayiYon(u: number[]): string[] {
  for (let k = 1; k <= 12; k++) {
    if (u.every((x) => Math.abs(x * k - Math.round(x * k)) < 1e-6)) return u.map((x) => sayiMetin(Math.round(x * k) + 0));
  }
  return u.map((x) => sayiMetin(+x.toFixed(3)));
}

/** Dönme ekseni için: "z ekseni" ya da "(1, 1, 0) doğrultulu eksen". */
function eksenAdi(v: Vektor): string {
  const i = ekseniBul(v);
  return i < 9 && v.every((x, k) => k === i || Math.abs(x) < 1e-9 * Math.max(1, Math.abs(v[i]))) ? `${EKSEN_ADI[i]} ekseni` : `${yonAdi(v).replace(' doğrultusunda', '')} doğrultulu eksen`;
}

const derece = (x: number) => String(+x.toFixed(2));

function olcekEylemi(l: number): string {
  const k = Math.abs(l);
  const ters = l < 0 ? ' ve ters çevirerek' : '';
  if (Math.abs(l - 1) < DET_TOL) return 'hiçbir şey yapmıyor';
  if (Math.abs(l + 1) < DET_TOL) return 'ters çeviriyor (uzunluğu aynı)';
  if (k < DET_TOL) return 'sıfıra çökertiyor';
  if (Math.abs(k - 0.5) < DET_TOL) return `yarıya sıkıştırıyor${ters}`;
  if (k > 1) return `${sayiMetin(k)} kat geriyor${ters}`;
  return `${sayiMetin(k)} katına sıkıştırıyor${ters}`;
}

/**
 * "Bu matris düzlemi (uzayı) ne yapıyor?" sorusunun tek cümlelik cevabı. Panelin en üstünde durur:
 * sayılardan önce ne yapıldığı söylenir. Hesap analizden gelir, sezgisel tahmin yok.
 */
export function donusumCumlesi(a: MatAnaliz): string {
  const n = a.n;
  const uzay = n === 2 ? 'düzlemi' : 'uzayı';
  if (a.rank === 0) return `Her vektörü sıfıra gönderiyor: ${n === 2 ? 'düzlem' : 'uzay'} tek bir noktaya çöküyor.`;
  if (a.rank < n) {
    const hedef = a.rank === 1 ? 'bir doğruya' : 'bir düzleme';
    const c = a.cekirdek.length ? ` ${a.rank === 1 && n === 2 ? 'Kırmızı doğru' : 'Çekirdek'} boyunca her vektör sıfıra gidiyor.` : '';
    return `${uzay[0].toUpperCase() + uzay.slice(1)} ${hedef} çökertiyor: görüntüde boyut kaybı var, ${n === 2 ? 'alan' : 'hacim'} sıfır.${c}`;
  }
  if (a.karmasik) {
    const z = a.oz.find((g) => g.deger.im > 0)!.deger;
    const r = Math.hypot(z.re, z.im);
    const aci = (Math.atan2(z.im, z.re) * 180) / Math.PI;
    const yon = aci >= 0 ? 'saat yönünün tersine' : 'saat yönünde';
    const aciMetin = derece(Math.abs(aci));
    if (n === 2) return `${uzay[0].toUpperCase() + uzay.slice(1)} ${yon} ${aciMetin}° döndürüyor${Math.abs(r - 1) <= DET_TOL ? '; uzaklıklar ve alan değişmiyor' : `, ${olcekParcasi(r).replace(/ (büyütüp|küçültüp)$/, '')} ${r > 1 ? 'büyütüyor' : 'küçültüyor'} (sarmal)`}.`;
    const gercek = a.oz.find((g) => g.deger.im === 0 && g.vektorler.length);
    const eks = gercek ? `${eksenAdi(gercek.vektorler[0])} etrafında` : 'bir eksen etrafında';
    return `Uzayı ${eks} ${yon} ${aciMetin}° döndürüyor${Math.abs(r - 1) <= DET_TOL ? '' : ` ve dönme düzleminde ${r > 1 ? 'büyütüyor' : 'küçültüyor'}`}${gercek ? `; eksen boyunca ${olcekEylemi(gercek.deger.re).replace('hiçbir şey yapmıyor', 'değiştirmiyor')}` : ''}.`;
  }
  const bagimsiz = a.oz.reduce((t, g) => t + g.vektorler.length, 0);
  if (bagimsiz < n) {
    const g = a.oz.find((x) => x.vektorler.length < x.katlilik)!;
    const l = g.deger.re;
    const yerinde = Math.abs(l - 1) < DET_TOL ? 'yerinde kalıyor' : `${olcekEylemi(l).replace(' ve ters çevirerek', '')} (özvektör doğrusu)`;
    return `Yalnız bir doğrultu (özvektör) ${yerinde}; ${n === 2 ? 'düzlemin' : 'uzayın'} kalanı o doğrultuya doğru kayıyor (kayma).`;
  }
  const parcalar: string[] = [];
  const sirali = a.oz
    .flatMap((g) => (g.vektorler.length > 1 && n === 3 ? [{ l: g.deger.re, v: null as Vektor | null, say: g.vektorler.length }] : g.vektorler.map((v) => ({ l: g.deger.re, v: v as Vektor | null, say: 1 }))))
    .sort((p, q) => (p.v && q.v ? ekseniBul(p.v) - ekseniBul(q.v) : 0));
  if (n === 2 && a.oz.length === 1 && a.oz[0].vektorler.length === 2) return `Her yönde aynı: ${uzay} her doğrultuda ${olcekEylemi(a.oz[0].deger.re).replace('hiçbir şey yapmıyor', 'değiştirmiyor')}.`.replace('Her yönde aynı: düzlemi', 'Düzlemi');
  for (const p of sirali) {
    const ne = olcekEylemi(p.l);
    if (p.v) parcalar.push(`${yonAdi(p.v)} ${ne === 'hiçbir şey yapmıyor' ? 'değiştirmiyor' : ne}`);
    else parcalar.push(`bir düzlemin her doğrultusunda ${ne === 'hiçbir şey yapmıyor' ? 'değiştirmiyor' : ne}`);
  }
  const son = `${parcalar.join(', ')}.`;
  return /^[xyz] yönünde/.test(son) ? son : son.replace(/^./, (c) => c.toLocaleUpperCase('tr'));
}

function ekseniBul(v: Vektor): number {
  const m = Math.max(...v.map(Math.abs));
  const i = v.findIndex((x) => Math.abs(Math.abs(x) / m - 1) < 1e-9);
  return i < 0 ? 9 : i;
}
