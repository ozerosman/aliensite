// URUK 3B veri ve yerleşim (v0.30). Her yapı: ne olduğu, ölçüsü, etiketi, kaynağı.
// Koordinatlar metre; x doğu, y kuzey. Yapıların birbirine göre yeri ŞEMATİK (kazı planlarından ölçeklemedim); ölçüler yayından.
// Etiket kimlikleri site.config.ts → bilgiEtiketleri'nden: bulgu, yorum, spekulasyon, tamamlama.

export interface Bilgi {
  ad: string;
  etiket: 'bulgu' | 'yorum' | 'spekulasyon' | 'tamamlama';
  metin: string;
  kaynak?: string;
  kaynakUrl?: string;
}

const CDLI = 'https://cdli.ox.ac.uk/wiki/doku.php?id=uruk_mod._warka';
const NORTON = 'https://nerd.wwnorton.com/ebooks/epub/histartglobal/EPUB/content/1.3.0.2-chapter03.xhtml';
const SMART = 'https://human.libretexts.org/Bookshelves/Art/Art_History_and_Theory/SmartHistory_of_Art_2e/02%3A_SmartHistory_of_Art_II-_Ancient_Mediterranean/07%3A_Ancient_Near_East/7.01%3A_Sumerian/7.1.02%3A_White_Temple_and_ziggurat_Uruk';
const ARTEFACTS = 'https://www.artefacts-berlin.de/portfolio-item/uruk-visualisation-project-the-white-temple/';
const WIKI_URUK = 'https://en.wikipedia.org/wiki/Uruk';
const WIKI_ANU = 'https://en.wikipedia.org/wiki/Anu_ziggurat';
const MET = 'https://www.metmuseum.org/toah/hd/uruk/hd_uruk.htm';
const CARLOS = 'https://collections.carlos.emory.edu/objects/972/cone-for-mosaic-wall-decoration';
const ICOM = 'https://icom.museum/en/object/red-black-and-white-painted-terracotta-cones-mosaic-and-detail-uruk-end-of-the-4th-millennium-bc-8-10-x-o-1-5-3-cm-for-a-single-cone/';

/** Yapı yerleşimi: köşeleri ana yönlere bakan dikdörtgenin dönüşü (z ekseni etrafında, derece). Köşeler ana yönde ⇒ kenarlar 45° döner. */
export const KOSE_ANA_YON = 45;

export const sematikNot =
  'Yapıların birbirine uzaklığı ve yönü şematik; kazı planından ölçeklemedim. Kent gerçekte bundan çok daha geniş (Geç Uruk\'ta yaklaşık 2,5 km²); sahneyi sıkıştırdım. Ölçüler yayından, her yapının kutusunda kaynağı var. Kazıyla bilinen, kaynağı olan ölçüdür; yükseklikleri, çatıları ve aradaki mahalleyi ben tamamladım ve ayrı etiketledim.';

