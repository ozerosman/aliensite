// İntegral tezgâhının fizik tarafı (v0.12): DOM yok, testler doğrudan bunu çağırır.
//
// Üç şey var:
//  1. Fizik modu: tezgâhtaki f'yi yoğunluk ρ say. Kütle M = ∫ρ dV, kütle merkezi r̄ = ∫ r ρ dV / M,
//     bir eksen etrafında eylemsizlik momenti I = ∫ ρ d² dV (d: noktanın eksene uzaklığı).
//  2. Yuvarlanma yarışı: eğik düzlemde kaymadan yuvarlanan cismin ivmesi a = g sinθ / (1 + k),
//     k = I/(m r²). Cismin kütlesi ve yarıçapı düşmüyor; yarışı sadece k belirler.
//  3. Monte Carlo dart: bölgenin kutusuna rastgele nokta at, içine düşenlerin ortalamasından integrali bul.
//     Hata ~ σ/√N.
import { integralDerle, katliIntegral, icinde, sinirKutusu, paramNokta, type Kurulum, type IntegralTanim } from './integral.ts';

export type V3 = [number, number, number];
const SIFIR: V3 = [0, 0, 0];

/** k'nin f'sini g(q) ile çarpıp aynı bölge üzerinde integral alır: ∫ f · g · J dq. */
export function agirlikliIntegral(k: Kurulum, g: (q: ArrayLike<number>) => number): number {
  const w: Kurulum = { ...k, f: (q) => k.f(q) * g(q) };
  return katliIntegral(w).deger;
}

export interface FizikSonuc {
  /** Kütle (yoğunluk 1 ise alan/hacim). */
  kutle: number;
  /** Kütle merkezi (kartezyen). */
  km: V3;
  /** Seçilen eksen etrafında I. */
  I: number;
}

/**
 * Yoğunluğu f olan cisim: kütle, kütle merkezi ve verilen eksen etrafında eylemsizlik momenti.
 * eksen: yön vektörü (birim yapılır). merkezden: eksen kütle merkezinden mi geçiyor, yoksa orijinden mi.
 */
export function fizikHesapla(k: Kurulum, eksen: V3, merkezden: boolean): FizikSonuc {
  const kartez = (q: ArrayLike<number>): V3 => k.kartezyen(q, [0, 0, 0]) as V3;
  const kutle = agirlikliIntegral(k, () => 1);
  const km: V3 = [
    agirlikliIntegral(k, (q) => kartez(q)[0]) / kutle,
    agirlikliIntegral(k, (q) => kartez(q)[1]) / kutle,
    agirlikliIntegral(k, (q) => kartez(q)[2]) / kutle,
  ];
  const n = Math.hypot(...eksen) || 1;
  const e: V3 = [eksen[0] / n, eksen[1] / n, eksen[2] / n];
  const o: V3 = merkezden ? km : SIFIR;
  const I = agirlikliIntegral(k, (q) => {
    const p = kartez(q);
    const dx = p[0] - o[0];
    const dy = p[1] - o[1];
    const dz = p[2] - o[2];
    const d = dx * e[0] + dy * e[1] + dz * e[2];
    return dx * dx + dy * dy + dz * dz - d * d;
  });
  return { kutle, km, I };
}

/** Paralel eksen teoremi: I_eksen = I_km + M d². Kütle merkezinden eksene uzaklık d. */
export const paralelEksen = (IKm: number, M: number, d: number) => IKm + M * d * d;

// ---------------------------------------------------------------------------------------------
//  Yuvarlanma yarışı
// ---------------------------------------------------------------------------------------------

export interface YarisSekli {
  id: string;
  ad: string;
  /** k = I / (m r²): eylemsizlik momentinin m r²'ye oranı. */
  k: number;
  /** k'nin LaTeX gösterimi. */
  tex: string;
}

