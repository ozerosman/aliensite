// CİSİM PROFİLLERİ: yarıçapa göre sıcaklık, basınç, yoğunluk (ve Dünya'da dalga hızları).
// Her değerin bir güven etiketi ve kaynak kimliği var:
//   olculen : doğrudan gözlem (ör. taşınım bölgesinin tabanı, Dünya'nın süreksizlik derinlikleri, S'nin dış çekirdekte durması)
//   model   : ölçümlere uydurulmuş ya da hesaplanmış profil (PREM, Model S)
//   tahmin  : ölçümü yok, aralık geniş (Dünya'nın iç sıcaklığı)
import { DUNYA_TABLO, DUNYA_R_KM } from './veri/dunya.ts';
import { GUNES_TABLO, GUNES_R_KM } from './veri/gunes.ts';
import { JUPITER_TABLO, JUPITER_R_KM } from './veri/jupiter.ts';
import { SATURN_TABLO, SATURN_R_KM } from './veri/saturn.ts';
import { MARS_TABLO, MARS_R_KM, MARS_CEKIRDEK_KM, MARS_KABUK_KM } from './veri/mars.ts';

export type Etiket = 'olculen' | 'model' | 'tahmin';

export interface Kaynak { id: string; kisa: string; tam: string }
export const KAYNAKLAR: Record<string, Kaynak> = {
  'gunes-modelS': { id: 'gunes-modelS', kisa: 'Model S', tam: 'Christensen-Dalsgaard ve ark. 1996, Science 272, 1286' },
  'gunes-yuzey': { id: 'gunes-yuzey', kisa: 'yüzey sıcaklığı', tam: 'IAU 2015 Karar B3: nominal etkin sıcaklık 5772 K (Prša ve ark. 2016, AJ 152, 41)' },
  'gunes-taban': { id: 'gunes-taban', kisa: 'taşınım tabanı', tam: 'Christensen-Dalsgaard, Gough, Thompson 1991, ApJ 378, 413 (helyosismoloji)' },
  'dunya-prem': { id: 'dunya-prem', kisa: 'PREM', tam: 'Dziewonski ve Anderson 1981, Phys. Earth Planet. Inter. 25, 297' },
  'dunya-sicaklik': { id: 'dunya-sicaklik', kisa: 'aralık', tam: 'Anzellini ve ark. 2013, Science 340, 464 (iç çekirdek sınırı); Deschamps ve Cobden 2022, Front. Earth Sci. 10, 1031507 (çekirdek-manto sınırı). Ara noktalar kaba.' },
  'gaz-model': { id: 'gaz-model', kisa: 'gaz modeli', tam: 'Bu sitedeki hesap (araclar/gezegen-veri.mjs): kütle ve yarıçap NASA bilgi sayfalarından, 1 bar sıcaklığı Galileo\'dan (Jüpiter 166,1 K; Niemann ve ark. 1998) ve NASA\'dan (Satürn 134 K), adiyabatik sıcaklık, n = 1 politrop + ideal gaz durum denklemi, hidrostatik denge. Juno ya da Cassini\'nin ayrıntılı modeli DEĞİLDİR: çekirdeği ve helyum yağmurunu içermez.' },
  'jupiter-juno': { id: 'jupiter-juno', kisa: 'Juno yorumu', tam: 'Wahl ve ark. 2017, Geophys. Res. Lett. (Juno kütleçekim alanından seyrelmiş çekirdek: 0,3–0,5 R arası); Militzer ve ark. 2022, Planet. Sci. J.. Çekirdeğin varlığı ve boyu ölçümün YORUMUDUR.' },
  'jupiter-metal': { id: 'jupiter-metal', kisa: 'metalikleşme', tam: 'Hidrojenin metalikleşmesi kuramla ve deneyle ~100 GPa (1 Mbar) dolayında; keskin bir faz geçişi büyük olasılıkla yok (Chabrier ve ark. 2019, ApJ). Sınırın yeri belirsiz.' },
  'h2-kritik': { id: 'h2-kritik', kisa: 'kritik nokta', tam: 'Hidrojenin kritik noktası ≈ 33 K, ≈ 1,3 MPa; üçlü nokta ≈ 13,8 K, ≈ 7 kPa (laboratuvar değerleri, NIST Chemistry WebBook). Bu oturumda ayrıca doğrulanmadı, genel referans değeri.' },
  'saturn-halka': { id: 'saturn-halka', kisa: 'halka sismolojisi', tam: 'Mankovich ve Fuller 2021, Nature Astronomy: Satürn halkalarındaki dalgalardan kararlı katmanlı, seyrelmiş çekirdek (~%60 R, ~17 Dünya kütlesi).' },
  'saturn-yagmur': { id: 'saturn-yagmur', kisa: 'helyum yağmuru modeli', tam: 'Stevenson ve Salpeter 1977, ApJS; Mankovich ve Fortney 2020, ApJ: ~1 Mbar dolayında helyum hidrojende çözünmez, damlalar batar. Satürn\'ün fazla ışıması için önerilen açıklama; kesin kanıt değil.' },
  'mars-tayak': { id: 'mars-tayak', kisa: 'TAYAK (karma)', tam: 'Manto hız ve yoğunluğu: TAYAK modeli (Khan ve ark. 2016, InSight\'tan önce). Kabuk 39 km ve çekirdek 1830 km olacak şekilde bu sitede değiştirildi; ölçüm tablosu değil, karma modeldir.' },
  'mars-cekirdek': { id: 'mars-cekirdek', kisa: 'InSight çekirdeği', tam: 'Stähler ve ark. 2021, Science (çekirdek yarıçapı 1830 ± 40 km, yoğunluk 5,7–6,3 g/cm³); Irving ve ark. 2023, Nature (SKS: vp ≈ 4,9–5,0 km/s).' },
  'mars-kabuk': { id: 'mars-kabuk', kisa: 'InSight kabuğu', tam: 'Knapmeyer-Endrun ve ark. 2021, Science: alıcı fonksiyonlarından kabuk kalınlığı iki ya da üç katmanlı yorumla 20 ± 5 km ya da 39 ± 8 km.' },
  'mars-sicaklik': { id: 'mars-sicaklik', kisa: 'kaba aralık', tam: 'Mars\'ın iç sıcaklığının ölçümü yok. Yüzey 210 K (NASA); derindekiler bu sitenin kaba aralığı, kaynağı yok.' },
  'dunya-s': { id: 'dunya-s', kisa: 'S dalgası', tam: 'S dalgasının dış çekirdekten geçmemesi, deprem kayıtlarından (Oldham 1906, Gutenberg 1914)' },
};

