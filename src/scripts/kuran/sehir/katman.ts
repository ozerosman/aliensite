// KURAN · ŞEHİR YÜRÜYÜŞÜ · KATMANLAR (v0.31). Saf modül: yapı verisi tipleri, etiket süzgeci, yıl geçerliliği.
export type Etiket = 'kaynakta-var' | 'yorum' | 'temsili';
export const ETIKETLER: Etiket[] = ['kaynakta-var', 'yorum', 'temsili'];
export const ETIKET_AD: Record<Etiket, string> = { 'kaynakta-var': 'Kaynakta var', yorum: 'Yorum', temsili: 'Temsilî' };

export interface Kaynak {
  eser: string;
  yer?: string;
  not?: string;
}
export interface YapiOlcu {
  yariX?: number;
  yariY?: number;
  yukseklik?: number;
  yon?: number;
  r?: number;
  not?: string;
  /** Mescit: gölgeli (direkli, dal örtülü) bölüm hangi duvar tarafında: kıble yönü */
  kible?: 'kuzey' | 'guney';
  /** Mescit: direk sırası sayısı (kıble duvarına paralel) */
  direk?: number;
  /** Hücre (oda) sayısı */
  oda?: number;
}
export interface Yapi {
  id: string;
  ad: string;
  tur: 'kabe' | 'hatim' | 'kuyu' | 'tas' | 'bina' | 'tepe' | 'yol' | 'carsi' | 'meydan' | 'mescit' | 'hucre' | 'kuba' | 'nokta';
  etiket: Etiket;
  /** Şehir merkezli [doğu, kuzey] metre (Mekke'de Kâbe, Medine'de Mescid-i Nebevî'nin ilk yeri); yol için `yol` kullanılır. */
  konum?: [number, number];
  yol?: [number, number][];
  yil: [number, number];
  olcu?: YapiOlcu;
  kaynak: Kaynak[];
  aciklama: string;
  /** Olay kartı açılacak yer: bu yarıçap (m) içinde hiçbir halk figürü durmaz ya da yürümez. */
  figursuz?: number;
  /** Pazar gibi yerlerde satılan mallar ve her birinin etiketi, kaynağı. */
  mallar?: { id: string; ad: string; etiket: Etiket; kaynak: string }[];
}
export interface Yerlesim {
  etiket: 'temsili';
  tohum: number;
  yil: [number, number];
  kaynak: Kaynak[];
  aciklama: string;
}
/** Bir hurma bahçesi mevsimi: aylar (1–12), etiket ve kaynak/yorum notu. */
export interface Sezon {
  id: string;
  ad: string;
  aylar: number[];
  etiket: Etiket;
  not: string;
}
export interface BahceProfil {
  tohum: number;
  /** üst sınır */
  adet: number;
  /** aday hücre aralığı (m) */
  hucre: number;
  /** bahçelerin yer alabileceği daireler: [x, y, r] */
  bolgeler: [number, number, number][];
  /** bahçe kenar uzunluğu aralığı (m) */
  boy: [number, number];
  /** en çok eğim (yükseklik/yatay) */
  egim: number;
  sezonlar: Sezon[];
  etiket: Etiket;
  kaynak: Kaynak[];
  aciklama: string;
}
export interface Kume {
  merkez: [number, number];
  yaricap: number;
  /** merkezde boş bırakılan yarıçap (m) */
  bosluk: number;
  /** ızgara açısı (derece) */
  aci: number;
  /** hücrenin boş kalma olasılığı */
  bos: number;
  /** evlerin bu kümeden dışarı seyrelme ölçeği (m) */
  yayil?: number;
  /** Verilirse bu kümedeki yapıların bu oranı çadır, kalanı hasır/saz sundurmadır (panayır obası); verilmezse Mekke ve Medine'nin karışık dağılımı. */
  cadirOran?: number;
}
/** Panayır: kurulduğu günler, çadır ve ateş başı dağılımı, şiir dinleme halkaları, deve konak yerleri. Hepsi temsilîdir; yeri ve sayısı kaynakta yok. */
export interface PanayirProfil {
  tohum: number;
  /** Panayırın kurulduğu günler (ayın günü, kapalı aralık) ve kaydırıcının açılış günü */
  gunler: { ilk: number; son: number; varsayilan: number; ay: string };
  /** panayıra kalabalığın doluşu: kurulduktan sonra kaç günde tam kalabalığa ulaşılır */
  dolusGunu: number;
  /** ateş başları: sayı ve en çok yarıçap */
  ates: { adet: number; kume: number; yaricap: [number, number] };
  /** şiir dinleme halkaları */
  halka: { adet: number; yaricap: [number, number]; kisi: [number, number] };
  /** deve konak yerleri: yer sayısı, yer başına çöken deve sayısı */
  konak: { adet: number; deve: [number, number] };
  etiket: Etiket;
  kaynak: Kaynak[];
  aciklama: string;
}
export interface SehirProfil {
  ad: string;
  merkez: { enlem: number; boylam: number };
  /** ses havasının kimliği (ses/havalar.ts) */
  havasi: string;
  /** kutsal yapı: HUD uzaklığı, kuşbakışı merkezi ve müziğin sustuğu yer ("kabe", "mescit") */
  kutsal: string;
  hudUzak: string;
  /** kutsal yapıya bu yarıçapta müzik ve def tamamen susar; ikincisinde başlar */
  kutsalYakin: [number, number];
  /** yaw verilmezse kutsal yapıya (panayırda meydana) bakılır */
  baslangic: { x: number; y: number; yaw?: number };
  /** tavaf yapılıyor mu (yalnız Kâbe) */
  tavaf: boolean;
  zemin?: { duz?: [number, number]; cekirdek?: [number, number] };
  /** verilmezse tek çekirdek mahalle (Mekke); verilirse her küme ayrı kurulur */
  kumeler?: Kume[];
  /** halkın kuyuları: verilmezse çevreden rastgele seçilir */
  kuyular?: [number, number][];
  /** evler için üst sınır */
  evAdet?: number;
  /** karavan gelişi yönü (derece, kuzeyden doğuya) */
  kervanYon?: number;
  /** nüfus ölçeği: halk rolü sayıları bununla çarpılır (1 = Mekke) */
  nufus?: number;
  bahce?: BahceProfil;
  panayir?: PanayirProfil;
  /** kuşbakışı başlangıç yüksekliği (m) */
  kusYuk?: number;
}
export interface YapiVerisi {
  uyari: string;
  profil?: SehirProfil;
  etiketler: Record<Etiket, string>;
  yapilar: Yapi[];
  yerlesim: Yerlesim;
}
export interface CarsiVerisi {
  tezgahlar: string[];
  satirAralik: number;
  tezgahAralik: number;
}

