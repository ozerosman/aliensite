// Quranic Arabic Corpus etiketlerini Türkçe tek cümleye çevirir (v0.19.1). Saf işlev, testli.
export interface Bolut { ar: string; tur: string; oz: string[] }
const TUR: Record<string, string> = { P: 'edat', DET: 'belirlilik takısı', N: 'isim', PN: 'özel isim', ADJ: 'sıfat', V: 'fiil', PRON: 'zamir', CONJ: 'bağlaç', REM: 'bağlaç (yeni cümle)', REL: 'ilgi zamiri', NEG: 'olumsuzluk edatı',
  T: 'zaman zarfı', DEM: 'işaret zamiri', INTG: 'soru edatı', EMPH: 'pekiştirme edatı', CERT: 'kesinlik edatı', EXL: 'açıklama edatı (emmâ)', EXP: 'istisna edatı',
  FUT: 'gelecek zaman edatı', SUB: 'bağlama edatı (en)', CAUS: 'sebep edatı', ACC: 'nasb edatı (inne)', PRO: 'yasaklama edatı', IMPV: 'emir lâmı' };
const ZAMAN: Record<string, string> = { IMPF: 'geniş zaman', PERF: 'geçmiş zaman', IMPV: 'emir, dilek' };
const HAL: Record<string, string> = { NOM: 'yalın', GEN: 'tamlama hali', ACC: 'nesne hali' };
const KISI: Record<string, string> = { '1P': 'biz', '2MS': 'sen', '3MP': 'onlar' };
// Yalnız ekranda yazılan kişi adları. `sahislar` (Fâtiha’daki “sen/biz” vurgusu) eski üç kişiyle kalır.
const KISI_YAZI: Record<string, string> = { ...KISI, '3MS': 'o', '3FS': 'o (dişil)', '1S': 'ben', '2FS': 'sen (dişil)', '3FP': 'onlar (dişil)', '3MD': 'o ikisi', '2MP': 'siz' };
const kisiYazi = (oz: string[]) => oz.map((o) => KISI_YAZI[o.replace('PRON:', '')]).find(Boolean);
const kisi = (oz: string[]) => oz.map((o) => KISI[o.replace('PRON:', '')]).find(Boolean);

export function bolutAnlat(b: Bolut): string {
  const p = [TUR[b.tur] ?? b.tur];
  const z = b.oz.map((o) => ZAMAN[o]).find(Boolean);
  if (z) p.push(z);
  if (b.oz.includes('ACT')) p.push('işi yapan (etken ortaç)');
  if (b.oz.includes('PASS')) p.push('işten etkilenen (edilgen ortaç)');
  if (b.oz.includes('VN')) p.push('mastar');
  if (b.oz.includes('MOOD:JUS')) p.push('cezm hali');
  if (b.oz.includes('MOOD:SUBJ')) p.push('nasb hali');
  const kalip = b.oz.find((o) => /^\([IVX]+\)$/.test(o));
  if (kalip) p.push(`${kalip.slice(1, -1)}. kalıp`);
  const h = b.oz.map((o) => HAL[o]).find(Boolean);
  if (h) p.push(h);
  const k = kisiYazi(b.oz);
  if (k) p.push(`“${k}”`);
  return p.join(', ');
}
/** Kelimenin taşıdığı şahıslar: "sen", "biz", "onlar". */
export const sahislar = (b: Bolut[]): string[] => [...new Set(b.map((x) => kisi(x.oz)).filter((x): x is string => !!x))];
