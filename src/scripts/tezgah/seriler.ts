// Seriler aracının saf hesap tarafı: DOM yok, tuval yok; testler doğrudan bunu çağırır.
//
// Sayı serileri: aₙ terimi yazılır (n değişken), kısmi toplamlar Sₙ = a_{n₀} + … + aₙ.
// Kuvvet serileri: f(z)'nin a etrafındaki Taylor serisi ve yakınsama yarıçapı, iki yoldan:
//   1. tekil noktalardan: R = a'ya en yakın tekil noktanın uzaklığı (karmasikDuzlem.ts → tekilNoktalar)
//   2. katsayılardan: Cauchy–Hadamard, 1/R = limsup |cₖ|^(1/k); sayısal olarak büyük k'larda
//      log|cₖ|'nin eğiminden.
import { ayristir, adlar, derleAgac, latexYaz, FONKSIYONLAR, SABITLER, MatHata, type Dugum } from '../mat/index.ts';
import { kTaylorKatsayilari, mutlak, cikar, k, type K, type KSeri } from '../mat/karmasik.ts';
import { parametreAdiMi, tekilNoktalar, type Tekil, type KGorunum, type Parametreler } from './karmasikDuzlem.ts';

export type Terim = (n: number) => number;

export interface TerimDerli {
  kaynak: string;
  agac: Dugum;
  latex: string;
  parametreler: string[];
  bagla(p: Parametreler): Terim;
}

/** aₙ kutusu: değişken n, diğer tek harfler parametre. */
export function terimDerle(kaynak: string): TerimDerli {
  if (!kaynak.trim()) throw new MatHata('Kutu boş.', 0, 1, kaynak);
  const agac = ayristir(kaynak, (ad) => Object.hasOwn(FONKSIYONLAR, ad));
  const parametreler: string[] = [];
  for (const ad of adlar(agac)) {
    if (ad === 'n' || Object.hasOwn(SABITLER, ad)) continue;
    if (!parametreAdiMi(ad)) throw new MatHata(`'${ad}' tanınmayan bir ad; değişken n, parametreler tek harf (p, r, a).`, 0, kaynak.length, kaynak);
    parametreler.push(ad);
  }
  const d = derleAgac(agac, { degiskenler: ['n', ...parametreler] }, kaynak);
  const deneme = d.hesapla(Object.fromEntries([['n', 3], ...parametreler.map((p) => [p, 1])]));
  if (typeof deneme !== 'number') throw new MatHata('Terim bir sayı olmalı.', 0, kaynak.length, kaynak);
  return {
    kaynak,
    agac,
    latex: latexYaz(agac),
    parametreler,
    bagla(p) {
      const g: Record<string, number> = { n: 0 };
      for (const a of parametreler) g[a] = p[a] ?? 1;
      return (n) => {
        g.n = n;
        const v = d.hesapla(g);
        return typeof v === 'number' ? v : NaN;
      };
    },
  };
}

export type Karar = 'yakinsak' | 'iraksak' | 'belirsiz';

export interface SeriAnaliz {
  n0: number;
  /** n₀'dan başlayarak ilk terimler ve kısmi toplamlar (ekranda gösterilecek kadar) */
  terimler: number[];
  kismi: number[];
  /** |aₙ₊₁ / aₙ| ve |aₙ|^(1/n), ekrandaki n'ler için */
  oran: number[];
  kok: number[];
  /** Büyük n'deki değerler (limit tahmini); hesaplanamazsa null */
  oranLimit: number | null;
  kokLimit: number | null;
  /** |aₙ| ≈ C n⁻ᵖ uyumundan p (n büyükken) */
  p: number | null;
  alterne: boolean;
  karar: Karar;
  /** Hangi testle, Türkçe kısa açıklama */
  neden: string;
  /** Toplamın tahmini (yakınsaksa) */
  toplam?: number;
  /** Hesaba katılan terim sayısı */
  Nb: number;
}

/**
 * Seriyi inceler. `N`: ekranda gösterilecek terim sayısı; karar ve toplam `Nb` terimle verilir.
 * Kararlar sayısal: terim testi, oran testi, alterne seri (Leibniz) testi, p-serisiyle karşılaştırma.
 */
