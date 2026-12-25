// KURAN · ŞEHİR YÜRÜYÜŞÜ · ZEMİN (v0.31). Saf modül (DOM yok), testleri tests/kuran-sehir.test.ts'de.
//
// Yerel koordinat: orijin Kâbe, x doğu, y kuzey (metre). Sahne bunu y yukarı üç boyuta çevirir (x → x, y → −z).
// Yükseklik Kâbe'nin bulunduğu zemine göredir (Kâbe = 0 m); mutlak SRTM değeri HUD'da ayrıca yazılır.
//
// Dürüst notlar (haritada da yazar):
//  - Veri SRTM 1 yay saniye (Şubat 2000), yaklaşık 30 m. Bu 7. yüzyıl arazisi değil; modern Mekke'nin yakın geçmişi.
//  - SRTM bina yüksekliğini de ölçer. Şehir çekirdeğinde (≈1,5 km) yerel en düşük değerle ve yumuşatmayla bina
//    etkisi azaltılır; bu bir YORUMDUR. Çekirdekten uzakta veri olduğu gibi kullanılır.
//  - Kâbe çevresi (Mesâ'dan Matâf'a) düz kabul edilir: 30 m'lik veri orada yalnız bina gürültüsüdür.
//  - Metre altı kabartı (kum dalgaları, taşlık) TEMSİLÎdir: sabit tohumlu gürültü, veriden gelmez.
import { DER } from '../astro.ts';
import type { Dem } from '../arazi.ts';

export const R_YER = 6371000;
export const KABE = { enlem: 21.4225, boylam: 39.8262 };
const M_ENLEM = R_YER * DER;
export interface Merkez {
  enlem: number;
  boylam: number;
}
/** Bir şehrin merkezli yerel dönüşümü: orijin merkezdir (Mekke'de Kâbe, Medine'de Mescid-i Nebevî'nin ilk yeri). */
export function donusumKur(m: Merkez) {
  const mb = M_ENLEM * Math.cos(m.enlem * DER);
  return {
    yerelden: (boylam: number, enlem: number) => ({ x: (boylam - m.boylam) * mb, y: (enlem - m.enlem) * M_ENLEM }),
    cografiye: (x: number, y: number) => ({ boylam: m.boylam + x / mb, enlem: m.enlem + y / M_ENLEM }),
  };
}
const MEKKE_DON = donusumKur(KABE);
/** (boylam, enlem) → Kâbe merkezli (x doğu, y kuzey) metre. */
export const yerelden = MEKKE_DON.yerelden;
/** Kâbe merkezli metre → (boylam, enlem). */
export const cografiye = MEKKE_DON.cografiye;
/** Kâbe'den (uzaklık m, yön: kuzeyden doğuya derece) → yerel metre. */
export const kutupsal = (uzaklik: number, yon: number) => ({ x: uzaklik * Math.sin(yon * DER), y: uzaklik * Math.cos(yon * DER) });

const smooth = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Catmull-Rom (kübik) enterpolasyon, dört noktadan. */
const cr = (p0: number, p1: number, p2: number, p3: number, t: number) =>
  p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));

/** Izgara üzerinde kübik örnekleme; (fx, fy) hücre merkezi koordinatı (0 = ilk hücrenin merkezi). */
export function kubikOrnekle(d: Float32Array, w: number, h: number, fx: number, fy: number): number {
  const x = Math.max(0, Math.min(w - 1, fx));
  const y = Math.max(0, Math.min(h - 1, fy));
  const x1 = Math.floor(x);
  const y1 = Math.floor(y);
  const tx = x - x1;
  const ty = y - y1;
  const sat = (j: number) => {
    const jj = Math.max(0, Math.min(h - 1, j));
    const g = (i: number) => d[jj * w + Math.max(0, Math.min(w - 1, i))];
    return cr(g(x1 - 1), g(x1), g(x1 + 1), g(x1 + 2), tx);
  };
  return cr(sat(y1 - 1), sat(y1), sat(y1 + 1), sat(y1 + 2), ty);
}

/** Üç adımlık kutu bulanıklığı (kenarlar sıkıştırılır). */
function bulaniklastir(d: Float32Array, w: number, h: number): Float32Array {
  const a = new Float32Array(d.length);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      let s = 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) s += d[Math.max(0, Math.min(h - 1, j + dj)) * w + Math.max(0, Math.min(w - 1, i + di))];
      a[j * w + i] = s / 9;
    }
  return a;
}

/** Her hücre için komşuları arasındaki en düşük değer (bina tepelerini keser). */
function enDusuk3(d: Float32Array, w: number, h: number): Float32Array {
  const a = new Float32Array(d.length);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      let m = Infinity;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) m = Math.min(m, d[Math.max(0, Math.min(h - 1, j + dj)) * w + Math.max(0, Math.min(w - 1, i + di))]);
      a[j * w + i] = m;
    }
  return a;
}

