// KURAN · ŞEHİR YÜRÜYÜŞÜ · TEMSİLÎ YERLEŞİM (v0.31). Saf modül.
// Evlerin yeri, sayısı ve biçimi kaynaklarda yoktur: burada tohumlu rastgelelikle, yalnız şu kısıtlarla dağıtılır:
//  - eğim elverişli (yamaçta ev yok), Kâbe çevresi (Mesâ alanı) boş, Sa'y yolu ve bilinen yapılar boş,
//  - Kâbe'ye yaklaştıkça sıklaşır, uzaklaştıkça seyrelir; evler en çok vadi tabanı ve alçak etekte.
// Çıkan her ev "temsilî"dir.
import type { Zemin } from './zemin.ts';
import type { Kume } from './katman.ts';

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
  /** önünde duvarlı avlu var mı (yalnız kerpiç ve taş evler) */
  avlu?: boolean;
  /** sıklaşan çekirdek mahallede mi (dar geçitli bloklar) */
  mahalle?: boolean;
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
  /** Verilmezse Kâbe çevresinde tek çekirdek mahalle (Mekke); verilirse her küme kendi ızgarasında kurulur (Medine). */
  kumeler?: Kume[];
}

export const MAHALLE_ADIM = 12; // m: ızgara adımı; ev + dar geçit
export const MAHALLE_YARICAP = 290; // m: sık mahallenin dış sınırı
export const BOSLUK_KABE = 48; // Kâbe çevresi (Matâf ve açık alan) m. Kaynaklar evlerin Kâbe'ye yakın durduğunu, çevrede tavaf için yer bırakıldığını söyler; genişlik yorumdur.
export const EN_FAZLA_EGIM = 0.13; // ≈ 7,4°
export const EN_YUKSEK_EV = 4.2; // m: kaynaklara göre evler Kâbe'den (≈8,6 m) alçaktır