/** Yapı, o yılda geçerli mi (kapalı aralık). */
export const yildaGecerli = (y: { yil: [number, number] }, yil: number) => yil >= y.yil[0] && yil <= y.yil[1];

export type Gorunur = Record<Etiket, boolean>;
export const HEPSI_ACIK: Gorunur = { 'kaynakta-var': true, yorum: true, temsili: true };

/** Gösterilecek yapılar: yılda geçerli ve etiketi açık olanlar. */
export const gorunenler = (yapilar: Yapi[], yil: number, g: Gorunur) => yapilar.filter((y) => yildaGecerli(y, yil) && g[y.etiket]);

/** Etiketin kaynak-göster renklerinde karşılığı (CSS rengi); düz, yarı saydam ya da tel. */
export const ETIKET_BICIM: Record<Etiket, { renk: number; opaklik: number; tel: boolean }> = {
  'kaynakta-var': { renk: 0x4fb286, opaklik: 1, tel: false },
  yorum: { renk: 0xe0a440, opaklik: 0.5, tel: false },
  temsili: { renk: 0x6aa3d8, opaklik: 1, tel: true },
};

/** Yıl durağına yaklaştırılmış yıl (kaydırıcı sürekli, duraklar 610/622/632). */
export function yilDuragi(yil: number, duraklar: number[]): number {
  return duraklar.reduce((a, b) => (Math.abs(b - yil) < Math.abs(a - yil) ? b : a));
}
