// CİSİM PROFİLLERİ: yarıçapa göre sıcaklık, basınç, yoğunluk (ve Dünya'da dalga hızları).
// Her değerin bir güven etiketi ve kaynak kimliği var:
//   olculen : doğrudan gözlem (ör. taşınım bölgesinin tabanı, Dünya'nın süreksizlik derinlikleri, S'nin dış çekirdekte durması)
//   model   : ölçümlere uydurulmuş ya da hesaplanmış profil (PREM, Model S)
//   tahmin  : ölçümü yok, aralık geniş (Dünya'nın iç sıcaklığı)
import { DUNYA_TABLO, DUNYA_R_KM } from './veri/dunya.ts';
import { GUNES_TABLO, GUNES_R_KM } from './veri/gunes.ts';

export type Etiket = 'olculen' | 'model' | 'tahmin';

export interface Kaynak { id: string; kisa: string; tam: string }
export const KAYNAKLAR: Record<string, Kaynak> = {
  'gunes-modelS': { id: 'gunes-modelS', kisa: 'Model S', tam: 'Christensen-Dalsgaard ve ark. 1996, Science 272, 1286' },
  'gunes-yuzey': { id: 'gunes-yuzey', kisa: 'yüzey sıcaklığı', tam: 'IAU 2015 Karar B3: nominal etkin sıcaklık 5772 K (Prša ve ark. 2016, AJ 152, 41)' },
  'gunes-taban': { id: 'gunes-taban', kisa: 'taşınım tabanı', tam: 'Christensen-Dalsgaard, Gough, Thompson 1991, ApJ 378, 413 (helyosismoloji)' },
  'dunya-prem': { id: 'dunya-prem', kisa: 'PREM', tam: 'Dziewonski ve Anderson 1981, Phys. Earth Planet. Inter. 25, 297' },
  'dunya-sicaklik': { id: 'dunya-sicaklik', kisa: 'aralık', tam: 'Anzellini ve ark. 2013, Science 340, 464 (iç çekirdek sınırı); Deschamps ve Cobden 2022, Front. Earth Sci. 10, 1031507 (çekirdek-manto sınırı). Ara noktalar kaba.' },
  'dunya-s': { id: 'dunya-s', kisa: 'S dalgası', tam: 'S dalgasının dış çekirdekten geçmemesi, deprem kayıtlarından (Oldham 1906, Gutenberg 1914)' },
};

/** malzeme: sahnedeki dokunun türü (malzeme.ts). 0 çekirdek plazması, 1 ışınım plazması, 2 taşınım hücreleri, 3 tane (granül),
 *  4 katı demir, 5 sıvı demir, 6 manto kayası, 7 kabuk kayası. */
export interface Katman { ad: string; ic: number; dis: number; etiket: Etiket; kaynak: string; ne: string; malzeme: number; /** Bu katmanın DIŞ sınırı ne kadar biliniyor (çizgi biçimini belirler). */ sinir: Etiket }
export interface Ornek {
  /** Sıcaklık (K); bant varsa [alt, üst]. */
  T: number; Talt?: number; Tust?: number;
  P: number; rho: number;
  g?: number; vp?: number; vs?: number; c?: number;
  Tetiket: Etiket; Petiket: Etiket;
}
export interface Profil {
  id: 'gunes' | 'dunya';
  ad: string;
  /** Yarıçap (km). */
  R: number;
  katmanlar: Katman[];
  /** r: yarıçap / R (0 merkez, 1 yüzey). taraf: sınırın tam üstündeyken hangi yandan okunacağı. */
  ornekle(r: number, taraf?: 'dis' | 'ic'): Ornek;
}

const EPS = 2e-6;
function ikili(tablo: number[][], r: number, taraf: 'dis' | 'ic'): [number, number, number] {
  // tablo r'ye göre artan; süreksizlikte aynı r iki kez geçer. [alt satır, üst satır, kesir]
  let a = 0, b = tablo.length - 1;
  if (r <= tablo[0][0]) return [0, 0, 0];
  if (r >= tablo[b][0]) return [b, b, 0];
  while (b - a > 1) {
    const m = (a + b) >> 1;
    const es = Math.abs(tablo[m][0] - r) <= EPS; // tablodaki yarıçaplar 6 basamağa yuvarlı
    if (tablo[m][0] < r - EPS || (es && taraf === 'dis')) a = m; else b = m;
  }
  // a: r'den küçük (ya da dış tarafta eşit) son satır, b: büyük (ya da iç tarafta eşit) ilk satır
  if (Math.abs(tablo[a][0] - r) <= EPS && Math.abs(tablo[b][0] - r) <= EPS) return taraf === 'dis' ? [b, b, 0] : [a, a, 0];
  if (Math.abs(tablo[a][0] - r) <= EPS) return [a, a, 0];
  if (Math.abs(tablo[b][0] - r) <= EPS) return [b, b, 0];
  const f = (r - tablo[a][0]) / (tablo[b][0] - tablo[a][0] || 1);
  return [a, b, f];
}
const kar = (x: number, y: number, f: number) => x + (y - x) * f;
const logKar = (x: number, y: number, f: number) => (x > 0 && y > 0 ? Math.exp(kar(Math.log(x), Math.log(y), f)) : kar(x, y, f));

