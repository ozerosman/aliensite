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
}
export interface Yapi {
  id: string;
  ad: string;
  tur: 'kabe' | 'hatim' | 'kuyu' | 'tas' | 'bina' | 'tepe' | 'yol' | 'carsi';
  etiket: Etiket;
  /** Kâbe merkezli [doğu, kuzey] metre; yol için `yol` kullanılır. */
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
export interface YapiVerisi {
  uyari: string;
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