export const YARIS_SEKILLERI: YarisSekli[] = [
  { id: 'disk', ad: 'Dolu disk', k: 1 / 2, tex: '\\tfrac12' },
  { id: 'halka', ad: 'İnce halka', k: 1, tex: '1' },
  { id: 'kure', ad: 'Dolu küre', k: 2 / 5, tex: '\\tfrac25' },
  { id: 'kabuk', ad: 'İçi boş küre', k: 2 / 3, tex: '\\tfrac23' },
];

const G = 9.81;

/** Kaymadan yuvarlanan cismin eğik düzlemdeki ivmesi (aci: radyan). */
export const yuvarlanmaIvmesi = (k: number, aci: number) => (G * Math.sin(aci)) / (1 + k);

/** L uzunluğundaki yolu bitirme süresi: t = √(2L/a). */
export const yuvarlanmaSuresi = (k: number, aci: number, L: number) => Math.sqrt((2 * L) / yuvarlanmaIvmesi(k, aci));

/** t anında alınan yol (L'de durur). */
export const yuvarlanmaYolu = (k: number, aci: number, L: number, t: number) => Math.min(L, 0.5 * yuvarlanmaIvmesi(k, aci) * t * t);

export interface YarisSonuc {
  id: string;
  sure: number;
}

/** Varış sırası: en kısa süre önce. */
export function yarisSirasi(sekiller: { id: string; k: number }[], aci: number, L: number): YarisSonuc[] {
  return sekiller.map((s) => ({ id: s.id, sure: yuvarlanmaSuresi(s.k, aci, L) })).sort((a, b) => a.sure - b.sure);
}

const sinirlar = (s: Record<string, [string, string]>) => s;

/** Yarış şekillerinin k'sini aynı integral makinesiyle bulmak için tanımlar (yoğunluk 1, yarıçap 1). */
export const YARIS_TANIMLARI: Record<string, { tanim: IntegralTanim; R: number }> = {
  disk: { tanim: { katlilik: 2, sistem: 'kutupsal', f: '1', sira: ['r', 'θ'], sinirlar: sinirlar({ θ: ['0', '2*pi'], r: ['0', '1'] }) }, R: 1 },
  kure: { tanim: { katlilik: 3, sistem: 'kuresel', f: '1', sira: ['r', 'θ', 'φ'], sinirlar: sinirlar({ φ: ['0', '2*pi'], θ: ['0', 'pi'], r: ['0', '1'] }) }, R: 1 },
};

/** z ekseni (kütle merkezinden) etrafında I/(M R²); R verilen yarıçap. */
export function yuvarlanmaKatsayisi(k: Kurulum, R: number): number {
  const s = fizikHesapla(k, [0, 0, 1], true);
  return s.I / (s.kutle * R * R);
}

/** Bölgenin z eksenine (kütle merkezinden geçen) en uzak noktası: yuvarlanma yarıçapı. Rastgele örnekle bulunur. */
export function yaricapKestir(k: Kurulum, km: V3, adet = 4000, tohum = 7): number {
  const kutu = sinirKutusu(k);
  const rnd = rastgele(tohum);
  const q = new Array(k.adlar.length).fill(0);
  let en = 0;
  for (let i = 0; i < adet; i++) {
    for (let j = 0; j < q.length; j++) q[j] = kutu.alt[j] + (kutu.ust[j] - kutu.alt[j]) * rnd();
    if (!icinde(k, q)) continue;
    const p = k.kartezyen(q, [0, 0, 0]);
    en = Math.max(en, Math.hypot(p[0] - km[0], p[1] - km[1]));
  }
  return en;
}

// ---------------------------------------------------------------------------------------------
//  Monte Carlo
// ---------------------------------------------------------------------------------------------