export function seriIncele(a: Terim, n0: number, N: number, Nb = 20000): SeriAnaliz {
  const terimler: number[] = [];
  const kismi: number[] = [];
  let S = 0;
  let tanimsiz: number | null = null;
  const tum: number[] = [];
  for (let i = 0; i < Math.max(N, Nb); i++) {
    const v = a(n0 + i);
    if (!Number.isFinite(v)) {
      tanimsiz = n0 + i;
      break;
    }
    tum.push(v);
    S += v;
    if (i < N) {
      terimler.push(v);
      kismi.push(S);
    }
  }
  const oran = terimler.map((v, i) => (i + 1 < tum.length ? Math.abs(tum[i + 1] / v) : NaN));
  const kok = terimler.map((v, i) => Math.abs(v) ** (1 / Math.max(1, n0 + i)));
  const bos: SeriAnaliz = { n0, terimler, kismi, oran, kok, oranLimit: null, kokLimit: null, p: null, alterne: false, karar: 'belirsiz', neden: '', Nb: tum.length };
  if (tanimsiz !== null && tum.length < 200) return { ...bos, neden: `a${altSayi(tanimsiz)} tanımsız; seri buradan ötesine gidemiyor.` };
  const M = tum.length;
  const son = tum[M - 1];
  const abs = tum.map(Math.abs);
  // Zarf: salınan terimlerde (sin n / n²) tek bir terim sıfıra yakın düşebilir; pencerede en büyük
  const zarf = (i: number) => Math.max(...abs.slice(Math.max(0, i - 8), i + 1));
  const hi = zarf(M - 1);
  const lo = zarf(Math.floor(M / 2) - 1);
  const p = hi > 0 && lo > 0 ? -Math.log(hi / lo) / Math.log((M - 1 + n0) / (Math.floor(M / 2) - 1 + n0)) : hi === 0 ? Infinity : null;
  const oranLimit = abs[M - 2] > 0 ? abs[M - 1] / abs[M - 2] : null;
  const kokLimit = abs[M - 1] ** (1 / (M - 1 + n0));
  const isaretler = tum.slice(-200).map(Math.sign);
  const alterne = isaretler.every((s, i) => i === 0 || s === 0 || s === -isaretler[i - 1]) && isaretler.some((s) => s < 0);
  const ayniIsaret = isaretler.every((s) => s >= 0) || isaretler.every((s) => s <= 0);
  const r: SeriAnaliz = { ...bos, oranLimit, kokLimit, p, alterne };
  const SN = tum.reduce((x, y) => x + y, 0);

  // Hiç sıfır olmayan terim kalmadıysa (sonlu toplam)
  if (hi === 0) return { ...r, karar: 'yakinsak', neden: 'Bir yerden sonra bütün terimler 0: toplam sonlu.', toplam: SN };
  // Terim testi
  if (p !== null && p < 0.02 && hi > 1e-6 * Math.max(...abs)) {
    return { ...r, karar: 'iraksak', neden: 'Terimler sıfıra gitmiyor (aₙ ↛ 0): seri ıraksak. Kısmi toplamlar bir sayıya yerleşemez.' };
  }
  // Oran testi
  if (oranLimit !== null && ayniIsaret && oranLimit < 0.97 && p !== null && p > 2) {
    const L = oranLimit;
    return { ...r, karar: 'yakinsak', neden: `Oran testi: |aₙ₊₁ / aₙ| → ${sayi(L, 3)} < 1.`, toplam: SN + (son * L) / (1 - L) };
  }
  if (oranLimit !== null && oranLimit > 1.03) return { ...r, karar: 'iraksak', neden: `Oran testi: |aₙ₊₁ / aₙ| → ${sayi(oranLimit, 3)} > 1, terimler büyüyor.` };
  if (oranLimit !== null && !ayniIsaret && oranLimit < 0.97 && p !== null && p > 2) {
    return { ...r, karar: 'yakinsak', neden: `Oran testi: |aₙ₊₁ / aₙ| → ${sayi(oranLimit, 3)} < 1 (mutlak yakınsak).`, toplam: SN };
  }
  // Alterne seri: |aₙ| azalarak 0'a gidiyor
  if (alterne && p !== null && p > 0.02) {
    const tumAzaliyor = abs.slice(-200).every((v, i, d) => i === 0 || v <= d[i - 1] * (1 + 1e-12));
    if (tumAzaliyor) {
      // Kısmi toplamlar iki yandan sıkışıyor: S_N ile S_{N−1}'in ortası çok daha yakın
      const ort = SN - son / 2;
      return { ...r, karar: 'yakinsak', neden: `Alterne seri (Leibniz): işaret değişiyor ve |aₙ| azalarak 0'a gidiyor. Kısmi toplamlar iki yandan sıkışıyor.`, toplam: ort };
    }
  }
  // p-serisiyle karşılaştırma: |aₙ| ≈ C n⁻ᵖ
  if (p !== null && Number.isFinite(p)) {
    if (p <= 1.02)
      return {
        ...r,
        karar: 'iraksak',
        neden: `Terimler 1/n^p gibi azalıyor, p ≈ ${sayi(p, 3)} ≤ 1: harmonik seri kadar yavaş, toplam sonsuza gidiyor (çok yavaş da olsa).`,
      };
    if (p >= 1.1) {
      const nSon = M - 1 + n0;
      // Kuyruk: Σ_{n>N} C n⁻ᵖ ≈ ∫_N^∞ − a_N/2 = a_N · N/(p − 1) − a_N/2  (Euler–Maclaurin).
      // Burada p sondaki 100 terimden (uyum p'sinden daha yerel ve daha doğru).
      const w = Math.min(100, M - 2);
      const pYerel = -Math.log(abs[M - 1] / abs[M - 1 - w]) / Math.log(nSon / (nSon - w));
      const kuyruk = ayniIsaret && pYerel > 1 ? son * (nSon / (pYerel - 1)) - son / 2 : 0;
      return {
        ...r,
        karar: 'yakinsak',
        neden: `Terimler 1/n^p gibi azalıyor, p ≈ ${sayi(p, 3)} > 1: p-serisiyle karşılaştırma, ${ayniIsaret ? '' : 'mutlak '}yakınsak.`,
        toplam: SN + kuyruk,
      };
    }
    return { ...r, neden: `Terimler 1/n^p gibi azalıyor, p ≈ ${sayi(p, 3)}: sınıra çok yakın, sayısal olarak karar verilemiyor.` };
  }
  return { ...r, neden: 'Sayısal olarak karar verilemiyor.' };
}

