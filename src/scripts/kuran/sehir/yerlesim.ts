// KURAN · ŞEHİR YÜRÜYÜŞÜ · TEMSİLÎ YERLEŞİM (v0.31). Saf modül.
// Evlerin yeri, sayısı ve biçimi kaynaklarda yoktur: burada tohumlu rastgelelikle, yalnız şu kısıtlarla dağıtılır:
//  - eğim elverişli (yamaçta ev yok), Kâbe çevresi (Mesâ alanı) boş, Sa'y yolu ve bilinen yapılar boş,
//  - Kâbe'ye yaklaştıkça sıklaşır, uzaklaştıkça seyrelir; evler en çok vadi tabanı ve alçak etekte.
// Çıkan her ev "temsilî"dir.
import type { Zemin } from './zemin.ts';

export type EvTuru = 'kerpic' | 'tas' | 'saz' | 'cadir';
export interface Ev {
  tur: EvTuru;
  x: number;
  y: number;
  /** zemin (en düşük köşe), Kâbe'ye göre m */
  z: number;
  /** kuzeyden doğuya derece: ön yüz (kapı) bu yöne bakar */
  yon: number;
  /** boy (doğu-batı yönünde, yon=0'da), en (kuzey-güney), yükseklik m */
  boy: number;
  en: number;
  yuk: number;
  /** 0–1 renk varyasyonu */
  ton: number;
}

export function rastgele(tohum: number) {
  let a = tohum >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Bir noktanın bir çizgi dizisine uzaklığı (m). */
export function cizgiUzakligi(px: number, py: number, yol: [number, number][]): number {
  let en = Infinity;
  for (let i = 0; i < yol.length - 1; i++) {
    const [ax, ay] = yol[i];
    const [bx, by] = yol[i + 1];
    const dx = bx - ax;
    const dy = by - ay;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
    en = Math.min(en, Math.hypot(px - (ax + t * dx), py - (ay + t * dy)));
  }
  return en;
}

export interface YerlesimGirdi {
  zemin: Zemin;
  tohum: number;
  /** üst sınır */
  adet?: number;
  /** boş bırakılacak daireler: [x, y, r] */
  yasak?: [number, number, number][];
  /** boş bırakılacak yollar ve genişlikleri */
  yollar?: { yol: [number, number][]; yari: number }[];
}

export const BOSLUK_KABE = 48; // Kâbe çevresi (Matâf ve açık alan) m. Kaynaklar evlerin Kâbe'ye yakın durduğunu, çevrede tavaf için yer bırakıldığını söyler; genişlik yorumdur.
export const EN_FAZLA_EGIM = 0.13; // ≈ 7,4°
export const EN_YUKSEK_EV = 4.2; // m: kaynaklara göre evler Kâbe'den (≈8,6 m) alçaktır

export function evleriDagit({ zemin, tohum, adet = 1100, yasak = [], yollar = [] }: YerlesimGirdi): Ev[] {
  const r = rastgele(tohum);
  const evler: Ev[] = [];
  const hucre = 9;
  const izgara = new Map<string, number>();
  const anahtar = (x: number, y: number) => `${Math.floor(x / hucre)},${Math.floor(y / hucre)}`;
  let deneme = 0;
  while (evler.length < adet && deneme < 120000) {
    deneme++;
    // Kâbe'den uzaklık: yoğunluk üstel azalır
    const u = BOSLUK_KABE + -Math.log(1 - r() * 0.985) * 330;
    if (u > 1500) continue;
    const a = r() * Math.PI * 2;
    const x = Math.sin(a) * u;
    const y = Math.cos(a) * u;
    if (!zemin.icinde(x, y)) continue;
    // eğim: 6 m'de merkezi fark
    const gx = (zemin.govde(x + 3, y) - zemin.govde(x - 3, y)) / 6;
    const gy = (zemin.govde(x, y + 3) - zemin.govde(x, y - 3)) / 6;
    const egim = Math.hypot(gx, gy);
    if (egim > EN_FAZLA_EGIM) continue;
    // yüksek yerlerde seyrelme: vadi tabanı ve alçak etek tercih edilir
    const h = zemin.govde(x, y);
    if (h > 55 && r() < 0.85) continue;
    if (h > 90) continue;
    if (yasak.some(([qx, qy, qr]) => Math.hypot(x - qx, y - qy) < qr)) continue;
    if (yollar.some((s) => cizgiUzakligi(x, y, s.yol) < s.yari)) continue;
    // en yakın ev ≥ 9 m
    const ci = Math.floor(x / hucre);
    const cj = Math.floor(y / hucre);
    let cakisma = false;
    for (let di = -1; di <= 1 && !cakisma; di++)
      for (let dj = -1; dj <= 1 && !cakisma; dj++) {
        const k = izgara.get(`${ci + di},${cj + dj}`);
        if (k === undefined) continue;
        if (Math.hypot(evler[k].x - x, evler[k].y - y) < hucre) cakisma = true;
      }
    if (cakisma) continue;
    // tür: çadır, saz/hasır, kerpiç, taş (taş az; kaynaklarda nadir)
    const p = r();
    const uzak = Math.min(1, u / 900);
    const tur: EvTuru = p < 0.34 + 0.12 * uzak ? 'cadir' : p < 0.6 + 0.08 * uzak ? 'saz' : p < 0.9 ? 'kerpic' : 'tas';
    // yön: kapı aşağı yamaca ya da rastgele; küçük sapma
    const aci = egim > 0.02 ? Math.atan2(gx, gy) * (180 / Math.PI) + 180 : r() * 360;
    const yon = aci + (r() - 0.5) * 50;
    let boy: number, en: number, yuk: number;
    if (tur === 'cadir') {
      boy = 4 + r() * 4.5;
      en = 3 + r() * 2.2;
      yuk = 1.8 + r() * 0.5;
    } else if (tur === 'saz') {
      boy = 3 + r() * 2.5;
      en = 3 + r() * 2;
      yuk = 1.9 + r() * 0.6;
    } else if (tur === 'kerpic') {
      boy = 4.5 + r() * 3.5;
      en = 3.8 + r() * 2.8;
      yuk = 2.4 + r() * 1.1;
    } else {
      boy = 4.5 + r() * 3;
      en = 4 + r() * 2.5;
      yuk = 2.6 + r() * 1.2;
    }
    yuk = Math.min(yuk, EN_YUKSEK_EV);
    // zemin = ayak izi köşelerinin en düşüğü
    const c = Math.cos((yon * Math.PI) / 180);
    const s = Math.sin((yon * Math.PI) / 180);
    let zmin = Infinity;
    for (const [a1, b1] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) {
      const px = x + (a1 * boy * 0.5) * c + (b1 * en * 0.5) * s;
      const py = y - (a1 * boy * 0.5) * s + (b1 * en * 0.5) * c;
      zmin = Math.min(zmin, zemin.govde(px, py));
    }
    izgara.set(anahtar(x, y), evler.length);
    evler.push({ tur, x, y, z: zmin, yon, boy, en, yuk, ton: r() });
  }
  return evler;
}

/** Bir evin ayak izi için "kutu engel" parametreleri (yurume.ts ile uyumlu: yon = kuzeyden doğuya derece). */
export const evEngeli = (e: Ev) => ({ tur: 'kutu' as const, x: e.x, y: e.y, yariX: e.boy / 2, yariY: e.en / 2, yon: e.yon });
