// KURAN · ŞEHİR YÜRÜYÜŞÜ · ADSIZ HALK PLANI (v0.31). Saf modül: kim, hangi saatte, nerede. THREE yok, testlenir.
// Sınır: halkta Hz. Peygamber, ailesi, sahabe ya da siyerde adı geçen kimse yoktur; figür adsızdır ve "temsilî" etiketlidir.
// Olay kartı açılacak yerlerde (yapilar.json → figursuz) hiçbir figür durmaz, yürümez.
import type { Engel } from './yurume.ts';

export type Rol = 'tavaf' | 'satici' | 'musteri' | 'suCeken' | 'suTasiyan' | 'ocak' | 'yukcu' | 'develci' | 'cocuk' | 'gezgin';
export const ROLLER: Rol[] = ['tavaf', 'satici', 'musteri', 'suCeken', 'suTasiyan', 'ocak', 'yukcu', 'develci', 'cocuk', 'gezgin'];

/** Rol başına figür sayısı (kuşbakışında en kalabalık an). */
export const ROL_SAYISI: Record<Rol, number> = { tavaf: 36, satici: 14, musteri: 20, suCeken: 10, suTasiyan: 16, ocak: 40, yukcu: 6, develci: 6, cocuk: 44, gezgin: 96 };

/** Saat düğümleri (yerel güneş saati) ve her rol için o saatte ortaya çıkan figür oranı. */
const DUGUM = [0, 4, 6, 8, 11, 13, 15.5, 18, 20, 22, 24];
export const YOGUNLUK: Record<Rol, number[]> = {
  tavaf: [0.1, 0.1, 0.5, 0.9, 0.7, 0.3, 0.7, 0.7, 0.35, 0.12, 0.1],
  satici: [0, 0, 0.2, 1, 1, 0.9, 1, 0.5, 0, 0, 0],
  musteri: [0, 0, 0.15, 1, 0.8, 0.2, 0.8, 0.5, 0.1, 0, 0],
  suCeken: [0, 0, 0.5, 1, 0.7, 0.5, 0.9, 0.7, 0.1, 0, 0],
  suTasiyan: [0, 0, 0.5, 1, 0.7, 0.3, 0.9, 0.7, 0.1, 0, 0],
  ocak: [0.25, 0.25, 0.6, 0.5, 0.25, 0.2, 0.4, 1, 0.9, 0.3, 0.25],
  yukcu: [0, 0, 0.3, 1, 0.8, 0.2, 0.7, 0.2, 0, 0, 0],
  develci: [0, 0, 0.3, 1, 0.8, 0.2, 0.7, 0.2, 0, 0, 0],
  cocuk: [0, 0, 0.2, 0.9, 0.7, 0.3, 1, 0.7, 0.2, 0, 0],
  gezgin: [0.05, 0.05, 0.4, 1, 0.7, 0.15, 0.8, 0.6, 0.2, 0.08, 0.05],
};
/** Saate göre doğrusal aradeğer, 0…1. */
export function yogunluk(rol: Rol, saat: number): number {
  const s = ((saat % 24) + 24) % 24;
  let i = 0;
  while (i < DUGUM.length - 2 && s >= DUGUM[i + 1]) i++;
  const t = (s - DUGUM[i]) / (DUGUM[i + 1] - DUGUM[i]);
  const a = YOGUNLUK[rol];
  return a[i] + (a[i + 1] - a[i]) * Math.max(0, Math.min(1, t));
}
/** Öğle sıcağı: herkes gölgeye çekilir. */
export const ogleMi = (saat: number) => saat >= 11 && saat < 15.5;
/** Figür bu saatte görünür mü? Her figürün sabit bir eşiği (0…1) var; yoğunluk eşiği aşınca ortaya çıkar. */
export const gorunurMu = (rol: Rol, esik: number, saat: number) => esik < yogunluk(rol, saat) - 1e-9;

/** Gölgeye çekilen roller (öğle). Ocak başındakiler ve tavafçılar yerinde kalır. */
export const GOLGEYE_CEKILEN: Rol[] = ['satici', 'musteri', 'gezgin', 'cocuk', 'yukcu', 'develci'];