const ALT = '₀₁₂₃₄₅₆₇₈₉';
const altSayi = (n: number) => String(n).replace(/\d/g, (d) => ALT[+d]).replace('-', '₋');
const sayi = (x: number, b: number) => String(+x.toPrecision(b));

// ---------------------------------------------------------------------------------------------
//  Kuvvet serisi ve yakınsama yarıçapı
// ---------------------------------------------------------------------------------------------

export interface KatsayiYaricap {
  /** Tahmin; sonsuzsa Infinity */
  R: number;
  /** Tahminin dayandığı iki pencere (N/2–N ve N–2N) */
  R1: number;
  R2: number;
  /** Polinom mu (bir yerden sonra bütün katsayılar 0) */
  polinom: boolean;
}

/**
 * Cauchy–Hadamard: 1/R = limsup |cₖ|^(1/k). Sayısal olarak: log|cₖ| ≈ sabit − k log R, eğimden R.
 * Sıfır katsayılar (1/(1 + z²)'nin tek dereceleri) için her k'da son 4 katsayının en büyüğü alınır.
 * İki pencere karşılaştırılır: tam fonksiyonda (eᶻ) tahmin pencere büyüdükçe büyümeye devam eder.
 */
export function katsayidanYaricap(c: KSeri): KatsayiYaricap {
  const n = c.length - 1;
  const L = c.map(mutlak);
  // Polinomda katsayılar dereceden sonra tam 0 (seri hesabı sıfırları tam taşır)
  const sifirdan = L.findLastIndex((v) => v > 1e-300);
  if (sifirdan < n * 0.4) return { R: Infinity, R1: Infinity, R2: Infinity, polinom: true };
  const zarf = (i: number) => Math.log(Math.max(...L.slice(Math.max(0, i - 3), i + 1), 1e-300));
  const egim = (a: number, b: number) => (zarf(b) - zarf(a)) / (b - a);
  const q = Math.floor(n / 4);
  const R1 = Math.exp(-egim(q, 2 * q));
  const R2 = Math.exp(-egim(2 * q, n));
  const R = R2 > 1.25 * R1 && R2 > 1 ? Infinity : R2;
  return { R, R1, R2, polinom: false };
}

export interface KuvvetSerisi {
  katsayilar: KSeri;
  /** Katsayılardan */
  katsayi: KatsayiYaricap;
  /** Tekil noktalardan */
  tekiller: Tekil[];
  enYakin: Tekil | null;
  Rtekil: number;
  /** Aranan bölgede tekil nokta yoksa R en az bu kadar */
  enAz: number;
}

/**
 * f'nin a merkezli kuvvet serisi: n terim (çizim için) ve 120 terimlik katsayı tahmini, tekil
 * noktalar `bolge` içinde aranır.
 */
