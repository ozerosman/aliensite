// KURAN · ŞEHİR YÜRÜYÜŞÜ · PANAYIR PLANI (v0.31.2). Saf modül: THREE yok, testlenir.
// Kaynakta olan: Zülmecâz Zilhicce'nin 1'inde kurulup 8'ine kadar sürerdi; Arafat'ta ve Müzdelife'de su olmadığı için su ikmali
// burada yapılırdı (TDV, "Zülmecâz"). Kaynakta olmayan: çadırların, ateş başlarının, şiir halkalarının yeri ve sayısı; hepsini
// eğimi az yerlere tohumlu rastgelelikle ben dağıttım ve "temsilî" etiketledim.
import type { Kume, PanayirProfil } from './katman.ts';
import { rastgele } from './yerlesim.ts';
import type { Zemin } from './zemin.ts';

export interface AtesYeri {
  x: number;
  y: number;
  /** taş halkanın yarıçapı (m) */
  r: number;
  /** başında oturanlar */
  kisi: number;
  /** alev titreşiminin başlangıç fazı */
  faz: number;
  kume: number;
}
export interface HalkaYeri {
  x: number;
  y: number;
  /** oturanların halka yarıçapı (m) */
  r: number;
  kisi: number;
  faz: number;
}
export interface KonakYeri {
  x: number;
  y: number;
  /** develerin bakış yönü (kuzeyden doğuya derece) */
  yon: number;
  deve: number;
  kume: number;
}
export interface PanayirDagitimi {
  atesler: AtesYeri[];
  halkalar: HalkaYeri[];
  konaklar: KonakYeri[];
}
export interface PanayirGirdi {
  zemin: Zemin;
  profil: PanayirProfil;
  kumeler: Kume[];
  /** panayır meydanı: halkalar bunun içinde durur */
  meydan: { x: number; y: number; r: number };
  /** girilmeyecek daireler (çarşı, kuyu…): [x, y, r] */
  yasak: [number, number, number][];
}

const duzMu = (zemin: Zemin, x: number, y: number, egim: number) => {
  if (!zemin.icinde(x, y)) return false;
  const gx = (zemin.govde(x + 3, y) - zemin.govde(x - 3, y)) / 6;
  const gy = (zemin.govde(x, y + 3) - zemin.govde(x, y - 3)) / 6;
  return Math.hypot(gx, gy) < egim;
};
const araDegilMi = (x: number, y: number, yasak: [number, number, number][], pay: number) => !yasak.some(([qx, qy, qr]) => Math.hypot(x - qx, y - qy) < qr + pay);

export function panayirDagit({ zemin, profil, kumeler, meydan, yasak }: PanayirGirdi): PanayirDagitimi {
  const r = rastgele(profil.tohum);
  const aralik = ([a, b]: [number, number]) => a + r() * (b - a);
  const tam = ([a, b]: [number, number]) => Math.round(aralik([a, b]));
  const atesler: AtesYeri[] = [];
  const konaklar: KonakYeri[] = [];
  // Her obanın ortasında bir avlu: ateş başları ve deve konak yeri çadırların ortasındaki boşlukta durur.
  kumeler.forEach((km, ki) => {
    const alan = Math.max(6, km.bosluk - 5);
    for (let j = 0; j < profil.ates.kume; j++) {
      for (let t = 0; t < 80; t++) {
        const a = r() * Math.PI * 2;
        const u = j === 0 ? r() * 2 : alan * (0.35 + 0.55 * r());
        const x = km.merkez[0] + Math.cos(a) * u;
        const y = km.merkez[1] + Math.sin(a) * u;
        if (!duzMu(zemin, x, y, 0.09) || !araDegilMi(x, y, yasak, 2)) continue;
        if (atesler.some((o) => Math.hypot(o.x - x, o.y - y) < 18)) continue;
        atesler.push({ x, y, r: 0.55 + r() * 0.2, kisi: tam([5, 9]), faz: r() * Math.PI * 2, kume: ki });
        break;
      }
    }
    for (let j = 0; j < profil.konak.adet; j++) {
      for (let t = 0; t < 80; t++) {
        const a = r() * Math.PI * 2;
        const u = alan * (0.45 + 0.5 * r());
        const x = km.merkez[0] + Math.cos(a) * u;
        const y = km.merkez[1] + Math.sin(a) * u;
        if (!duzMu(zemin, x, y, 0.09) || !araDegilMi(x, y, yasak, 2)) continue;
        if (atesler.some((o) => Math.hypot(o.x - x, o.y - y) < 9) || konaklar.some((o) => Math.hypot(o.x - x, o.y - y) < 14)) continue;
        konaklar.push({ x, y, yon: r() * 360, deve: tam(profil.konak.deve), kume: ki });
        break;
      }
    }
  });
  // Şiir dinleme halkaları meydanın içinde, çarşıdan ve birbirinden ayrı
  const halkalar: HalkaYeri[] = [];
  for (let i = 0; i < profil.halka.adet; i++) {
    for (let t = 0; t < 400; t++) {
      const a = r() * Math.PI * 2;
      const u = meydan.r * (0.15 + 0.78 * Math.sqrt(r()));
      const hr = aralik(profil.halka.yaricap);
      const x = meydan.x + Math.cos(a) * u;
      const y = meydan.y + Math.sin(a) * u;
      if (!duzMu(zemin, x, y, 0.07) || !araDegilMi(x, y, yasak, hr + 3)) continue;
      if (halkalar.some((o) => Math.hypot(o.x - x, o.y - y) < o.r + hr + 7)) continue;
      if (atesler.some((o) => Math.hypot(o.x - x, o.y - y) < hr + 6)) continue;
      halkalar.push({ x, y, r: hr, kisi: tam(profil.halka.kisi), faz: r() * Math.PI * 2 });
      break;
    }
  }
  return { atesler, halkalar, konaklar };
}