/** Tohumlu rastgele sayı üreteci (mulberry32): aynı tohum aynı dartları verir. */
export function rastgele(tohum: number): () => number {
  let a = tohum >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Dart {
  q: number[];
  icinde: boolean;
}

export interface MCDurumu {
  kutu: { alt: number[]; ust: number[] };
  /** Kutunun koordinat hacmi. */
  hacim: number;
  /** Atılan dart ve toplamlar: Σ v, Σ v², v = f·J·1[içinde]. */
  n: number;
  toplam: number;
  kareToplam: number;
  rnd: () => number;
}

export function mcBaslat(k: Kurulum, tohum = 1): MCDurumu {
  const kutu = sinirKutusu(k);
  let hacim = 1;
  for (let i = 0; i < kutu.alt.length; i++) hacim *= kutu.ust[i] - kutu.alt[i];
  return { kutu, hacim, n: 0, toplam: 0, kareToplam: 0, rnd: rastgele(tohum) };
}

/** adet dart daha atar; son atılanları (çizim için) döndürür. */
export function mcAt(k: Kurulum, d: MCDurumu, adet: number, sakla = 0): Dart[] {
  const son: Dart[] = [];
  const q = new Array(k.adlar.length).fill(0);
  for (let i = 0; i < adet; i++) {
    for (let j = 0; j < q.length; j++) q[j] = d.kutu.alt[j] + (d.kutu.ust[j] - d.kutu.alt[j]) * d.rnd();
    const ic = icinde(k, q);
    const v = ic ? k.f(q) * k.J(q) : 0;
    d.n++;
    d.toplam += v;
    d.kareToplam += v * v;
    if (sakla && i >= adet - sakla) son.push({ q: [...q], icinde: ic });
  }
  return son;
}

/** Şimdiki tahmin: kutu hacmi × ortalama v. */
export const mcTahmin = (d: MCDurumu) => (d.n ? (d.hacim * d.toplam) / d.n : NaN);

/** Tahminin standart hatası: hacim · s / √N (s: v'lerin örnek standart sapması). */
export function mcStdHata(d: MCDurumu): number {
  if (d.n < 2) return NaN;
  const ort = d.toplam / d.n;
  const varyans = Math.max(0, (d.kareToplam - d.n * ort * ort) / (d.n - 1));
  return (d.hacim * Math.sqrt(varyans)) / Math.sqrt(d.n);
}

/** Bütün dartları baştan atıp belirli N'lerde hata ölçer (grafik için): |tahmin − kesin|. */
export function mcHataSerisi(k: Kurulum, kesin: number, noktalar: number[], tohum = 1): { n: number; hata: number; std: number }[] {
  const d = mcBaslat(k, tohum);
  const out: { n: number; hata: number; std: number }[] = [];
  for (const N of noktalar) {
    mcAt(k, d, N - d.n);
    out.push({ n: N, hata: Math.abs(mcTahmin(d) - kesin), std: mcStdHata(d) });
  }
  return out;
}

/** Bölgeden (Jakobiyen ağırlıklı) örnek noktalar: sahneye "cismin içi" dökmek için. */
export function bolgeNoktalari(k: Kurulum, adet: number, tohum = 3): { p: V3; f: number }[] {
  const rnd = rastgele(tohum);
  const kutu = sinirKutusu(k);
  const q = new Array(k.adlar.length).fill(0);
  // J'nin en büyük değeri: kutuda örnekle.
  let jEn = 0;
  for (let i = 0; i < 400; i++) {
    for (let j = 0; j < q.length; j++) q[j] = kutu.alt[j] + (kutu.ust[j] - kutu.alt[j]) * rnd();
    if (icinde(k, q)) jEn = Math.max(jEn, k.J(q));
  }
  if (!(jEn > 0)) jEn = 1;
  const out: { p: V3; f: number }[] = [];
  let deneme = 0;
  while (out.length < adet && deneme++ < adet * 60) {
    for (let j = 0; j < q.length; j++) q[j] = kutu.alt[j] + (kutu.ust[j] - kutu.alt[j]) * rnd();
    if (!icinde(k, q) || rnd() * jEn > k.J(q)) continue;
    out.push({ p: k.kartezyen(q, [0, 0, 0]) as V3, f: k.f(q) });
  }
  return out;
}

export { integralDerle, paramNokta };