// ——— Tavaf: adsız halka ———
export const TAVAF_R0 = 12.0;
export const TAVAF_GENISLIK = 1.1;
/** Halkadaki i. figürün konumu (Kâbe merkezli) ve gidiş yönü; saat yönünün tersine (üstten bakışla) döner. */
export function tavafYeri(i: number, n: number, t: number, hiz = 1) {
  const kesir = (i * 0.61803398875) % 1;
  const r = TAVAF_R0 + TAVAF_GENISLIK * kesir;
  const w = (0.95 + 0.1 * ((i * 0.37) % 1)) * hiz / 12.5;
  const a = (i / n) * Math.PI * 2 + w * t;
  return { x: r * Math.cos(a), y: r * Math.sin(a), dx: -Math.sin(a), dy: Math.cos(a), r };
}

// ——— Figürsüz alanlar ———
export interface Daire {
  x: number;
  y: number;
  r: number;
}
export function izinli(x: number, y: number, yasak: Daire[], pay = 0.4): boolean {
  for (const d of yasak) if (Math.hypot(x - d.x, y - d.y) < d.r + pay) return false;
  return true;
}
/** Noktayı yasak dairelerin dışına iter. */
export function yasaktanCikar(x: number, y: number, yasak: Daire[], pay = 0.4): [number, number] {
  for (const d of yasak) {
    const dx = x - d.x;
    const dy = y - d.y;
    const dd = Math.hypot(dx, dy);
    const lim = d.r + pay;
    if (dd < lim) {
      if (dd < 1e-6) return [d.x + lim, d.y];
      return [d.x + (dx / dd) * lim, d.y + (dy / dd) * lim];
    }
  }
  return [x, y];
}

// ——— Çarşı düzeni ———
export interface Tezgah {
  x: number;
  y: number;
  /** ön yüzün baktığı yön (birim vektör) */
  fx: number;
  fy: number;
  /** cadde ekseni (birim vektör) */
  ux: number;
  uy: number;
  mal: string;
  satir: number;
}
/** İki sıra tezgâh, ortada bir sokak. yon: kuzeyden doğuya derece (cadde ekseni). */
export function carsiDuzeni(merkez: [number, number], yon: number, mallar: string[], satirAralik: number, tezgahAralik: number): Tezgah[] {
  const a = (yon * Math.PI) / 180;
  const ux = Math.sin(a);
  const uy = Math.cos(a);
  const vx = Math.cos(a);
  const vy = -Math.sin(a);
  const yarisi = Math.ceil(mallar.length / 2);
  const out: Tezgah[] = [];
  mallar.forEach((mal, i) => {
    const satir = i < yarisi ? 0 : 1;
    const k = satir === 0 ? i : i - yarisi;
    const u = (k - (yarisi - 1) / 2) * tezgahAralik;
    const v = (satir === 0 ? -1 : 1) * satirAralik;
    out.push({
      x: merkez[0] + ux * u + vx * v,
      y: merkez[1] + uy * u + vy * v,
      fx: -vx * Math.sign(v),
      fy: -vy * Math.sign(v),
      ux,
      uy,
      mal,
      satir,
    });
  });
  return out;
}

// ——— Hücre ızgarası: yakındaki engelleri hızlı bulmak için ———
export class Izgara {
  private h = new Map<string, Engel[]>();
  private hucre: number;
  constructor(engeller: Engel[], hucre = 16) {
    this.hucre = hucre;
    for (const e of engeller) {
      const R = e.tur === 'daire' ? e.r : Math.hypot(e.yariX, e.yariY);
      const i0 = Math.floor((e.x - R) / hucre);
      const i1 = Math.floor((e.x + R) / hucre);
      const j0 = Math.floor((e.y - R) / hucre);
      const j1 = Math.floor((e.y + R) / hucre);
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) this.ekle(`${i},${j}`, e);
    }
  }
  private ekle(k: string, e: Engel) {
    const l = this.h.get(k);
    if (l) l.push(e);
    else this.h.set(k, [e]);
  }
  /** (x, y) çevresindeki hücrelerin engelleri (yinelenenler olabilir). */
  yakin(x: number, y: number): Engel[] {
    const i = Math.floor(x / this.hucre);
    const j = Math.floor(y / this.hucre);
    const out: Engel[] = [];
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const l = this.h.get(`${i + a},${j + b}`);
      if (l) for (const e of l) out.push(e);
    }
    return out;
  }
}