export const bilgiler: Record<string, Bilgi> = {
  anuTeras: {
    ad: 'Anu terası (Kullaba)',
    etiket: 'bulgu',
    metin: 'Uruk IV\'te başlayan, defalarca yükseltilip genişletilen kerpiç-bitüm teras; en az on kez yükseltilmiş, yaklaşık 12–13 m yüksekliğe çıkmış. Üst yüzeyi yaklaşık 45 × 50 m. Çıkış rampa ve merdivenlerledir. Eğimli yüzlerin ölçüsünü ve nişlerini ben şematik çizdim.',
    kaynak: 'artefacts-berlin / DAI Uruk görselleştirme; Wikipedia, Anu ziggurat',
    kaynakUrl: ARTEFACTS,
  },
  anuYapi: {
    ad: 'Terasın üstündeki yapı (Uruk IV)',
    etiket: 'tamamlama',
    metin: 'Uruk IV katmanında terasın üstünde bir yapı bulunduğu biliniyor; ama biçimini ve yüksekliğini bilmiyorum. Beyaz Tapınak\'a benzeyen üç bölümlü bir yapı koydum. Beyaz Tapınak ise bir sonraki dönemin (Uruk III) yapısı; "sonraki katman" anahtarını açınca görünür.',
    kaynak: 'Wikipedia, Anu ziggurat',
    kaynakUrl: WIKI_ANU,
  },
  beyazTapinak: {
    ad: 'Beyaz Tapınak',
    etiket: 'bulgu',
    metin: 'Uruk III\'e (yaklaşık MÖ 3100–2900) ait; yaklaşık 17,5 × 22,3 m, köşeleri ana yönlere bakıyor, üç bölümlü plan (uzun orta salon, iki yanda odalar). Duvarlar alçı sıvayla beyaz, nişli. Uzun ekseninin hangi yöne baktığını kaynaklar vermiyor, ben KB–GD seçtim (tamamlama); köşelerin ana yönlerde olması ise kaynaklı. Yüksekliği de tamamlama.',
    kaynak: 'Smarthistory (Uruk, Beyaz Tapınak); Norton, Uruk dönemi',
    kaynakUrl: SMART,
  },
  eannaTempleD: {
    ad: 'D Tapınağı (Eanna, Uruk IV)',
    etiket: 'bulgu',
    metin: 'Eanna alanındaki büyük D Tapınağı yaklaşık 80 × 50 m, dolgulanmış önceki avlunun üzerinde duruyor. Duvarlar nişli kerpiç tuğla. Yüksekliğini ve çatısını kaynak vermiyor; ben tamamladım. Köşelerini ana yönlere çevirmem de tamamlama: Uruk IV için bunu kaynakta bulmadım.',
    kaynak: 'CDLI Wiki, Uruk (Warka), Late Uruk Eanna',
    kaynakUrl: CDLI,
  },
  riemchen: {
    ad: 'Riemchen Binası (Uruk IVb)',
    etiket: 'bulgu',
    metin: 'Adını 16 × 16 cm\'lik "Riemchen" tuğlasından alıyor; Taş-Koni Tapınağı yıkıldıktan sonra onun anısına kurulmuş, ortasında yanan bir ateş vardı diye yorumlanıyor. Ölçüsünü bulamadım: kutu boyutu ve yüksekliği tamamlama.',
    kaynak: 'Wikipedia, Uruk (Eanna bölgesi)',
    kaynakUrl: WIKI_URUK,
  },
  mozaikAvlu: {
    ad: 'Koni mozaikli avlu ve sütunlar',
    etiket: 'bulgu',
    metin: 'Uruk IV\'ün Eanna\'sında avlu duvarları ve sütunlar kil ya da taş koni uçlarından mozaiklerle kaplanmıştı: koniler 8–11 cm boyunda, ucu 1,5–3 cm çapında, kırmızı, siyah ve beyaz boyalı; kalın bir çamur sıvaya yan yana çakılıp zikzak, baklava ve üçgen desenleri oluşturuyor. Avluyu ve sütunların boyunu, çapını ve sayısını şematik çizdim.',
    kaynak: 'ICOM, Uruk koni mozaiği; Carlos Müzesi, mozaik konisi',
    kaynakUrl: ICOM,
  },
  kalkerTemel: {
    ad: 'Kireçtaşı Tapınağı (Uruk V), gömülü iz',
    etiket: 'bulgu',
    metin: 'Bir önceki katmanın (Uruk V) büyük tapınağı yaklaşık 76 × 30 m; Uruk IV\'te üstü dolduruldu. Burada yalnız yerini çizgiyle gösteriyorum, çünkü bu sahnenin tarihinde ayakta değildi. Konumu şematik.',
    kaynak: 'Norton, Uruk dönemi; Wikipedia, Uruk',
    kaynakUrl: NORTON,
  },
  konut: {
    ad: 'Konut dokusu',
    etiket: 'tamamlama',
    metin: 'Tapınak alanlarının arasındaki evlerin yeri, sayısı ve biçimi bu sahnede kazıyla bilinmiyor; ben dokuyu bir kerpiç ev kümesi olarak doldurdum. Sokak düzeni, yükseklik ve çatı bana ait.',
  },
  nehir: {
    ad: 'Fırat\'ın kolu ve kanal',
    etiket: 'tamamlama',
    metin: 'Kentin Fırat\'ın bir koluna ve kanallara dayandığı kabul ediliyor; ama bu sahnenin tarihindeki akışın yeri bende yok. Su yollarını şematik çizdim.',
  },
  hurma: {
    ad: 'Hurma ve kamışlık',
    etiket: 'tamamlama',
    metin: 'Suyun kıyısına ortam olarak koydum; tek tek ağaçların yeri bilinmiyor.',
  },
  sur: {
    ad: 'Kent suru (Erken Hanedan)',
    etiket: 'bulgu',
    metin: 'Uruk suru Erken Hanedan dönemine (yaklaşık MÖ 2900–2350) ait; MÖ 3300\'de yoktu, bu yüzden "sonraki katman" anahtarının arkasında. Güzergâhı, yüksekliğini, kalınlığını ve burçlarını şematik çizdim: bunlar tamamlama.',
    kaynak: 'Metropolitan Museum of Art, "Uruk: The First City"',
    kaynakUrl: MET,
  },
};

