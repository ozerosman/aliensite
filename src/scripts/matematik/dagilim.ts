// Zarlardan çan eğrisi: ayrık konvolüsyon, Irwin–Hall (B-spline), Cauchy ve normal dağılım.
import { mulberry32 } from '../kubit/kubit-fizik.ts';

export type KaynakId = 'zar' | 'hileli' | 'duzgun' | 'cauchy';

export interface AyrikDagilim {
  min: number;
  max: number;
  olasilik: Float64Array;
}

export const ADIL_ZAR: readonly number[] = [1 / 6, 1 / 6, 1 / 6, 1 / 6, 1 / 6, 1 / 6];
export const HILELI_ZAR: readonly number[] = [0.1, 0.1, 0.1, 0.1, 0.1, 0.5];

/** Hata fonksiyonu erf(x) (Abramowitz & Stegun 7.1.26, hata < 1,5e-7). */
export function erf(x: number): number {
  const isaret = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const y =
    1 -
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t) *
      Math.exp(-ax * ax);
  return isaret * y;
}

/** Normal dağılım yoğunluk fonksiyonu. */
export function normalYogunluk(x: number, ort: number, ss: number): number {
  if (ss <= 0) return 0;
  const z = (x - ort) / ss;
  return Math.exp(-0.5 * z * z) / (ss * Math.sqrt(2 * Math.PI));
}

/** Normal dağılım birikimli fonksiyonu Φ((x - ort) / ss). */
export function normalBirikimli(x: number, ort: number, ss: number): number {
  if (ss <= 0) return x < ort ? 0 : 1;
  return 0.5 * (1 + erf((x - ort) / (ss * Math.SQRT2)));
}

/** Tek ayrık dağılımın ortalama ve varyansı (1..m değerleri için). */
export function ayrikMoment(tek: readonly number[]): { ortalama: number; varyans: number } {
  let ort = 0;
  let kareOrt = 0;
  for (let i = 0; i < tek.length; i++) {
    const k = i + 1;
    ort += k * tek[i];
    kareOrt += k * k * tek[i];
  }
  return { ortalama: ort, varyans: kareOrt - ort * ort };
}

/** 1..m değerli tek ayrık dağılımı n kez konvolüsyonla katlar. */
export function ayrikKatla(tek: readonly number[], n: number): AyrikDagilim {
  const m = tek.length;
  let mevcut = new Float64Array(tek);
  for (let adim = 2; adim <= n; adim++) {
    const sonraki = new Float64Array(mevcut.length + m - 1);
    for (let i = 0; i < mevcut.length; i++) {
      const p = mevcut[i];
      if (p === 0) continue;
      for (let j = 0; j < m; j++) {
        sonraki[i + j] += p * tek[j];
      }
    }
    mevcut = sonraki;
  }
  return { min: n, max: n * m, olasilik: mevcut };
}

/** n adil zarın toplamının tam dağılımı. */
export function zarTamDagilim(n: number): AyrikDagilim {
  return ayrikKatla(ADIL_ZAR, n);
}

/** n hileli zarın toplamının tam dağılımı. */
export function hileliZarTamDagilim(n: number): AyrikDagilim {
  return ayrikKatla(HILELI_ZAR, n);
}

/**
 * n adet [0, 1] düzgün rastgele sayının toplamının tam yoğunluğu (Irwin–Hall / kardinal B-spline).
 * Pozitif Cox–de Boor özyinelemesi ile n = 30'da bile sayısal iptal olmaz.
 */
export function duzgunToplamYogunluk(x: number, n: number): number {
  if (x < 0 || x > n) return 0;
  if (n === 1) return x >= 0 && x <= 1 ? 1 : 0;
  // M_1(x - j) için j = 0..n-1
  let onceki = new Float64Array(n);
  for (let j = 0; j < n; j++) {
    const u = x - j;
    onceki[j] = u >= 0 && u < 1 ? 1 : 0;
  }
  if (x === n) onceki[n - 1] = 1;
  for (let k = 2; k <= n; k++) {
    const simdi = new Float64Array(n - k + 1);
    for (let j = 0; j <= n - k; j++) {
      const u = x - j;
      simdi[j] = (u / (k - 1)) * onceki[j] + ((k - u) / (k - 1)) * onceki[j + 1];
    }
    onceki = simdi;
  }
  return onceki[0];
}

/** Standart Cauchy yoğunluk fonksiyonu: 1 / (pi * (1 + x²)). */
export function cauchyYogunluk(x: number): number {
  return 1 / (Math.PI * (1 + x * x));
}

/** Kaynak ve n için kuramsal ortalama ve standart sapma (Cauchy için null). */
export function kuramsalIstatistik(
  kaynak: KaynakId,
  n: number,
): { ortalama: number; ss: number } | null {
  if (kaynak === 'cauchy') return null;
  if (kaynak === 'zar') return { ortalama: 3.5 * n, ss: Math.sqrt((35 / 12) * n) };
  if (kaynak === 'hileli') return { ortalama: 4.5 * n, ss: Math.sqrt(3.25 * n) };
  return { ortalama: 0.5 * n, ss: Math.sqrt(n / 12) };
}

