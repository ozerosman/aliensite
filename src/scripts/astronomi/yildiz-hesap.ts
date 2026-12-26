// YILDIZLARIN HARİTASI, hesap (v0.50.0): renkten sıcaklık, uzaklık ve parlaklıktan ışınım gücü, ikisinden yarıçap. Test: tests/yildiz-hesap.test.ts
// Renk → sıcaklık ve bolometrik düzeltme: Flower 1996; düzeltilmiş katsayılar Torres 2010 (AJ 140, 1158), Tablo 1 ve 2.
// Kırmızı cüceler: Pecaut ve Mamajek 2013 (ApJS 208, 9), Tablo 4; Flower'ın bağıntısı devlere göre olduğu için onlarda yanılıyor.
// Yıldızlararası tozun kızartması hesaba katılmaz; beyaz cüceler ve en soğuk cüceler için sonuç kabadır.

const polinom = (k: number[], x: number) => k.reduceRight((a, c) => a * x + c, 0);
const T_CUCE = [3.979145106714099, -0.654992268598245, 1.740690042385095, -4.608815154057166, 6.792599779944473, -5.396909891322525, 2.19297037652249, -0.359495739295671];
const T_USTDEV = [4.012559732366214, -1.055043117465989, 2.133394538571825, -2.459769794654992, 1.349423943497744, -0.283942579112032];
const BC: [number, number[]][] = [
  [3.7, [-0.190537291496456e5, 0.155144866764412e5, -0.421278819301717e4, 0.381476328422343e3]],
  [3.9, [-0.370510203809015e5, 0.385672629965804e5, -0.150651486316025e5, 0.261724637119416e4, -0.170623810323864e3]],
  [99, [-0.118115450538963e6, 0.137145973583929e6, -0.636233812100225e5, 0.147412923562646e5, -0.170587278406872e4, 0.78873172180499e2]],
];
/** Flower 1996 ölçeğinde Güneş'in bolometrik mutlak parlaklığı (Torres 2010) */
export const GUNES_MBOL = 4.73, GUNES_T = 5772;

/** B−V renginden yüzey sıcaklığı (K). Bağıntı −0,35 ile 1,8 arasında geçerli; dışı uca sabitlenir. */
export const sicaklik = (bv: number, ustdev = false) => 10 ** polinom(ustdev ? T_USTDEV : T_CUCE, Math.max(-0.3, Math.min(ustdev ? 1.7 : 1.8, bv)));
export function bolometrik(T: number): number { const l = Math.log10(T); return polinom(BC.find(([s]) => l < s)![1], l); }
/** Görünen parlaklık ve uzaklıktan (parsek) mutlak parlaklık: yıldızı 10 parseğe koysak ne kadar parlak görünürdü */
export const mutlak = (m: number, pc: number) => m - 5 * Math.log10(pc / 10);
/** Güneş'e göre ışınım gücü */
export const guc = (MV: number, T: number) => 10 ** (0.4 * (GUNES_MBOL - MV - bolometrik(T)));
/** Güneş'e göre yarıçap: L = R²·(T/T☉)⁴ */
export const yaricap = (L: number, T: number) => Math.sqrt(L) * (GUNES_T / T) ** 2;
/** Yaklaşık: ana koldaki ömür. Yakıt ~ M, harcama ~ L, L ~ M^3,5 → t ~ L^(−5/7); Güneş için 10 milyar yıl. */
export const omurMyr = (L: number) => 1e4 * L ** (-5 / 7);

/** [B−V, T, BC]: K0V–M8V cüceler */
const CUCE: [number, number, number][] = [[0.816, 5280, -0.22], [0.893, 5040, -0.29], [0.99, 4840, -0.41], [1.1, 4620, -0.55], [1.257, 4200, -0.86], [1.336, 4050, -1], [1.431, 3850, -1.3], [1.484, 3680, -1.53], [1.5, 3550, -1.65], [1.544, 3400, -1.97], [1.661, 3200, -2.59], [1.874, 3050, -3.28], [2, 2800, -4.36], [2.13, 2570, -5.66]];
function cuce(bv: number): [number, number] {
  const x = Math.min(CUCE[CUCE.length - 1][0], Math.max(CUCE[0][0], bv)), i = Math.max(1, CUCE.findIndex((c) => c[0] >= x)), a = CUCE[i - 1], b = CUCE[i], u = (x - a[0]) / (b[0] - a[0]);
  return [a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
}

/** Çıplak göz sınırı (6,5 kadir): yıldız buradan daha uzakta olsa göremezdik (parsek) */
export const gozMenzili = (MV: number) => 10 ** ((6.5 - MV + 5) / 5);

export type Tur = 'ana-kol' | 'dev' | 'ustdev' | 'beyaz-cuce' | 'ara';
export interface HYildiz { T: number; L: number; R: number; MV: number; tur: Tur }
/** m: görünen parlaklık (kadir), bv: B−V rengi, pc: uzaklık (parsek) */
export function hesapla(m: number, bv: number, pc: number): HYildiz {
  const MV = mutlak(m, pc), kirmizi = MV > 5.3 && bv >= CUCE[0][0] && !(MV > 13 && bv < 1.1);
  let T: number, L: number;
  if (kirmizi) { const [t, bc] = cuce(bv); T = t; L = 10 ** (0.4 * (GUNES_MBOL - MV - bc)); } else { T = sicaklik(bv, MV < -4.5); L = guc(MV, T); }
  const R = yaricap(L, T), fark = Math.log10(L) - anaKol(Math.log10(T));
  const tur: Tur = R < 0.04 ? 'beyaz-cuce' : Math.abs(fark) < 0.8 && (T > 5600 || L < 3) ? 'ana-kol' : R > 60 && L > 8000 ? 'ustdev' : fark > 0 && R > 4 ? 'dev' : 'ara';
  return { T, L, R, MV, tur };
}

/** Ana kolun ortası (log T, log L): sıcak uçta bu sayfadaki yıldızların alt çeyreği, soğuk uçta 10 parsek içindeki cücelerin ortancası. */
export const ANA_KOL: [number, number][] = [[4.5, 4.6], [4.35, 4], [4.25, 3.35], [4.15, 2.72], [4.05, 2.06], [3.975, 1.57], [3.925, 1.3], [3.875, 1.01], [3.825, 0.68], [3.76, 0], [3.7, -0.45], [3.64, -0.85], [3.58, -1.3], [3.53, -1.9], [3.48, -2.7], [3.43, -3.2]];
export function anaKol(logT: number): number {
  const i = Math.min(ANA_KOL.length - 1, Math.max(1, ANA_KOL.findIndex((n) => n[0] <= logT))), a = ANA_KOL[logT < ANA_KOL[ANA_KOL.length - 1][0] ? ANA_KOL.length - 2 : i - 1], b = ANA_KOL[logT < ANA_KOL[ANA_KOL.length - 1][0] ? ANA_KOL.length - 1 : i];
  return a[1] + ((logT - a[0]) / (b[0] - a[0])) * (b[1] - a[1]);
}
