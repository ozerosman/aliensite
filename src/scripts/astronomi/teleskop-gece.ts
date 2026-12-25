// "BU GECE, BURADAN, BU ALETLE NE GÖRÜRÜM?" (v0.32.0). DOM'suz hesap.
//
// Konum: gokyuzu.ts (gokMatrisi: devinme + yıldız zamanı + enlem/boylam), yorunge.ts (gezegenler, Ay), bakis.ts (Ay evresi).
// Parlaklık: gezegenler Mallama ve Hilton (2018, Astronomical Almanac) denklemleriyle; Ay için Allen'ın faz denklemi.
// Görünürlük kuralı KABA KURALDIR, ölçüm değil: gökyüzü karanlığı (Bortle), aletin sınır kadiri ve cismin yüzey
// parlaklığına bakar. Kesinlik iddia etmez; sayfada da böyle yazılır.
import { konum, boy, fark, type GezegenId, type V3 } from './yorunge.ts';
import { gokMatrisi, gezegenYonu, gunesYonu, ayUfukta, carp, yon, yukseklik, azimut, yonAdi, type YerK } from './gokyuzu.ts';
import { ayDurumu } from './bakis.ts';
import { CISIMLER } from './cisimler.ts';
import { enYuksekFaydali, gercekAlan, isikToplama, buyutme, type Alet } from './teleskop-optik.ts';

const D = Math.PI / 180;
export const GOK_ADLARI = ['Çok karanlık', 'Karanlık', 'Kırsal', 'Kırsal–banliyö', 'Banliyö', 'Parlak banliyö', 'Banliyö–şehir', 'Şehir', 'Şehir merkezi'];
/** Bortle sınıfı başına çıplak gözün sınır kadiri (aralığın ortası) ve zenit gökyüzü parlaklığı (mag/arcsec²). Sınıf 1–5'in NELM'i
 *  Bortle'un yayımlanmış aralıklarından; 6–8 aralıklarını ve SQM değerlerini kaynaktan tam teyit edemedim (PR'da yazılı). */
export const BORTLE = [
  { nelm: 7.8, sqm: 22.0 }, { nelm: 7.3, sqm: 21.9 }, { nelm: 6.8, sqm: 21.8 }, { nelm: 6.3, sqm: 21.5 }, { nelm: 5.8, sqm: 20.9 },
  { nelm: 5.3, sqm: 20.0 }, { nelm: 4.8, sqm: 19.25 }, { nelm: 4.3, sqm: 18.75 }, { nelm: 4.0, sqm: 18.0 },
];
export const bortle = (n: number) => BORTLE[Math.max(1, Math.min(9, Math.round(n))) - 1];

/** Aletin yıldız sınırı: çıplak göz sınırı + ışık toplama kazancı (engel dahil, 7 mm gözbebeğine göre). */
export const sinirKadir = (a: Pick<Alet, 'D' | 'engel'>, B: number) => bortle(B).nelm + 2.5 * Math.log10(isikToplama(a.D, a.engel));

// ---------- Parlaklık ----------
const poly = (c: number[], x: number) => c.reduce((s, k, i) => s + k * x ** i, 0);
/** Mallama ve Hilton (2018): V = 5·log10(r·Δ) + V(1,0) + faz terimi. i: faz açısı (°). beta: Satürn halka eğikliği (Dünya'dan görünen, °). */
export function gezegenKadiri(id: GezegenId, r: number, delta: number, i: number, beta = 0): number {
  const uzak = 5 * Math.log10(r * delta);
  switch (id) {
    case 'merkur': return uzak + poly([-0.613, 6.328e-2, -1.6336e-3, 3.3644e-5, -3.4265e-7, 1.6893e-9, -3.0334e-12], i);
    case 'venus': return uzak + poly([-4.384, -1.044e-3, 3.687e-4, -2.814e-6, 8.938e-9], Math.min(i, 163.7)); // 163,7°'den sonrası Güneş'in içinde kalıyor, ayrıca elenir
    case 'mars': return uzak + poly([-1.601, 0.02267, -0.0001302], i);
    case 'jupiter': return uzak + poly([-9.395, -3.7e-4, 6.16e-4], i);
    case 'saturn': { const sb = Math.sin(Math.abs(beta) * D); return uzak - 8.914 - 1.825 * sb + 0.026 * i - 0.378 * sb * Math.exp(-2.25 * i); }
    case 'uranus': return uzak - 7.11;
    case 'neptun': return uzak - 6.9;
    default: return NaN;
  }
}
/** Ay'ın görünür kadiri: faz açısı α (°). */
export const ayKadiri = (alfa: number) => -12.73 + 0.026 * Math.abs(alfa) + 4e-9 * alfa ** 4;

