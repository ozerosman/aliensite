// GÖBEKLİTEPE 3B: HESAP KATMANI (v0.18.1). DOM ve Three.js yok; sahne bu sayıları kullanır, testler burayı sınar.
//
// Koordinatlar: x doğu, y kuzey, z yukarı (metre). Yön: kuzeyden doğuya doğru derece (kuzey 0, doğu 90).
import { rastgele } from './gokyuzu.ts';

export interface Nokta {
  x: number;
  y: number;
}
const RAD = Math.PI / 180;

export const mesafe = (a: Nokta, b: Nokta) => Math.hypot(a.x - b.x, a.y - b.y);

// ---------------------------------------------------------------------------------------------
// Güneş ve gölge
// ---------------------------------------------------------------------------------------------

/** Güneşe doğru birim vektör (x doğu, y kuzey, z yukarı). */
export function gunesVektoru(yon: number, yuk: number): [number, number, number] {
  const c = Math.cos(yuk * RAD);
  return [Math.sin(yon * RAD) * c, Math.cos(yon * RAD) * c, Math.sin(yuk * RAD)];
}

/** h metre yüksekliğindeki bir noktanın yere düşen gölgesinin uzaklığı: h / tan(yükseklik). Güneş ufuktaysa sonsuz. */
export function golgeBoyu(h: number, yuk: number): number {
  return yuk <= 0 ? Infinity : h / Math.tan(yuk * RAD);
}

/** Tepe noktası (x, y) ve yüksekliği h olan çubuğun gölge ucu. Güneş ufkun altındaysa ya da 1,5°'den alçaksa null (uç çok uzağa gider). */
export function golgeUcu(taban: Nokta, h: number, yon: number, yuk: number): Nokta | null {
  if (yuk < 1.5) return null;
  const b = golgeBoyu(h, yuk);
  // Gölge güneşin ters yönüne düşer
  return { x: taban.x - b * Math.sin(yon * RAD), y: taban.y - b * Math.cos(yon * RAD) };
}

/** Yerel saat (UTC+3, Türkiye sabit saat) → UTC milisaniye. gun: 1 Ocak = 1. */
export function yerelZaman(yil: number, gun: number, saat: number, utcFarki = 3): number {
  return Date.UTC(yil, 0, 1) + (gun - 1) * 86400000 + (saat - utcFarki) * 3600000;
}

/** Yılın gün numarası (1 Ocak = 1) → "25 Aralık" gibi. */
export function gunYazi(yil: number, gun: number): string {
  const d = new Date(Date.UTC(yil, 0, 1) + (gun - 1) * 86400000);
  const aylar = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  return `${d.getUTCDate()} ${aylar[d.getUTCMonth()]}`;
}

export function saatYazi(saat: number): string {
  const t = Math.round(saat * 60);
  return `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}

// ---------------------------------------------------------------------------------------------
// Üçgen: B, C ve D merkezleri (Haklay ve Gopher, 2020)
// ---------------------------------------------------------------------------------------------

/** Makalenin bulduğu kenar uzunluğu (m, yaklaşık) ve bildirdiği bozulma sınırı. */
export const MAKALE_KENAR = 19.25;
export const MAKALE_BOZULMA = 0.015;

/** Köşe yarıçapına göre kenarı verilen ideal eşkenar üçgen: B batıda, C doğuda (taban), D kuzeyde (tepe). */
export function idealUcgen(kenar = MAKALE_KENAR): { B: Nokta; C: Nokta; D: Nokta } {
  return { B: { x: -kenar / 2, y: 0 }, C: { x: kenar / 2, y: 0 }, D: { x: 0, y: (kenar * Math.sqrt(3)) / 2 } };
}

export interface UcgenOlcusu {
  kenarlar: [number, number, number];
  ortalama: number;
  /** (en uzun − en kısa) / ortalama. Eşkenarda 0. */
  carpiklik: number;
  /** Üç iç açı (derece). Eşkenarda 60, 60, 60. */
  acilar: [number, number, number];
}

/** a-b, b-c, c-a kenarları ve açılar. Doğrusal (yozlaşmış) üçgende açılar NaN olabilir. */
export function ucgenOlcusu(a: Nokta, b: Nokta, c: Nokta): UcgenOlcusu {
  const ab = mesafe(a, b);
  const bc = mesafe(b, c);
  const ca = mesafe(c, a);
  const ort = (ab + bc + ca) / 3;
  const aci = (x: number, y: number, z: number) => Math.acos(Math.max(-1, Math.min(1, (x * x + y * y - z * z) / (2 * x * y)))) / RAD;
  return {
    kenarlar: [ab, bc, ca],
    ortalama: ort,
    carpiklik: (Math.max(ab, bc, ca) - Math.min(ab, bc, ca)) / ort,
    // a köşesindeki açı: ab ve ca kenarları arasında, karşısı bc
    acilar: [aci(ab, ca, bc), aci(ab, bc, ca), aci(bc, ca, ab)],
  };
}

export interface RastgeleSonuc {
  deneme: number;
  gecen: number;
  oran: number;
}

/**
 * Üç merkezi, kenarı alan metre olan bir karenin içine rastgele (düzgün dağılımla) atıp çarpıklığı sınırın altında kalanları sayar.
 * Yapılar üst üste binmesin diye en kısa kenar enAz'dan uzun olmalı (aksi hâlde sayılmaz, denemeye girmez).
 * Bu, "bu kadar eşkenar bir üçgen şansla ne sıklıkla çıkar?" sorusunun bu varsayımlar altındaki cevabıdır; makalenin kendi hesabı değildir.
 */
export function rastgeleUcgenDenemesi(deneme: number, sinir = MAKALE_BOZULMA, alan = 60, enAz = 12, tohum = 20200114): RastgeleSonuc {
  const r = rastgele(tohum);
  let gecerli = 0;
  let gecen = 0;
  while (gecerli < deneme) {
    const p: Nokta[] = [0, 1, 2].map(() => ({ x: r() * alan, y: r() * alan }));
    const o = ucgenOlcusu(p[0], p[1], p[2]);
    if (Math.min(...o.kenarlar) < enAz) continue;
    gecerli++;
    if (o.carpiklik < sinir) gecen++;
  }
  return { deneme, gecen, oran: gecen / deneme };
}

// ---------------------------------------------------------------------------------------------
// Dikilitaşların halkada yerleşimi
// ---------------------------------------------------------------------------------------------

/** Merkez çevresinde, yarıçap r'de, n eşit aralıklı nokta; baslangic radyan. Her nokta için merkeze bakan açı da döner. */
export function halkaNoktalari(merkez: Nokta, r: number, n: number, baslangic = Math.PI / 2): { x: number; y: number; aci: number }[] {
  return Array.from({ length: n }, (_, i) => {
    const t = baslangic + (2 * Math.PI * i) / n;
    return { x: merkez.x + r * Math.cos(t), y: merkez.y + r * Math.sin(t), aci: t };
  });
}