export function kuvvetSerisi(agac: Dugum, p: Parametreler, a: K, n: number, bolge: KGorunum): KuvvetSerisi {
  const deg = Object.fromEntries(Object.entries(p).map(([x, v]) => [x, k(v)]));
  const uzun = kTaylorKatsayilari(agac, a, 120, deg);
  const katsayilar = uzun.slice(0, n + 1);
  const katsayi = uzun.every((c) => Number.isFinite(c.re) && Number.isFinite(c.im)) ? katsayidanYaricap(uzun) : { R: NaN, R1: NaN, R2: NaN, polinom: false };
  const tekiller = tekilNoktalar(agac, p, bolge);
  let enYakin: Tekil | null = null;
  let Rtekil = Infinity;
  for (const t of tekiller) {
    const d = mutlak(cikar(t.z, a));
    if (d < Rtekil) [Rtekil, enYakin] = [d, t];
  }
  // a'dan bölgenin en yakın kenarına uzaklık: tekil nokta bulunamadıysa R en az bu
  const enAz = Math.max(0, Math.min(a.re - bolge.x0, bolge.x1 - a.re, a.im - bolge.y0, bolge.y1 - a.im));
  return { katsayilar, katsayi, tekiller, enYakin, Rtekil, enAz };
}

// ---------------------------------------------------------------------------------------------
//  Hazır örnekler
// ---------------------------------------------------------------------------------------------

export type SMod = 'sayi' | 'kuvvet';
export interface SOrnek {
  id: string;
  ad: string;
  mod: SMod;
  a?: string;
  b?: string;
  n0?: number;
  N?: number;
  parametreler?: Parametreler;
  /** bilinen toplam (metin ve sayı) */
  bilinen?: [string, number];
  bilinenB?: [string, number];
  f?: string;
  merkez?: [number, number];
  derece?: number;
  gor?: [number, number, number, number];
}

export const SORNEKLER: SOrnek[] = [
  { id: 'harmonik', ad: 'Harmonik 1/n ve 1/n²', mod: 'sayi', a: '1/n', b: '1/n^2', N: 60, bilinenB: ['\\pi^2/6', Math.PI ** 2 / 6] },
  { id: 'pseri', ad: 'p-serisi 1/nᵖ', mod: 'sayi', a: '1/n^p', parametreler: { p: 1.5 }, N: 60 },
  { id: 'alterne', ad: 'Alterne harmonik (−1)ⁿ⁺¹/n', mod: 'sayi', a: '(-1)^(n+1)/n', N: 40, bilinen: ['\\ln 2', Math.LN2] },
  { id: 'leibniz', ad: 'Leibniz: (−1)ⁿ/(2n + 1)', mod: 'sayi', a: '(-1)^n/(2n + 1)', n0: 0, N: 40, bilinen: ['\\pi/4', Math.PI / 4] },
  { id: 'geometrik', ad: 'Geometrik rⁿ', mod: 'sayi', a: 'r^n', n0: 0, parametreler: { r: 0.6 }, N: 30 },
  { id: 'faktoriyel', ad: '1/n!', mod: 'sayi', a: '1/n!', n0: 0, N: 15, bilinen: ['e', Math.E] },
  { id: 'teleskop', ad: '1/(n(n + 1))', mod: 'sayi', a: '1/(n*(n + 1))', N: 40, bilinen: ['1', 1] },
  { id: 'n2n', ad: 'n/2ⁿ', mod: 'sayi', a: 'n/2^n', N: 30, bilinen: ['2', 2] },
  { id: 'lorentz', ad: '1/(1 + z²): neden R = 1', mod: 'kuvvet', f: '1/(1 + z^2)', merkez: [0, 0], derece: 12 },
  { id: 'log', ad: 'log(1 + z)', mod: 'kuvvet', f: 'log(1 + z)', merkez: [0, 0], derece: 12 },
  { id: 'ters', ad: '1/(1 − z)', mod: 'kuvvet', f: '1/(1 - z)', merkez: [0, 0], derece: 10 },
  { id: 'exp', ad: 'eᶻ: her yerde', mod: 'kuvvet', f: 'exp(z)', merkez: [0, 0], derece: 10, gor: [-4, 4, -3, 3] },
  { id: 'tan', ad: 'tan z: R = π/2', mod: 'kuvvet', f: 'tan(z)', merkez: [0, 0], derece: 9, gor: [-3, 3, -2.2, 2.2] },
  { id: 'bernoulli', ad: 'z/(eᶻ − 1): R = 2π', mod: 'kuvvet', f: 'z/(exp(z) - 1)', merkez: [0, 0], derece: 14, gor: [-9, 9, -8, 8] },
  { id: 'karekok', ad: '√(1 + z)', mod: 'kuvvet', f: 'sqrt(1 + z)', merkez: [0.5, 0], derece: 10 },
];
export const sOrnekBul = (id: string) => SORNEKLER.find((o) => o.id === id);
