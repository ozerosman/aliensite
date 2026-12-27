// İVMELİ YOLCULUK, hesap: sabit öz ivmeyle yolun yarısına kadar hızlanıp dönerek yavaşlama.
// Birimler: ışık yılı (ly) ve Jülyen yılı (365,25 gün), c = 1. Saf fonksiyonlar, DOM yok.
// Test: tests/ivmeli.test.ts
import { C, hizdan } from './hesap.ts';

/** Jülyen yılı (saniye): 365,25 × 86 400 s. */
export const YIL_SN = 365.25 * 86_400;
/** Standart yerçekimi ivmesi (m/s²). */
export const G_SI = 9.80665;
/** 1 g ivmenin ışık yılı / yıl² (1/yıl) birimindeki değeri (~1,0323). */
export const G_YIL = (G_SI * YIL_SN) / C;

export interface Hedef {
  id: string;
  ad: string;
  /** Yaklaşık uzaklık (ışık yılı). */
  uzaklik: number;
}

/** Yaklaşık uzaklıklarla dört gök hedefi (ışık yılı). */
export const HEDEFLER: readonly Hedef[] = [
  { id: 'alfa-centauri', ad: 'Alfa Centauri', uzaklik: 4.37 },
  { id: 'vega', ad: 'Vega', uzaklik: 25 },
  { id: 'galaksi-merkezi', ad: 'Galaksinin merkezi', uzaklik: 26_000 },
  { id: 'andromeda', ad: 'Andromeda', uzaklik: 2_500_000 },
];

export interface YolculukOzeti {
  /** Gezginin toplam özzamanı τ (yıl). */
  gezgin: number;
  /** Dünya'da geçen toplam süre t (yıl). */
  dunya: number;
  /** Yolun ortasındaki en büyük Lorentz çarpanı γ. */
  enBuyukGama: number;
  /** Yolun ortasındaki en büyük hız (c biriminde). */
  enBuyukHiz: number;
  /** En büyük hızın 1'e (ışık hızına) olan farkı: 1 − v = 1 / (γ² (1 + v)). */
  enKucukFark: number;
}

export interface AnlikDurum {
  /** Gezginin saati τ (yıl). */
  tau: number;
  /** Dünya'nın saati t (yıl). */
  t: number;
  /** Dünya'dan uzaklık x (ışık yılı). */
  x: number;
  /** Anlık hız v (c biriminde). */
  v: number;
  /** Anlık Lorentz çarpanı γ = cosh(aτ'). */
  gama: number;
  /** Işık hızına kalan fark: 1 − v = 1 / (γ² (1 + v)). */
  birEksiV: number;
  /** İtiş yönü: +1 hızlanma (ilk yarı), −1 yavaşlama (ikinci yarı). */
  itis: 1 | -1;
}

/** g katını ışık yılı / yıl² birimine çevirir. */
export const ivmeG = (gKat: number): number => gKat * G_YIL;

/**
 * 1 − v farkını v'den çıkarmadan γ üzerinden hesaplar:
 * 1 − v = (1 − v²) / (1 + v) = 1 / (γ² (1 + v)).
 */
export const isigaFark = (gama: number, v: number): number => 1 / (gama * gama * (1 + v));

/** arcosh(1 + y) için küçük y değerlerinde basamak kaybı yapmayan biçim. */
const arcoshBirArti = (y: number): number => 2 * Math.asinh(Math.sqrt(Math.max(0, y) / 2));

/**
 * Tek yön sabit a ivmesiyle (dönüşsüz) τ özzamanındaki hızlanma durumu.
 * a: 1/yıl biriminde öz ivme.
 */
export function hizlanma(tau: number, a: number): Omit<AnlikDurum, 'itis'> {
  const s = Math.max(0, tau);
  const u = a * s;
  const v = hizdan(u);
  const gama = Math.cosh(u);
  // cosh(u) − 1 = 2 sinh²(u/2), küçük u'da basamak kaybını önler.
  const shYari = Math.sinh(u / 2);
  const x = (2 * shYari * shYari) / a;
  const t = Math.sinh(u) / a;
  return { tau: s, t, x, v, gama, birEksiV: isigaFark(gama, v) };
}