// ---------- Katalog ----------
export type DerinSatir = [string, string, number, number, number | null, number | null, number | null, number | null, number, string, string];
export const TUR_AD: Record<string, string> = {
  G: 'galaksi', GCl: 'küresel küme', OCl: 'açık küme', PN: 'gezegenimsi bulutsu', Neb: 'bulutsu', HII: 'H II bölgesi', 'Cl+N': 'küme ve bulutsu',
  RfN: 'yansıma bulutsusu', EmN: 'salma bulutsusu', SNR: 'süpernova kalıntısı', GPair: 'galaksi çifti', GTrpl: 'galaksi üçlüsü', GGroup: 'galaksi grubu', DrkN: 'karanlık bulutsu',
};
export const derinAd = (s: DerinSatir) => (s[8] ? `M ${s[8]}` : s[0].replace(/^Mel0*/, 'Mel '));
/** Yüzey parlaklığı (mag/arcsec²): kayıtlıysa o, yoksa kadir ve elipsin alanından ortalama. */
export function yuzeyParlakligi(s: DerinSatir): number | null {
  if (s[5] != null) return s[5];
  if (s[4] == null || !s[6]) return null;
  const a = s[6], b = s[7] ?? s[6], alan = (Math.PI / 4) * a * b * 3600; // arcmin² → arcsec²
  return s[4] + 2.5 * Math.log10(alan);
}

// ---------- Satır ----------
export type Kolaylik = 3 | 2 | 1 | 0; // 3 kolay, 2 orta, 1 zor, 0 görünmez
export const KOLAYLIK_AD = ['görünmez', 'zor', 'orta', 'kolay'];
export interface Hedef {
  id: string; ad: string; tur: 'ay' | 'gezegen' | 'derin'; altTur: string;
  yuk: number; az: number; yon: string;
  kadir: number | null;
  /** açısal boy: yay saniyesi (ay, gezegen) ya da yay dakikası (derin) → hep yay dakikası olarak */
  boyDk: number; boyKucukDk: number;
  kolay: Kolaylik; neden: string;
  /** önerilen göz merceği odağı ve nedeni */
  oneri: { fe: number; M: number } | null;
  ekstra?: Record<string, number>;
  ra?: number; dec?: number;
}
export interface Gece {
  ms: number; yer: YerK; gunesYuk: number; ayYuk: number; ayAydinlik: number;
  durum: 'gunduz' | 'alacakaranlik' | 'gece';
  sinir: number; satirlar: Hedef[];
}
export const UFUK_SINIRI = 15;

const gezegenler: GezegenId[] = ['merkur', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptun'];
const SATURN_HALKA_KM = 136775; // A halkasının dış yarıçapı
const dahaZor = (k: Kolaylik): Kolaylik => (Math.max(0, k - 1) as Kolaylik);

/** Önerilen göz merceği. kucuk: cisim noktamsı/ayrıntılı (en yüksek faydalı büyütmeye kadar); değilse görüş alanına rahat sığan en büyük büyütme. */
export function oneri(a: Alet, boyDk: number, nokta: boolean): { fe: number; M: number } {
  if (a.sabitM) return { fe: 0, M: a.sabitM };
  const secenek = a.gozler.map((fe) => ({ fe, M: buyutme(a, fe), alan: gercekAlan(a.gorunurAlan, buyutme(a, fe)) * 60 })).sort((p, q) => p.M - q.M);
  if (nokta) { const iyi = secenek.filter((s) => s.M <= enYuksekFaydali(a.D)); return iyi[iyi.length - 1] ?? secenek[0]; }
  const sigan = secenek.filter((s) => s.alan >= boyDk * 1.3);
  const s = sigan[sigan.length - 1] ?? secenek[0];
  return { fe: s.fe, M: s.M };
}

/** Gezegen (v) Güneş'in (s) doğusunda mı: ekliptik boylamı daha büyük. Ekliptik kutbu eşlenik eksende (0, −sin ε, cos ε). */
function dogudaMi(s: V3, v: V3): boolean {
  const e = 23.4393 * D, c: V3 = [s[1] * v[2] - s[2] * v[1], s[2] * v[0] - s[0] * v[2], s[0] * v[1] - s[1] * v[0]];
  return -Math.sin(e) * c[1] + Math.cos(e) * c[2] > 0;
}
function acisal(a: V3, b: V3) { return Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) / D; }