/** malzeme: sahnedeki dokunun türü (malzeme.ts). 0 çekirdek plazması, 1 ışınım plazması, 2 taşınım hücreleri, 3 tane (granül),
 *  4 katı demir, 5 sıvı demir, 6 manto kayası, 7 kabuk kayası, 8 seyrelmiş çekirdek, 9 sıvı metalik hidrojen, 10 moleküler hidrojen (gazdan sıvıya). */
export interface Katman { ad: string; ic: number; dis: number; etiket: Etiket; kaynak: string; ne: string; malzeme: number; /** Bu katmanın DIŞ sınırı ne kadar biliniyor (çizgi biçimini belirler). */ sinir: Etiket }
export interface Ornek {
  /** Sıcaklık (K); bant varsa [alt, üst]. */
  T: number; Talt?: number; Tust?: number;
  P: number; rho: number;
  g?: number; vp?: number; vs?: number; c?: number;
  Tetiket: Etiket; Petiket: Etiket;
}
export interface Profil {
  id: 'gunes' | 'dunya' | 'jupiter' | 'saturn' | 'mars';
  /** T, P ve yoğunluk değerlerinin kaynak kimlikleri (HUD'daki etiketler için). */
  kaynak: { T: string; P: string; rho: string };
  /** Kütle (kg), tünel ve karşılaştırma için. */
  kutle: number;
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
  id: 'gunes', ad: 'Güneş', R: GUNES_R_KM, kutle: 1.98847e30, kaynak: { T: 'gunes-modelS', P: 'gunes-modelS', rho: 'gunes-modelS' },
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
  id: 'dunya', ad: 'Dünya', R: DUNYA_R_KM, kutle: 5.97219e24, kaynak: { T: 'dunya-sicaklik', P: 'dunya-prem', rho: 'dunya-prem' },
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

/** Basıncın (azalan) eşiği geçtiği r/R: tablo r'ye göre artan, P azalan. */
function rBasinc(tablo: number[][], sutun: number, esik: number): number {
  for (let i = 1; i < tablo.length; i++) {
    const A = tablo[i - 1], B = tablo[i];
    if (A[sutun] >= esik && B[sutun] < esik) return kar(A[0], B[0], (Math.log(A[sutun]) - Math.log(esik)) / (Math.log(A[sutun]) - Math.log(B[sutun])));
  }
  return 1;
}
function gazOrnek(tablo: number[][], r: number, taraf: 'dis' | 'ic'): Ornek {
  const [a, b, f] = ikili(tablo, r, taraf);
  const A = tablo[a], B = tablo[b];
  return { T: logKar(A[2], B[2], f), P: logKar(A[3], B[3], f), rho: logKar(A[4], B[4], f), g: kar(A[5], B[5], f), Tetiket: r > 0.9995 ? 'olculen' : 'tahmin', Petiket: 'model' };
}

// ---- Jüpiter ----
// Seyrelmiş çekirdek: Wahl ve ark. 2017'ye göre 0,3–0,5 R arası; kütleçekim alanına uyanların sınırı yaklaşık 0,4 R.
export const JUPITER_CEKIRDEK = 0.4;
export const JUPITER_METAL = rBasinc(JUPITER_TABLO, 3, 1e11);
export const jupiter: Profil = {
  id: 'jupiter', ad: 'Jüpiter', R: JUPITER_R_KM, kutle: 1.8986e27, kaynak: { T: 'gaz-model', P: 'gaz-model', rho: 'gaz-model' },
  katmanlar: [
    { ad: 'Seyrelmiş çekirdek (yorum)', ic: 0, dis: JUPITER_CEKIRDEK, etiket: 'model', kaynak: 'jupiter-juno', ne: 'Juno\'nun ölçtüğü kütleçekim alanından çıkarılan bir YORUM: ağır elementler tek bir sert çekirdekte değil, merkezden yaklaşık 0,3–0,5 R\'ye kadar hidrojene karışık. Ölçülen kütleçekim momentleri; çekirdek yorumdur.', malzeme: 8, sinir: 'tahmin' },
    { ad: 'Sıvı metalik hidrojen', ic: JUPITER_CEKIRDEK, dis: JUPITER_METAL, etiket: 'model', kaynak: 'jupiter-metal', ne: 'Yaklaşık 1 Mbar ve üstünde hidrojen elektrik iletir. İletken sıvının akışı Jüpiter\'in manyetik alanını üretir. Üst sınır keskin bir geçiş değil.', malzeme: 9, sinir: 'tahmin' },
    { ad: 'Moleküler hidrojen: gazdan sıvıya', ic: JUPITER_METAL, dis: 1, etiket: 'model', kaynak: 'h2-kritik', ne: 'Burada gaz ile sıvı arasında bir sınır yok: sıcaklık hidrojenin kritik noktasının çok üstünde, yoğunluk sürekli artıyor. Gaz fark edilmeden sıvıya dönüşüyor. "1 bar" yüzey değil, bir ölçü kotu.', malzeme: 10, sinir: 'tahmin' },
  ],
  ornekle: (r, taraf = 'dis') => gazOrnek(JUPITER_TABLO, r, taraf),
};

// ---- Satürn ----
export const SATURN_CEKIRDEK = 0.6;
export const SATURN_YAGMUR_UST = rBasinc(SATURN_TABLO, 3, 5e10);
export const saturn: Profil = {
  id: 'saturn', ad: 'Satürn', R: SATURN_R_KM, kutle: 5.6832e26, kaynak: { T: 'gaz-model', P: 'gaz-model', rho: 'gaz-model' },
  katmanlar: [
    { ad: 'Seyrelmiş çekirdek', ic: 0, dis: SATURN_CEKIRDEK, etiket: 'model', kaynak: 'saturn-halka', ne: 'Halkalardaki salınımlardan çıkarılan model: merkezden ~%60 R\'ye kadar ağır elementler hidrojene karışık (~17 Dünya kütlesi) ve katman katman kararlı.', malzeme: 8, sinir: 'model' },
    { ad: 'Helyum yağmuru bölgesi', ic: SATURN_CEKIRDEK, dis: SATURN_YAGMUR_UST, etiket: 'model', kaynak: 'saturn-yagmur', ne: 'MODEL: bu basınçlarda helyum hidrojende çözünmez ve damlalara ayrılır; damlalar daha yoğun olduğu için batar. Batarken kütleçekim enerjisi ısıya döner. Satürn\'ün güneşten aldığından fazla ışımasının açıklaması olarak önerildi; kanıt değil.', malzeme: 9, sinir: 'tahmin' },
    { ad: 'Moleküler hidrojen: gazdan sıvıya', ic: SATURN_YAGMUR_UST, dis: 1, etiket: 'model', kaynak: 'h2-kritik', ne: 'Jüpiter\'deki gibi: keskin yüzey yok, gaz sürekli sıvıya geçer. Helyum yağmuru başlamadan önceki karışık bölge.', malzeme: 10, sinir: 'tahmin' },
  ],
  ornekle: (r, taraf = 'dis') => gazOrnek(SATURN_TABLO, r, taraf),
};

// ---- Mars ----
// Sıcaklık bandı (K): [derinlik km, alt, orta, üst]. Ölçümü yok, kaba aralık (kaynak: mars-sicaklik).
const MARS_SICAKLIK: [number, number, number, number][] = [
  [0, 210, 210, 210], [39, 400, 650, 900], [500, 1100, 1400, 1700], [1559.5, 1500, 1900, 2300], [3389.5, 1500, 1950, 2400],
];
function marsSicaklik(r: number): [number, number, number] {
  const d = (1 - r) * MARS_R_KM;
  for (let i = 1; i < MARS_SICAKLIK.length; i++) {
    const A = MARS_SICAKLIK[i - 1], B = MARS_SICAKLIK[i];
    if (d <= B[0]) { const f = (d - A[0]) / (B[0] - A[0]); return [kar(A[1], B[1], f), kar(A[2], B[2], f), kar(A[3], B[3], f)]; }
  }
  const s = MARS_SICAKLIK[MARS_SICAKLIK.length - 1]; return [s[1], s[2], s[3]];
}
export const MARS_R_CEKIRDEK = MARS_CEKIRDEK_KM / MARS_R_KM;
export const MARS_R_KABUK = (MARS_R_KM - MARS_KABUK_KM) / MARS_R_KM;
export const mars: Profil = {
  id: 'mars', ad: 'Mars', R: MARS_R_KM, kutle: 6.4171e23, kaynak: { T: 'mars-sicaklik', P: 'mars-tayak', rho: 'mars-tayak' },
  katmanlar: [
    { ad: 'Sıvı çekirdek', ic: 0, dis: MARS_R_CEKIRDEK, etiket: 'olculen', kaynak: 'mars-cekirdek', ne: 'InSight, çekirdekten yansıyan S dalgasını (ScS) gördü: yarıçap 1830 ± 40 km. Yoğunluğu 5,7–6,3 g/cm³; saf demirden hafif, yani içinde kükürt gibi hafif elementler var.', malzeme: 5, sinir: 'olculen' },
    { ad: 'Manto', ic: MARS_R_CEKIRDEK, dis: MARS_R_KABUK, etiket: 'model', kaynak: 'mars-tayak', ne: 'Katı kaya. Hız ve yoğunluk profili InSight öncesi TAYAK modelinden; InSight\'ın çekirdek yarıçapına göre kesildi. Üstte yaklaşık 500 km kalınlığında soğuk, sert litosfer var (Khan ve ark. 2021).', malzeme: 6, sinir: 'olculen' },
    { ad: 'Kabuk', ic: MARS_R_KABUK, dis: 1, etiket: 'olculen', kaynak: 'mars-kabuk', ne: 'InSight alıcı fonksiyonlarına göre kalınlık 20 ± 5 km ya da 39 ± 8 km; iki yorum da veriye uyuyor. Sahnede önce 39 km çizilir; düğme 20 km yorumuna geçirir.', malzeme: 7, sinir: 'olculen' },
  ],
  ornekle(r, taraf = 'dis') {
    const [a, b, f] = ikili(MARS_TABLO, r, taraf);
    const A = MARS_TABLO[a], B = MARS_TABLO[b];
    const [lo, mid, hi] = marsSicaklik(r);
    return { T: mid, Talt: lo, Tust: hi, P: kar(A[5], B[5], f), rho: kar(A[4], B[4], f), g: kar(A[6], B[6], f), vp: kar(A[2], B[2], f), vs: kar(A[3], B[3], f), Tetiket: 'tahmin', Petiket: 'model' };
  },
};

export const PROFILLER = { gunes, dunya, jupiter, saturn, mars } as const;
