// KURAN · VAHYİN 23 YILI (v0.19) için saf yardımcılar: olay zamanı, saygı ifadeleri, dönemler, sure sıralamaları.
// DOM ve Three.js yoktur; testler (tests/kuran.test.ts) doğrudan bu dosyayı çalıştırır.
//
// Tarihler Jülyen takvimiyledir (7. yüzyıl için kaynakların kullandığı takvim). Gökyüzü hesabı da aynı
// günü kullanır; Jülyen ile Gregoryen arasındaki 4 günlük fark yalnız yazılı tarihte görünür.
import { julyenGun, MEKKE } from './astro.ts';

export interface Olay {
  id: string;
  baslik: string;
  sira: number;
  yil: number;
  tarih?: string;
  kesinlik: 'gun' | 'ay' | 'yil';
  hicri?: string;
  yer: string;
  yol?: string;
  saat?: number;
  cumle: string;
  kaynak: string[];
  ayrilik?: string;
}

export interface Sure {
  id: string;
  no: number;
  ad: string;
  ayet: number;
  tur: 'mekki' | 'medeni';
  nuzul: number;
}

export interface Donem {
  id: string;
  ad: string;
  yil: [number, number];
  konum: [number, number];
  renk: 'mekki' | 'medeni';
}

export type Kisiler = Record<string, { ad: string; tur: 'peygamber' | 'sahabe' | 'sahabiye' | 'yok' }>;
export type Saygi = { peygamber: string; sahabe: string; sahabiye: string };

const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

/** 'YYYY-AA-GG' → [yıl, ay, gün]. Biçim bozuksa hata atar (veri hatası sessizce geçmesin). */
export function tarihAyir(t: string): [number, number, number] {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  if (!m) throw new Error(`Tarih biçimi YYYY-AA-GG olmalı: ${t}`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

/**
 * Olayın gökyüzü hesabı için evrensel zamandaki Jülyen günü.
 * `saat` Mekke'nin yerel ortalama güneş saatidir (UT + boylam/15): 7. yüzyılda saat dilimi yoktu, +03:00 kullanmak
 * yanlış olurdu. Saat yoksa `varsayilanSaat` (gökyüzüne bakılan gece saati) kullanılır. Tarih yoksa yılın ortası.
 */
export function olayJD(o: Pick<Olay, 'yil' | 'tarih' | 'saat'>, varsayilanSaat: number, boylam = MEKKE.boylam): number {
  const [y, a, g] = o.tarih ? tarihAyir(o.tarih) : [o.yil, 7, 1];
  const saat = o.saat ?? varsayilanSaat;
  const utSaat = saat - boylam / 15;
  return julyenGun(y, a, g + utSaat / 24, 'jul');
}

/** Zaman çizgisi ve harita için ondalık yıl (yerel günün ortasına göre). */
export function ondalikYil(o: Pick<Olay, 'yil' | 'tarih'>): number {
  if (!o.tarih) return o.yil + 0.5;
  const [y, a, g] = tarihAyir(o.tarih);
  const g0 = julyenGun(y, 1, 1, 'jul');
  const g1 = julyenGun(y + 1, 1, 1, 'jul');
  return y + (julyenGun(y, a, g, 'jul') - g0) / (g1 - g0);
}

/** Olayın tarihinin ekrandaki yazısı; kesinliğini gizlemez. */
export function tarihYaz(o: Pick<Olay, 'yil' | 'tarih' | 'kesinlik'>): string {
  if (o.kesinlik === 'yil' || !o.tarih) return `${o.yil} civarı`;
  const [y, a, g] = tarihAyir(o.tarih);
  if (o.kesinlik === 'ay') return `${AYLAR[a - 1]} ${y} civarı`;
  return `${g} ${AYLAR[a - 1]} ${y}`;
}

/**
 * Cümledeki {anahtar} yer tutucularını çözer. Saygı ifadesi açıksa ad, ifadeyle birlikte yazılır
 * ("Hz. Muhammed (s.a.v.)"); kapalıysa yalnız ad. Bilinmeyen anahtar hata atar: sessizce boş bırakmak
 * yerine veri hatası görünsün.
 */
export function cumleCoz(cumle: string, kisiler: Kisiler, saygi: Saygi, ifadeAcik: boolean): string {
  return cumle.replace(/\{([a-z0-9-]+)\}/g, (_, k: string) => {
    const kisi = kisiler[k];
    if (!kisi) throw new Error(`Cümlede tanımsız kişi anahtarı: {${k}}`);
    if (!ifadeAcik || kisi.tur === 'yok') return kisi.ad;
    return `${kisi.ad} (${saygi[kisi.tur]})`;
  });
}

/** Nüzul sırasındaki konuma göre dönem. Hiçbirine düşmezse null (dönem tablosu 1–114'ü kapsamalı). */
export function donemBul(konum: number, donemler: Donem[]): Donem | null {
  return donemler.find((d) => konum >= d.konum[0] && konum <= d.konum[1]) ?? null;
}

/**
 * Surenin zaman çizgisindeki yaklaşık yılı: sure, kendi döneminin içinde nüzul sırasına göre eşit aralıkla
 * yerleşir. Bu bir YORUMDUR (kaynaklar sure sure tarih vermez); site bunu "yorum" etiketiyle gösterir.
 */
export function sureZamani(s: Pick<Sure, 'nuzul'>, donemler: Donem[]): number {
  const d = donemBul(s.nuzul, donemler);
  if (!d) throw new Error(`Nüzul konumu hiçbir döneme düşmüyor: ${s.nuzul}`);
  const n = d.konum[1] - d.konum[0] + 1;
  return d.yil[0] + ((s.nuzul - d.konum[0] + 0.5) / n) * (d.yil[1] - d.yil[0]);
}

export type Siralama = 'mushaf' | 'nuzul' | 'zaman';

/** Surelerin üç sıralaması. "zaman" sıralaması nüzul sırasıyla aynı dizilimdedir; fark çubukların yerleşiminde. */
export function sureSirala(sureler: Sure[], s: Siralama): Sure[] {
  const k = [...sureler];
  if (s === 'mushaf') return k.sort((a, b) => a.no - b.no);
  return k.sort((a, b) => a.nuzul - b.nuzul);
}

/** Çubuk uzunluğu için ayet sayısının karekökü (en uzun sure 286 ayet, en kısası 3; doğrusal ölçek kısaları görünmez yapardı). */
export const cubukUzunlugu = (ayet: number) => Math.sqrt(ayet);

/** Olayları siyer sırasına dizer (frontmatter `sira`). */
export const olaySirala = (olaylar: Olay[]) => [...olaylar].sort((a, b) => a.sira - b.sira);

/** Oynat için olay başına geçiş süresi (saniye): hıza göre. */
export const HIZLAR = { yavas: 7, normal: 4.5, hizli: 2.2 } as const;
export type Hiz = keyof typeof HIZLAR;