/**
 * Ayrık tam dağılım ile yarım kaydırmalı (k + 0,5) çan eğrisi birikimlisi arasındaki en büyük fark.
 */
export function canlaEnBuyukCdfFarki(dag: AyrikDagilim, ort: number, ss: number): number {
  let birikimli = 0;
  let enBuyuk = 0;
  for (let i = 0; i < dag.olasilik.length; i++) {
    birikimli += dag.olasilik[i];
    const k = dag.min + i;
    const can = normalBirikimli(k + 0.5, ort, ss);
    const fark = Math.abs(birikimli - can);
    if (fark > enBuyuk) enBuyuk = fark;
  }
  return enBuyuk;
}

/** Verilen kaynaktan tek bir deney (n sayının toplamı; Cauchy'de ortalaması) üretir. */
export function tekDeney(kaynak: KaynakId, n: number, rng: () => number): number {
  let toplam = 0;
  if (kaynak === 'zar') {
    for (let i = 0; i < n; i++) toplam += Math.floor(rng() * 6) + 1;
    return toplam;
  }
  if (kaynak === 'hileli') {
    for (let i = 0; i < n; i++) {
      const u = rng();
      toplam += u >= 0.5 ? 6 : Math.floor(u * 10) + 1;
    }
    return toplam;
  }
  if (kaynak === 'duzgun') {
    for (let i = 0; i < n; i++) toplam += rng();
    return toplam;
  }
  // Cauchy: n sayının ortalaması
  for (let i = 0; i < n; i++) {
    const u = 1e-9 + rng() * (1 - 2e-9);
    toplam += Math.tan(Math.PI * (u - 0.5));
  }
  return toplam / n;
}

/** Ham örnekleri saklamadan yalnız sayaç tutan histogram. */
export class HistogramSayac {
  readonly kaynak: KaynakId;
  readonly n: number;
  readonly min: number;
  readonly max: number;
  readonly kutuSayisi: number;
  readonly kutuGenisligi: number;
  readonly ayrik: boolean;

  readonly sayaclar: Float64Array;
  toplamOrnek = 0;
  altTasma = 0;
  ustTasma = 0;
  sonKutu = -1;

  private rng: () => number;

  constructor(kaynak: KaynakId, n: number, tohum = 2026, surekliKutu = 60, cauchyAralik = 6) {
    this.kaynak = kaynak;
    this.n = n;
    this.rng = mulberry32(tohum);

    if (kaynak === 'zar' || kaynak === 'hileli') {
      this.ayrik = true;
      this.min = n;
      this.max = 6 * n;
      this.kutuSayisi = 5 * n + 1;
      this.kutuGenisligi = 1;
    } else if (kaynak === 'duzgun') {
      this.ayrik = false;
      this.min = 0;
      this.max = n;
      this.kutuSayisi = surekliKutu;
      this.kutuGenisligi = n / surekliKutu;
    } else {
      this.ayrik = false;
      this.min = -cauchyAralik;
      this.max = cauchyAralik;
      this.kutuSayisi = surekliKutu;
      this.kutuGenisligi = (2 * cauchyAralik) / surekliKutu;
    }
    this.sayaclar = new Float64Array(this.kutuSayisi);
  }

  /** `adet` yeni deney çeker ve yalnız sayaçları artırır. */
  ekle(adet = 1): number {
    let son = -1;
    for (let k = 0; k < adet; k++) {
      const x = tekDeney(this.kaynak, this.n, this.rng);
      this.toplamOrnek++;
      if (this.ayrik) {
        const idx = Math.round(x) - this.min;
        if (idx >= 0 && idx < this.kutuSayisi) {
          this.sayaclar[idx]++;
          son = idx;
        }
      } else {
        if (x < this.min) {
          this.altTasma++;
        } else if (x >= this.max) {
          this.ustTasma++;
        } else {
          const idx = Math.floor((x - this.min) / this.kutuGenisligi);
          if (idx >= 0 && idx < this.kutuSayisi) {
            this.sayaclar[idx]++;
            son = idx;
          }
        }
      }
    }
    this.sonKutu = son;
    return son;
  }

  /** Histogramdan yaklaşık yüzdelik (q in [0, 1]) hesaplar. */
  yuzdelik(q: number): number {
    if (this.toplamOrnek === 0) return NaN;
    const hedef = q * this.toplamOrnek;
    let birikim = this.altTasma;
    if (hedef <= birikim) return this.min;
    for (let i = 0; i < this.kutuSayisi; i++) {
      const c = this.sayaclar[i];
      if (birikim + c >= hedef) {
        const oran = c > 0 ? (hedef - birikim) / c : 0;
        return this.ayrik ? this.min + i : this.min + (i + oran) * this.kutuGenisligi;
      }
      birikim += c;
    }
    return this.max;
  }
}