export function evleriDagit({ zemin, tohum, adet = 2000, yasak = [], yollar = [], kumeler }: YerlesimGirdi): Ev[] {
  const r = rastgele(tohum);
  const evler: Ev[] = [];
  const hucre = 8;
  const izgara = new Map<string, number>();
  const anahtar = (x: number, y: number) => `${Math.floor(x / hucre)},${Math.floor(y / hucre)}`;
  let deneme = 0;
  // ——— Çekirdek mahalle: Kâbe'nin çevresinde döndürülmüş bir ızgarada sık bloklar; hücreler arası 3–5 m'lik dar geçitler, her 6–7 hücrede bir geniş yol ———
  // Yer, sıklık ve yön kaynaklarda yoktur (temsilî); kaynaklar yalnız evlerin Kâbe'ye yakın durduğunu söyler.
  const PITCH = MAHALLE_ADIM;
  // Mekke: Kâbe çevresinde tek küme; küme yoksa bu varsayılan kullanılır (görünüm değişmez)
  const KUME: Kume[] = kumeler ?? [{ merkez: [0, 0], yaricap: MAHALLE_YARICAP, bosluk: BOSLUK_KABE, aci: 23, bos: 0.16 }];
  let kTohum = tohum;
  const hx = (i: number, j: number) => {
    let h = Math.imul(i * 73856093 ^ j * 19349663 ^ kTohum, 0x2545f491) >>> 0;
    h ^= h >>> 15;
    return (h >>> 0) / 4294967296;
  };
  for (const [ki, km] of KUME.entries()) {
  kTohum = tohum + ki * 977;
  const ACI = km.aci * (Math.PI / 180);
  const ca = Math.cos(ACI);
  const sa = Math.sin(ACI);
  const R = Math.ceil(km.yaricap / PITCH);
  for (let i = -R; i <= R; i++)
    for (let j = -R; j <= R; j++) {
      if (evler.length >= adet) break;
      if (((i % 7) + 7) % 7 === 0 || ((j % 6) + 6) % 6 === 0) continue; // geniş yollar
      if (hx(i, j) < km.bos) continue; // boş hücre: avlu, ağıl, açıklık
      const ux = (i + (hx(i + 5, j) - 0.5) * 0.12) * PITCH;
      const uy = (j + (hx(i, j + 9) - 0.5) * 0.12) * PITCH;
      const x = ux * ca - uy * sa + km.merkez[0];
      const y = ux * sa + uy * ca + km.merkez[1];
      const u = Math.hypot(x - km.merkez[0], y - km.merkez[1]);
      if (u < km.bosluk + 3 || u > km.yaricap) continue;
      if (!zemin.icinde(x, y)) continue;
      const gx = (zemin.govde(x + 3, y) - zemin.govde(x - 3, y)) / 6;
      const gy = (zemin.govde(x, y + 3) - zemin.govde(x, y - 3)) / 6;
      if (Math.hypot(gx, gy) > EN_FAZLA_EGIM) continue;
      if (zemin.govde(x, y) > 75) continue;
      if (yasak.some(([qx, qy, qr]) => Math.hypot(x - qx, y - qy) < qr + 3)) continue;
      if (yollar.some((s) => cizgiUzakligi(x, y, s.yol) < s.yari)) continue;
      const k = hx(i * 3 + 1, j * 5 + 2);
      const tur: EvTuru = km.cadirOran !== undefined ? (k < km.cadirOran ? 'cadir' : 'saz') : k < 0.07 ? 'cadir' : k < 0.17 ? 'saz' : k < 0.72 ? 'kerpic' : 'tas';
      const avlu = (tur === 'kerpic' || tur === 'tas') && hx(i + 11, j + 3) < 0.35;
      // ev, hücrenin içinde; kapı en yakın dar geçide (hücre kenarlarından birine) bakar
      const yuz = Math.floor(hx(i + 2, j + 8) * 4);
      const taban = (ACI * 180) / Math.PI + yuz * 90 + (hx(i + 17, j + 1) - 0.5) * 12;
      const maxW = PITCH - 3.4 - (avlu ? 3.6 : 0);
      let boy: number, en: number, yuk: number;
      const v = hx(i + 31, j + 7);
      if (tur === 'cadir') {
        boy = 4 + v * 3.2;
        en = 3 + hx(i, j + 41) * 2;
        yuk = 2 + v * 0.4;
      } else if (tur === 'saz') {
        boy = 3 + v * 2.2;
        en = 3 + hx(i, j + 43) * 1.8;
        yuk = 1.9 + v * 0.5;
      } else {
        boy = Math.min(maxW + (avlu ? 0 : 1.2), 4.4 + v * 4.2);
        en = Math.min(PITCH - 3.2 - (avlu ? 4.0 : 0), 3.8 + hx(i, j + 47) * 3.6);
        yuk = 2.3 + hx(i + 13, j + 13) * 1.9;
      }
      yuk = Math.min(yuk, EN_YUKSEK_EV);
      const c1 = Math.cos((taban * Math.PI) / 180);
      const s1 = Math.sin((taban * Math.PI) / 180);
      let zmin = Infinity;
      for (const [a1, b1] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) {
        const px = x + (a1 * boy * 0.5) * c1 + (b1 * en * 0.5) * s1;
        const py = y - (a1 * boy * 0.5) * s1 + (b1 * en * 0.5) * c1;
        zmin = Math.min(zmin, zemin.govde(px, py));
      }
      izgara.set(anahtar(x, y), evler.length);
      evler.push({ tur, x, y, z: zmin, yon: taban, boy, en, yuk, ton: hx(i + 3, j + 3), avlu, mahalle: true });
    }
  }
  kTohum = tohum;
  while (evler.length < adet && deneme < 120000) {
    deneme++;
    // Kâbe'den uzaklık: yoğunluk üstel azalır
    // Çok kümeli şehirde (Medine) önce bir küme seçilir; tek kümede r() çağrı sırası aynı kalır (Mekke değişmez)
    const sk = KUME.length > 1 ? KUME[Math.floor(r() * KUME.length)] : KUME[0];
    const u = sk.yaricap + -Math.log(1 - r() * 0.985) * (sk.yayil ?? 380);
    if (u > (kumeler ? sk.yaricap + 3 * (sk.yayil ?? 380) : 1500)) continue;
    if (u < sk.yaricap) continue; // çekirdek mahalle ızgaradan
    const a = r() * Math.PI * 2;
    const x = Math.sin(a) * u + sk.merkez[0];
    const y = Math.cos(a) * u + sk.merkez[1];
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
    const avlu0 = r() < 0.3;
    // tür: çadır, saz/hasır, kerpiç, taş (taş az; kaynaklarda nadir)
    const p = r();
    const uzak = Math.min(1, u / 900);
    const tur: EvTuru = sk.cadirOran !== undefined ? (p < sk.cadirOran ? 'cadir' : 'saz') : p < 0.34 + 0.12 * uzak ? 'cadir' : p < 0.6 + 0.08 * uzak ? 'saz' : p < 0.9 ? 'kerpic' : 'tas';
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
    evler.push({ tur, x, y, z: zmin, yon, boy, en, yuk, ton: r(), avlu: avlu0 && (tur === 'kerpic' || tur === 'tas') });
  }
  return evler;
}

/** Bir evin ayak izi için "kutu engel" parametreleri (yurume.ts ile uyumlu: yon = kuzeyden doğuya derece). */
export const evEngeli = (e: Ev) => ({ tur: 'kutu' as const, x: e.x, y: e.y, yariX: e.boy / 2, yariY: e.en / 2, yon: e.yon });