/** Tohumlu, tekrarlanabilir değer gürültüsü (−1…1). */
function hash2(x: number, y: number, tohum: number): number {
  let h = (x * 374761393 + y * 668265263 + tohum * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return ((h >>> 0) / 4294967295) * 2 - 1;
}
export function degerGurultusu(x: number, y: number, tohum = 1): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const tx = x - xi;
  const ty = y - yi;
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);
  const a = hash2(xi, yi, tohum);
  const b = hash2(xi + 1, yi, tohum);
  const c = hash2(xi, yi + 1, tohum);
  const e = hash2(xi + 1, yi + 1, tohum);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + e) * sx * sy;
}

export interface ZeminAyar {
  /** Kâbe çevresinde tam düz: [yarıçap m, düzlüğün bittiği yarıçap m] */
  duz: [number, number];
  /** Bina etkisinin azaltıldığı çekirdek: [tam etki yarıçapı m, bittiği yarıçap m] */
  cekirdek: [number, number];
  /** Metre altı kabartı genliği (m); 0 kapatır. */
  mikroGenlik: number;
  tohum: number;
}
export const VARSAYILAN_ZEMIN: ZeminAyar = { duz: [90, 230], cekirdek: [1400, 2600], mikroGenlik: 0.3, tohum: 610 };

export interface Zemin {
  /** Kâbe'ye göre yükseklik (m), mikro kabartı dahil. */
  yukseklik(x: number, y: number): number;
  /** Mikro kabartısız, yumuşak yükseklik (m, Kâbe'ye göre). Bina etkisi azaltılmış. */
  govde(x: number, y: number): number;
  /** Ham SRTM yüksekliği (m, deniz üstü); verinin kendisi. */
  mutlak(x: number, y: number): number;
  /** Kâbe zemininin mutlak SRTM değeri (m) */
  ref: number;
  /** (x, y) veri kutusunun içinde mi */
  icinde(x: number, y: number): boolean;
  /** x, y sınırları (m): [x0, y0, x1, y1] */
  sinir: [number, number, number, number];
  /** Birim normal (x doğu, y kuzey, z yukarı) */
  normal(x: number, y: number, adim?: number): [number, number, number];
}

export function zeminKur(dem: Dem, ayar: ZeminAyar = VARSAYILAN_ZEMIN, merkez: Merkez = KABE): Zemin {
  const { yerelden, cografiye } = merkez === KABE ? MEKKE_DON : donusumKur(merkez);
  const { w, h } = dem;
  const [b0, e0, b1, e1] = dem.sinir;
  const ham = dem.yuk;
  // Bina etkisi azaltılmış ikinci katman: en düşük3 → üç kez bulanıklık.
  let yumusak = enDusuk3(ham, w, h);
  for (let i = 0; i < 3; i++) yumusak = bulaniklastir(yumusak, w, h);
  const fx = (boylam: number) => ((boylam - b0) / (b1 - b0)) * w - 0.5;
  const fy = (enlem: number) => ((e1 - enlem) / (e1 - e0)) * h - 0.5;
  const mutlak = (x: number, y: number) => {
    const c = cografiye(x, y);
    return kubikOrnekle(ham, w, h, fx(c.boylam), fy(c.enlem));
  };
  const yumusakMutlak = (x: number, y: number) => {
    const c = cografiye(x, y);
    return kubikOrnekle(yumusak, w, h, fx(c.boylam), fy(c.enlem));
  };
  // Kâbe zemini: çekirdeğin yumuşatılmış değeri (ham değer bina içeriyor olabilir).
  const ref = yumusakMutlak(0, 0);
  const govde = (x: number, y: number) => {
    const r = Math.hypot(x, y);
    const wc = 1 - smooth(ayar.cekirdek[0], ayar.cekirdek[1], r);
    const bazi = mutlak(x, y) * (1 - wc) + yumusakMutlak(x, y) * wc - ref;
    const wd = smooth(ayar.duz[0], ayar.duz[1], r);
    return bazi * wd;
  };
  const yukseklik = (x: number, y: number) => {
    const m = ayar.mikroGenlik;
    if (!m) return govde(x, y);
    const r = Math.hypot(x, y);
    const k = smooth(ayar.duz[0], ayar.duz[1], r);
    const g = 0.7 * degerGurultusu(x / 9, y / 9, ayar.tohum) + 0.3 * degerGurultusu(x / 3.3, y / 3.3, ayar.tohum + 7);
    return govde(x, y) + m * k * g;
  };
  const sol = yerelden(b0, e0);
  const sag = yerelden(b1, e1);
  return {
    yukseklik,
    govde,
    mutlak,
    ref,
    icinde: (x, y) => x >= sol.x && x <= sag.x && y >= sol.y && y <= sag.y,
    sinir: [sol.x, sol.y, sag.x, sag.y],
    normal(x, y, adim = 2) {
      const gx = (yukseklik(x + adim, y) - yukseklik(x - adim, y)) / (2 * adim);
      const gy = (yukseklik(x, y + adim) - yukseklik(x, y - adim)) / (2 * adim);
      const n = Math.hypot(gx, gy, 1);
      return [-gx / n, -gy / n, 1 / n];
    },
  };
}