// ---- Güneş ----
export const GUNES_TABAN = 0.713; // ölçülen: taşınım bölgesinin tabanı (helyosismoloji)
export const gunes: Profil = {
  id: 'gunes', ad: 'Güneş', R: GUNES_R_KM,
  katmanlar: [
    { ad: 'Çekirdek', ic: 0, dis: 0.25, etiket: 'model', kaynak: 'gunes-modelS', ne: 'Füzyonun olduğu bölge; sınırı enerji üretiminin hemen hemen bittiği yere konan bir anlaşma.', malzeme: 0, sinir: 'model' },
    { ad: 'Işınım bölgesi', ic: 0.25, dis: GUNES_TABAN, etiket: 'model', kaynak: 'gunes-modelS', ne: 'Enerji ışıkla taşınır; foton sürekli saçılır.', malzeme: 1, sinir: 'olculen' },
    { ad: 'Taşınım bölgesi', ic: GUNES_TABAN, dis: 0.999, etiket: 'olculen', kaynak: 'gunes-taban', ne: 'Plazma kaynar gibi yükselir ve batar. Alt sınırı ölçüldü.', malzeme: 2, sinir: 'olculen' },
    { ad: 'Yüzey (fotosfer)', ic: 0.999, dis: 1, etiket: 'olculen', kaynak: 'gunes-yuzey', ne: 'Gördüğümüz yüzey; etkin sıcaklığı ölçüldü (5772 K). Yükselen sıcak hücreler (taneler) parlak, aralarındaki batan şeritler karanlık.', malzeme: 3, sinir: 'olculen' },
  ],
  ornekle(r) {
    const [a, b, f] = ikili(GUNES_TABLO, r, 'dis');
    const A = GUNES_TABLO[a], B = GUNES_TABLO[b];
    return { T: logKar(A[1], B[1], f), P: logKar(A[2], B[2], f), rho: logKar(A[3], B[3], f), c: kar(A[4], B[4], f), Tetiket: 'model', Petiket: 'model' };
  },
};

// ---- Dünya ----
// Sıcaklık bandı (K): [derinlik km, alt, orta, üst]. PREM'de sıcaklık yok; bunlar tahmin ve kabadır.
const DUNYA_SICAKLIK: [number, number, number, number][] = [
  [0, 288, 288, 288],
  [35, 500, 800, 1100],
  [100, 1200, 1500, 1700],
  [410, 1600, 1750, 1900],
  [660, 1750, 1900, 2100],
  [2891, 2500, 3300, 4500],
  [5150, 5000, 5700, 6700],
  [6371, 5100, 6000, 6900],
];
function dunyaSicaklik(r: number, taraf: 'dis' | 'ic'): [number, number, number] {
  const d = (1 - r) * DUNYA_R_KM;
  void taraf;
  for (let i = 1; i < DUNYA_SICAKLIK.length; i++) {
    const A = DUNYA_SICAKLIK[i - 1], B = DUNYA_SICAKLIK[i];
    if (d <= B[0]) {
      const f = (d - A[0]) / (B[0] - A[0]);
      return [kar(A[1], B[1], f), kar(A[2], B[2], f), kar(A[3], B[3], f)];
    }
  }
  const s = DUNYA_SICAKLIK[DUNYA_SICAKLIK.length - 1];
  return [s[1], s[2], s[3]];
}
export const R_IC_CEKIRDEK = 1221.5 / 6371;
export const R_DIS_CEKIRDEK = 3480 / 6371;
export const dunya: Profil = {
  id: 'dunya', ad: 'Dünya', R: DUNYA_R_KM,
  katmanlar: [
    { ad: 'Katı iç çekirdek', ic: 0, dis: R_IC_CEKIRDEK, etiket: 'olculen', kaynak: 'dunya-prem', ne: 'Demir–nikel; sıcak ama basınç onu katı tutuyor. Sınırı deprem dalgası yansımasından biliniyor.', malzeme: 4, sinir: 'olculen' },
    { ad: 'Sıvı dış çekirdek', ic: R_IC_CEKIRDEK, dis: R_DIS_CEKIRDEK, etiket: 'olculen', kaynak: 'dunya-s', ne: 'Akan erimiş demir. S dalgası geçemediği için sıvı olduğunu biliyoruz.', malzeme: 5, sinir: 'olculen' },
    { ad: 'Alt manto', ic: R_DIS_CEKIRDEK, dis: (6371 - 660) / 6371, etiket: 'olculen', kaynak: 'dunya-prem', ne: 'Katı kaya; milyonlarca yılda çok yavaş akar.', malzeme: 6, sinir: 'olculen' },
    { ad: 'Üst manto', ic: (6371 - 660) / 6371, dis: (6371 - 24.4) / 6371, etiket: 'olculen', kaynak: 'dunya-prem', ne: 'Katı kaya; üstünde levhalar var.', malzeme: 6, sinir: 'olculen' },
    { ad: 'Kabuk', ic: (6371 - 24.4) / 6371, dis: 1, etiket: 'olculen', kaynak: 'dunya-prem', ne: 'İnce, kayalık dış kabuk (PREM\'de 24,4 km).', malzeme: 7, sinir: 'olculen' },
  ],
  ornekle(r, taraf = 'dis') {
    const [a, b, f] = ikili(DUNYA_TABLO, r, taraf);
    const A = DUNYA_TABLO[a], B = DUNYA_TABLO[b];
    const [lo, mid, hi] = dunyaSicaklik(r, taraf);
    return { T: mid, Talt: lo, Tust: hi, P: kar(A[5], B[5], f), rho: kar(A[4], B[4], f), g: kar(A[6], B[6], f), vp: kar(A[2], B[2], f), vs: kar(A[3], B[3], f), Tetiket: 'tahmin', Petiket: 'model' };
  },
};

export const PROFILLER = { gunes, dunya } as const;