export function geceHesapla(ms: number, yer: YerK, alet: Alet, B: number, katalog: DerinSatir[], ufuk = UFUK_SINIRI): Gece {
  const M = gokMatrisi(ms, yer), gunY = yukseklik(carp(M, gunesYonu(ms)));
  const durum: Gece['durum'] = gunY > -0.833 ? 'gunduz' : gunY > -18 ? 'alacakaranlik' : 'gece';
  const mlim = sinirKadir(alet, B), sky = bortle(B).sqm, nelm = bortle(B).nelm;
  // Sıralama puanı: kadir + atmosfer sönümü (≈0,28 kadir / hava kütlesi); küçük = önce
  const sonum = (yuk: number) => (yuk > 3 ? 0.28 * (1 / Math.sin(Math.max(yuk, 3) * D) - 1) : 3);
  const puan = new Map<string, number>();
  const ay = ayDurumu(ms), ayV = ayUfukta(ms, M), ayY = yukseklik(ayV);
  const alfa = Math.abs(180 - ay.uzama); // faz açısı: dolunayda 0, yeniayda 180
  const satirlar: Hedef[] = [];
  const hav = (yuk: number, k: Kolaylik, neden: string[]): [Kolaylik, string] => {
    if (yuk < ufuk) return [0, yuk < 0 ? 'ufkun altında' : `ufuk sınırının (${ufuk}°) altında`];
    if (yuk < 25) { neden.push('alçakta, hava kalın'); return [dahaZor(k), neden.join('; ')]; }
    return [k, neden.join('; ')];
  };
  // Ay
  {
    const nd: string[] = [];
    const bp = ay.ayYari * 2 * 60;
    const [k0, neden] = hav(ayY, 3, nd);
    const k: Kolaylik = k0 > 0 ? 3 : 0; // Ay alçakta bile gözle ve her aletle rahat bulunur
    puan.set('ay', -30);
    satirlar.push({ id: 'ay', ad: 'Ay', tur: 'ay', altTur: `aydınlık yüz %${Math.round(ay.aydinlik * 100)}`, yuk: ayY, az: azimut(ayV), yon: yonAdi(azimut(ayV)), kadir: ayKadiri(alfa), boyDk: bp, boyKucukDk: bp, kolay: k, neden: neden || 'her gökyüzünde', oneri: oneri(alet, bp, false), ekstra: { aydinlik: ay.aydinlik, uzama: ay.uzama } });
  }
  // Gezegenler
  const ep = konum('dunya', ms);
  for (const id of gezegenler) {
    const p = konum(id, ms), r = boy(p), d = boy(fark(p, ep));
    const s: V3 = [-p[0] / r, -p[1] / r, -p[2] / r], e = fark(ep, p), eb: V3 = [e[0] / d, e[1] / d, e[2] / d];
    const i = acisal(s, eb);
    const v = gezegenYonu(id, ms), vv = carp(M, v), yuk = yukseklik(vv), az = azimut(vv);
    const c = CISIMLER.find((x) => x.id === id)!;
    let beta = 0;
    if (id === 'saturn') { const kutup = yon(c.kutup[0], c.kutup[1]); beta = Math.asin(Math.max(-1, Math.min(1, -(v[0] * kutup[0] + v[1] * kutup[1] + v[2] * kutup[2])))) / D; }
    const kadir = gezegenKadiri(id, r, d, i, beta);
    const yaricap = id === 'saturn' ? SATURN_HALKA_KM : c.r, boyYay = ((2 * Math.asin(yaricap / (d * 149597870.7))) / D) * 3600;
    const gunAcisi = acisal(gunesYonu(ms), v);
    const nd: string[] = [];
    // Çıplak gözle rahat seçilen (gökyüzü sınırından 1,5 kadir parlak) gezegen kolay; daha sönükse dürbün/teleskop ister, en çok orta
    let k: Kolaylik = kadir <= nelm - 1.5 ? 3 : kadir <= mlim - 2.5 ? 2 : kadir <= mlim - 1 ? 1 : 0;
    puan.set(id, kadir + sonum(yuk));
    if (id === 'uranus' || id === 'neptun') { nd.push(id === 'neptun' ? 'küçük mavi nokta, ayrıntı yok' : 'küçük yeşilimsi disk'); k = Math.min(k, id === 'neptun' ? 1 : 2) as Kolaylik; }
    if (gunAcisi < 12) { k = 0; nd.push(`Güneş'e ${gunAcisi.toFixed(0)}° yakın`); }
    else if (gunAcisi < 25) { k = dahaZor(k); nd.push('Güneş’e yakın, ışık çok'); }
    if (durum === 'gunduz') { k = 0; nd.push('Güneş ufkun üstünde'); }
    else if (durum === 'alacakaranlik' && kadir > -1) { k = dahaZor(k); nd.push('gökyüzü henüz aydınlık'); }
    const [kk, neden] = hav(yuk, k, nd);
    satirlar.push({ id, ad: c.ad, tur: 'gezegen', altTur: 'gezegen', yuk, az, yon: yonAdi(az), kadir, boyDk: boyYay / 60, boyKucukDk: boyYay / 60, kolay: kk, neden: neden || (k === 3 ? 'parlak' : ''), oneri: oneri(alet, boyYay / 60, true), ekstra: { uzaklik: d, faz: i, halka: id === 'saturn' ? beta : 0, gunAcisi, dogu: dogudaMi(gunesYonu(ms), v) ? 1 : 0 } });
  }
  // Derin gökyüzü
  const ayParlak = ayY > 5 && ay.aydinlik > 0.5;
  for (const s of katalog) {
    const [, tur, ra, dec, mag, , maj, min] = s;
    const vv = carp(M, yon(ra, dec)), yuk = yukseklik(vv), az = azimut(vv);
    const sb = yuzeyParlakligi(s), a = maj ?? 1, b = min ?? a, nd: string[] = [];
    const nokta = a <= 3 && tur !== 'OCl';
    let k: Kolaylik = 0;
    if (mag != null) {
      const fark_ = mlim - mag;
      if (tur === 'G' || tur === 'GPair' || tur === 'GTrpl' || tur === 'GGroup' || tur === 'Neb' || tur === 'HII' || tur === 'EmN' || tur === 'RfN' || tur === 'SNR' || tur === 'Cl+N' || tur === 'DrkN') {
        if (nokta && fark_ >= 1) k = fark_ >= 4 ? 3 : fark_ >= 2.5 ? 2 : 1;
        else if (sb != null) {
          const c = sky - sb; // 0'dan büyük: cisim gökyüzünden parlak
          k = c >= -1.5 ? 3 : c >= -2.6 ? 2 : c >= -3.6 ? 1 : 0;
          if (k === 0 && fark_ >= 6) { k = 1; nd.push('yalnız parlak çekirdek'); }
          if (Math.max(a, b) > 40) nd.push('geniş: düşük büyütme');
        } else k = fark_ >= 4 ? 3 : fark_ >= 2.5 ? 2 : fark_ >= 1 ? 1 : 0;
      } else k = fark_ >= 4 ? 3 : fark_ >= 2.5 ? 2 : fark_ >= 1 ? 1 : 0; // kümeler, gezegenimsi bulutsular: noktamsı kural
    }
    const kume = tur === 'OCl' || tur === '*Ass' || tur === '**' || tur === '*';
    const gozle = kume && mag != null && mag <= nelm - 1; // yıldız kümesi çıplak gözle yıldızlar gibi seçilir; Ay ışığı onları bir kademe düşürmez
    if (gozle) { k = 3; nd.push('çıplak gözle görünür'); }
    puan.set(s[0], (mag ?? 99) + sonum(yuk));
    if (durum !== 'gece') { k = durum === 'gunduz' ? 0 : dahaZor(dahaZor(k)); nd.push(durum === 'gunduz' ? 'Güneş ufkun üstünde' : 'gökyüzü henüz tam karanlık değil'); }
    if (ayParlak && k > 0 && !gozle) { k = dahaZor(k); nd.push('parlak Ay gökyüzünü aydınlatıyor'); }
    const [kk, neden] = hav(yuk, k, nd);
    satirlar.push({ id: s[0], ad: derinAd(s), tur: 'derin', altTur: TUR_AD[tur] ?? tur, yuk, az, yon: yonAdi(az), kadir: mag, boyDk: a, boyKucukDk: b, kolay: kk, neden, oneri: oneri(alet, Math.max(a, b), nokta), ra, dec, ekstra: sb != null ? { sb } : undefined });
  }
  // Sıralama: önce kolaylık; Ay görünüyorsa hepsinin üstünde; eşitlikte kadir + atmosfer sönümü (parlak ve yüksekteki önde)
  satirlar.sort((p, q) => q.kolay - p.kolay || (p.id === 'ay' ? -1 : q.id === 'ay' ? 1 : 0) || (puan.get(p.id) ?? 99) - (puan.get(q.id) ?? 99));
  const ayI = satirlar.findIndex((x) => x.id === 'ay');
  if (ayI > 0 && satirlar[ayI].kolay > 0) satirlar.unshift(...satirlar.splice(ayI, 1));
  return { ms, yer, gunesYuk: gunY, ayYuk: ayY, ayAydinlik: ay.aydinlik, durum, sinir: mlim, satirlar };
}