export interface PanayirDoluluk {
  /** çadırlar, tezgâhlar, ateşler kurulu mu */
  kurulu: boolean;
  /** halkın doluluğu 0…1 */
  kalabalik: number;
  /** su ikmali yapanların çarpanı (terviye günü, son gün, yükselir) */
  su: number;
}
/**
 * Panayır günü (Zilhicce'nin günü) → doluluk. Kaynak: Zilhicce'nin ilk gününde kurulur, sekizinci güne kadar sürer; terviye günü
 * (8) su ikmali yapılıp Arafat'a çıkılır. Kalabalığın kaç günde dolduğu yorumdur.
 */
export function panayirDoluluk(gun: number, p: Pick<PanayirProfil, 'gunler' | 'dolusGunu'>): PanayirDoluluk {
  if (gun < p.gunler.ilk || gun > p.gunler.son) return { kurulu: false, kalabalik: 0, su: 0 };
  const k = Math.min(1, (gun - p.gunler.ilk + 1) / Math.max(1, p.dolusGunu));
  return { kurulu: true, kalabalik: k, su: gun === p.gunler.son ? 1.6 : 1 };
}

const DUGUM = [0, 4, 6, 8, 11, 13, 15.5, 18, 20, 22, 24];
/** Oturan figürlerin saate göre görünme oranı: ateş başı akşam ve gece, şiir halkası ikindi ve akşam; öğle sıcağında kimse oturmaz. */
export const OTURAN_YOGUNLUK = {
  ates: [0.6, 0.25, 0.1, 0.05, 0, 0, 0.05, 0.55, 1, 0.9, 0.65],
  halka: [0.08, 0, 0, 0.1, 0.3, 0.05, 0.55, 0.95, 1, 0.55, 0.15],
} as const;
export function oturanYogunluk(tur: 'ates' | 'halka', saat: number): number {
  const s = ((saat % 24) + 24) % 24;
  let i = 0;
  while (i < DUGUM.length - 2 && s >= DUGUM[i + 1]) i++;
  const t = Math.max(0, Math.min(1, (s - DUGUM[i]) / (DUGUM[i + 1] - DUGUM[i])));
  const a = OTURAN_YOGUNLUK[tur];
  return a[i] + (a[i + 1] - a[i]) * t;
}
/** Oturan i. figür bu saatte görünür mü (sabit eşik: yoğunluk eşiği aşınca ortaya çıkar). */
export const oturanGorunur = (tur: 'ates' | 'halka', esik: number, saat: number, kalabalik: number) => esik < oturanYogunluk(tur, saat) * kalabalik - 1e-9;

/** Alevin göreli parlaklığı (0,6…1,4): iki-üç sinüsün toplamı; rüzgâr ve yakıt kıpırtısı gibi düzensiz ama sınırlı. */
export function alevParlakligi(t: number, faz: number): number {
  return 1 + 0.2 * Math.sin(t * 7.1 + faz) + 0.13 * Math.sin(t * 13.7 + faz * 2.3) + 0.07 * Math.sin(t * 23.1 + faz * 0.7);
}

/** Konak yerlerinde çöken develer (yüklerini indirmiş ya da yüklü) ve bir bağlı eşek. Yönler yorum. */
export function konakHayvanlari(plan: PanayirDagitimi) {
  const out: { tur: 'deve' | 'esek'; x: number; y: number; hal: 'dur' | 'coker'; yuk: boolean; yon: number }[] = [];
  plan.konaklar.forEach((k, ki) => {
    const r = rastgele(7000 + ki * 31 + Math.round(k.x + k.y));
    for (let i = 0; i < k.deve; i++) {
      const a = (i / k.deve) * Math.PI * 2 + r() * 0.5;
      out.push({ tur: 'deve', x: k.x + Math.cos(a) * 3.8, y: k.y + Math.sin(a) * 3.8, hal: 'coker', yuk: r() < 0.45, yon: ((a * 180) / Math.PI + 90 + (r() - 0.5) * 50 + 360) % 360 });
    }
    out.push({ tur: 'esek', x: k.x + 6.5, y: k.y - 2.5, hal: 'dur', yuk: r() < 0.5, yon: r() * 360 });
  });
  return out;
}