export interface KutuYapi {
  /** merkez, metre */
  x: number;
  y: number;
  /** boyutlar: u (yerel x), v (yerel y), yükseklik */
  u: number;
  v: number;
  h: number;
  /** z ekseni etrafında dönüş, derece (saat yönünün tersine) */
  don: number;
}

/** Su yolları (şematik): nehir kolu ve iç kanal; genişlik metre. */
export const nehir = {
  genislik: 34,
  nokta: [
    [340, 210],
    [270, 70],
    [250, -80],
    [205, -190],
    [70, -255],
    [-100, -240],
    [-250, -195],
    [-335, -105],
  ] as [number, number][],
};
export const kanal = {
  genislik: 9,
  nokta: [
    [205, -190],
    [100, -125],
    [-10, -75],
    [-90, 5],
    [-125, 70],
  ] as [number, number][],
};

/** Anu terası: dönüş 45° ⇒ köşeler ana yönlerde. Üst yüz 45 × 50 m; tabana doğru yamaç. */
export const anu = {
  merkez: { x: -180, y: 120 },
  ust: { u: 45, v: 50 },
  taban: { u: 61, v: 66 },
  yuk: 12.5,
  don: KOSE_ANA_YON,
  /** Rampa: terasın güneydoğu yüzünden çıkar (şematik). */
  rampaUzun: 34,
  rampaGenis: 7,
};

export const beyazTapinak = { u: 22.3, v: 17.5, h: 9, don: 135 };
export const anuUstYapi = { u: 20, v: 15, h: 7 };

/** Eanna: yerel çerçeve dönüşü 45° (köşeler ana yönlerde). Konumlar bu çerçevede (u, v) metre. */
export const eanna = {
  merkez: { x: 105, y: -40 },
  don: KOSE_ANA_YON,
  templeD: { u: -4, v: 62, bu: 80, bv: 50, h: 14 },
  riemchen: { u: -78, v: -8, bu: 42, bv: 30, h: 8 },
  avlu: { u: 0, v: 0, bu: 54, bv: 38 },
  kalker: { u: 92, v: -6, bu: 76, bv: 30 },
  /** Sütun sırası: avlunun orta çizgisinde dört çift (şematik). */
  sutunCap: 2.6,
  sutunYuk: 8,
};

/** Suru: elips (a, b) m; burç aralığı. */
export const sur = { a: 330, b: 262, h: 9, kalin: 6, burcAralik: 42 };

/** Yürüme sınırı (elips). */
export const SINIR = { a: 318, b: 250 };