/**
 * d uzaklığındaki hedefe, yolun ortasında (d/2) dönerek sabit a öz ivmesiyle
 * yapılan yolculuğun toplam süreleri ve ortadaki tepe değerleri.
 */
export function yolculukOzeti(d: number, a: number): YolculukOzeti {
  if (!(d > 0) || !(a > 0)) {
    return { gezgin: 0, dunya: 0, enBuyukGama: 1, enBuyukHiz: 0, enKucukFark: 1 };
  }
  const y = (a * d) / 2;
  const enBuyukGama = 1 + y;
  const yariTau = arcoshBirArti(y) / a;
  const gezgin = 2 * yariTau;
  const dunya = 2 * Math.sqrt((d / 2) ** 2 + d / a);
  const enBuyukHiz = hizdan(a * yariTau);
  const enKucukFark = isigaFark(enBuyukGama, enBuyukHiz);
  return { gezgin, dunya, enBuyukGama, enBuyukHiz, enKucukFark };
}

/**
 * Yolun herhangi bir τ özzamanındaki konumu, Dünya zamanı, hızı ve γ'sı.
 * İlk yarı sabit +a ile hızlanma, ikinci yarı birincinin aynadaki hâli (−a ile yavaşlama).
 */
export function durum(tau: number, d: number, a: number): AnlikDurum {
  const oz = yolculukOzeti(d, a);
  if (oz.gezgin <= 0) {
    return { tau: 0, t: 0, x: 0, v: 0, gama: 1, birEksiV: 1, itis: 1 };
  }
  const s = Math.max(0, Math.min(oz.gezgin, tau));
  const yariTau = oz.gezgin / 2;
  if (s <= yariTau) {
    const h = hizlanma(s, a);
    return { ...h, itis: 1 };
  }
  const kalan = oz.gezgin - s;
  const h = hizlanma(kalan, a);
  return {
    tau: s,
    t: oz.dunya - h.t,
    x: d - h.x,
    v: h.v,
    gama: h.gama,
    birEksiV: h.birEksiV,
    itis: -1,
  };
}

const UST_RAKAM: Record<string, string> = {
  '-': '⁻',
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
};

const ustYazi = (n: number): string =>
  String(n)
    .split('')
    .map((k) => UST_RAKAM[k] ?? k)
    .join('');

/** Türkçe ondalık virgül ve binlik boşluk biçimleme. */
export function trSayi(deger: number, basamak = 2): string {
  const eksi = deger < 0 ? '−' : '';
  const [tam, kesir] = Math.abs(deger).toFixed(basamak).split('.');
  const gruplu = tam.replace(/\B(?=(\d{3})+(?!\d))/g, '\u202F');
  return kesir !== undefined ? `${eksi}${gruplu},${kesir}` : `${eksi}${gruplu}`;
}

/**
 * Hız gösterimi: 0,99c'ye kadar doğrudan c katı; 0,99c'yi geçince
 * "ışık hızının 3·10⁻¹³ kadar altında" biçiminde yazar.
 */
export function hizMetni(v: number, birEksiV: number): string {
  if (v <= 0.99) return `${trSayi(v, 4)} c`;
  if (!(birEksiV > 0)) return 'ışık hızının hemen altında';
  const us = Math.floor(Math.log10(birEksiV));
  let katsayi = birEksiV / 10 ** us;
  let yuvarlak = Number(katsayi.toFixed(1));
  let gosterUs = us;
  if (yuvarlak >= 10) {
    yuvarlak = 1;
    gosterUs += 1;
  }
  const katMetin = Number.isInteger(yuvarlak)
    ? String(yuvarlak)
    : yuvarlak.toFixed(1).replace('.', ',');
  return `ışık hızının ${katMetin}·10${ustYazi(gosterUs)} kadar altında`;
}
