// GÖBEKLİTEPE 3B: SAHNENİN VERİSİ (v0.18.1). Yapılar, dikilitaşlar, kabartmalar, katmanlar ve metinleri burada durur; sahne koda gömülü sayı taşımaz.
//
// Ölçü kaynağı: Haklay ve Gopher (2020), "Geometry and Architectural Planning at Göbekli Tepe", Cambridge Archaeological Journal
// (https://doi.org/10.1017/S0959774319000660). Orada bildirilenler: B yapısı çevre duvarı ≈ 9 m çap, 9 T dikilitaş; C iç duvar ≈ 11 m, 11 dikilitaş,
// dış duvar iç çapı ≈ 17 m, 8 dikilitaş; D ≈ 14 m, 11 bağlı dikilitaş; çevre dikilitaşları 3–4 m, ortadakiler 5,5 m'ye kadar (D için);
// B, C, D merkezleri kenarı ≈ 19,25 m olan ideal bir eşkenar üçgenin köşelerine 25–28 cm uzaklıkta, bozulma %1,5'ten az.
// Burada olmayan her ölçü (dikilitaş kalınlığı, yerleşimin doğu-batı sırası, A'nın yeri, katman II yapıları) bu modelde şematiktir ve arayüzde öyle yazılır.
import { MAKALE_KENAR, idealUcgen, type Nokta } from './gobekli-geo.ts';

export type Etiket = 'bulgu' | 'yorum' | 'spekulasyon';

export interface Bilgi {
  ad: string;
  etiket: Etiket;
  metin: string;
  kaynak?: string;
  kaynakUrl?: string;
}

export interface KabartmaNesne extends Bilgi {
  id: string;
  /** Doku üzerinde kutu: [x, y, genişlik, yükseklik], hepsi 0–1, y yukarıdan aşağıya. */
  kutu: [number, number, number, number];
}

export interface DikilitasTanim {
  id: string;
  ad: string;
  /** Kabartmalı yüz için doku oranı (genişlik / yükseklik). */
  nesneler: KabartmaNesne[];
}

export interface YapiTanim {
  id: 'A' | 'B' | 'C' | 'D';
  merkez: Nokta;
  /** Çevre duvarının iç yarıçapı (m). */
  yaricap: number;
  /** Çevre dikilitaşı sayısı. */
  dikilitas: number;
  /** İkinci (dış) halka: iç yarıçap ve dikilitaş sayısı. */
  dis?: { yaricap: number; dikilitas: number };
  /** Çevre dikilitaşlarının yüksekliği (m): kaynak "3–4 m" diyor. */
  cevreYukseklik: number;
  /** Ortadaki iki dikilitaşın yüksekliği (m). D için kaynaktan, diğerleri orantıyla tahmin. */
  ortaYukseklik: number;
  ortaYuksekligiKaynaktan: boolean;
  /** Halkada ilk dikilitaşın açısı (derece, doğu 0, kuzey 90). */
  baslangic: number;
  bilgi: Bilgi;
}

const U = idealUcgen(MAKALE_KENAR);
const HK = 'Haklay ve Gopher, 2020';
const HK_URL = 'https://doi.org/10.1017/S0959774319000660';

/** Dikilitaş boyunun halka çapına oranı: D'de 5,5 / 14. Diğer yapılarda orta dikilitaş yüksekliği bu oranla tahmin edildi. */
const ORAN = 5.5 / 14;

export const yapilar: YapiTanim[] = [
  {
    id: 'B',
    merkez: U.B,
    yaricap: 4.5,
    dikilitas: 9,
    cevreYukseklik: 3.2,
    ortaYukseklik: +(ORAN * 9).toFixed(1),
    ortaYuksekligiKaynaktan: false,
    baslangic: 90,
    bilgi: {
      ad: 'B yapısı',
      etiket: 'bulgu',
      metin: 'Çevre duvarı yaklaşık 9 m çapında; şimdiye dek dokuz T dikilitaşı açığa çıktı, ortada iki dikilitaş var. Daha geniş (yaklaşık 14 m) ikinci bir duvar olması mümkün. B yapısı tam kazılmadı.',
      kaynak: HK,
      kaynakUrl: HK_URL,
    },
  },
  {
    id: 'C',
    merkez: U.C,
    yaricap: 5.5,
    dikilitas: 11,
    dis: { yaricap: 8.5, dikilitas: 8 },
    cevreYukseklik: 3.5,
    ortaYukseklik: +(ORAN * 11).toFixed(1),
    ortaYuksekligiKaynaktan: false,
    baslangic: 90,
    bilgi: {
      ad: 'C yapısı',
      etiket: 'bulgu',
      metin: 'İç duvarın iç çapı en çok yaklaşık 11 m, on bir çevre dikilitaşı var. Dış duvarın iç çapı yaklaşık 17 m ve şimdilik sekiz dikilitaşı görünüyor. Ortada iki dikilitaş duruyor.',
      kaynak: HK,
      kaynakUrl: HK_URL,
    },
  },
  {
    id: 'D',
    merkez: U.D,
    yaricap: 7,
    dikilitas: 11,
    cevreYukseklik: 3.5,
    ortaYukseklik: 5.5,
    ortaYuksekligiKaynaktan: true,
    baslangic: 0,
    bilgi: {
      ad: 'D yapısı',
      etiket: 'bulgu',
      metin: 'En çok yaklaşık 14 m iç çaplı, on bir T dikilitaşı birbirine duvarla bağlı. Ortada iki dikilitaş, 18 ve 31, 5,5 m\'ye kadar yükseliyor. Kazının en iyi korunmuş katman III yapısı; duvar sıvası burada saklanmış.',
      kaynak: HK,
      kaynakUrl: HK_URL,
    },
  },
];

/** A yapısı: yalnız kısmen kazıldı. Çapı bilinmiyor; modelde sadece dört dikilitaşlık bir yay ve şematik konum. */
export const aYapisi = {
  merkez: { x: -17, y: 20 } as Nokta,
  yaricap: 6,
  dikilitas: 4,
  bilgi: {
    ad: 'A yapısı',
    etiket: 'bulgu' as Etiket,
    metin: 'Yalnız kısmen kazıldı: dört çevre dikilitaşı açıkta, ortadaki dikilitaşlar düz duvarlara bağlı. Çapı verilmediği için burada yalnız dört dikilitaşlık bir yay çizildi; yeri ve yarıçapı şematik, kazı planından alınmadı.',
    kaynak: HK,
    kaynakUrl: HK_URL,
  } as Bilgi,
};

export const sematikNot =
  'Boyutlar ve yükseklikler yayınlardan; dikilitaş kalınlığı, B ile C\'nin doğu-batı sırası, A\'nın yeri ve katman II yapılarının yeri şematik. Bu bir kazı planı değil, ölçeği tutan bir model.';

// ---------------------------------------------------------------------------------------------
// Kabartmalar
// ---------------------------------------------------------------------------------------------

const DAI_18 = 'DAI, Göbekli Tepe Research Project';

export const dikilitas18: DikilitasTanim = {
  id: 'p18',
  ad: 'Dikilitaş 18 (D yapısı, ortada)',
  nesneler: [
    {
      id: 'kollar',
      ad: 'Kollar',
      kutu: [0.0, 0.1, 1.0, 0.36],
      etiket: 'bulgu',
      metin: 'D yapısının ortadaki iki dikilitaşından birinde (18) kollar kabartma olarak işlenmiş. Çizimdeki biçim benim sadeleştirmem; kaynaktan yalnız kolların, ellerin ve kuşağın bulunduğu geliyor.',
      kaynak: DAI_18,
    },
    {
      id: 'eller',
      ad: 'Eller',
      kutu: [0.28, 0.38, 0.44, 0.14],
      etiket: 'bulgu',
      metin: 'Eller kuşağın üstünde işlenmiş. Çizimdeki parmak ve duruş ayrıntısı şematik.',
      kaynak: DAI_18,
    },
    {
      id: 'kusak',
      ad: 'Kuşak (kemer)',
      kutu: [0.04, 0.5, 0.92, 0.1],
      etiket: 'bulgu',
      metin: 'Belde bir kuşak (kemer) var. İki dikilitaşta kollar ve eller kuşağın üstünde işlenmiş.',
      kaynak: DAI_18,
    },
    {
      id: 'insan',
      ad: 'İnsana benzeyen duruş',
      kutu: [0.0, 0.0, 1.0, 1.0],
      etiket: 'yorum',
      metin: 'Kollar, eller ve kuşak bir arada okununca T biçimli dikilitaşlar insan bedeni olarak yorumlanıyor: yatay başlık baş, dikey gövde beden. Kimi ya da neyi temsil ettikleri kazıdan çıkmıyor; ata, ruh ya da kurucu gibi okumalar yorum düzeyinde.',
      kaynak: DAI_18,
    },
  ],
};

export const dikilitas43: DikilitasTanim = {
  id: 'p43',
  ad: 'Dikilitaş 43, "Akbaba Taşı" (D yapısı, duvarda)',
  nesneler: [
    {
      id: 'akbaba',
      ad: 'Akbaba',
      kutu: [0.04, 0.03, 0.92, 0.27],
      etiket: 'bulgu',
      metin: 'Batıya bakan geniş yüzün tamamı kabartmalarla kaplı; baskın olan büyük bir akbaba. Sol kanadını kaldırmış, sağ kanadı öne uzanıyor.',
      kaynak: DAI_18,
      kaynakUrl: 'https://www.dainst.blog/the-tepe-telegrams/page/9/',
    },
    {
      id: 'akrep',
      ad: 'Akrep',
      kutu: [0.38, 0.33, 0.58, 0.2],
      etiket: 'bulgu',
      metin: 'Büyük bir akrep, kuşların ve yılanların arasında yer alıyor.',
      kaynak: DAI_18,
      kaynakUrl: 'https://dainst.blog/the-tepe-telegrams/?p=562',
    },
    {
      id: 'kuslar',
      ad: 'Kuşlar',
      kutu: [0.04, 0.33, 0.32, 0.2],
      etiket: 'bulgu',
      metin: 'Aynı yüzde birkaç kuş daha var. Kabartmaların yüzdeki yerleşimi şematik; kaynaktan yalnız hangi canlıların bulunduğu geliyor.',
      kaynak: DAI_18,
      kaynakUrl: 'https://dainst.blog/the-tepe-telegrams/?p=562',
    },
    {
      id: 'yilan',
      ad: 'Yılan',
      kutu: [0.04, 0.56, 0.92, 0.12],
      etiket: 'bulgu',
      metin: 'Yılanlar da aynı yüzdeki hayvanlar arasında.',
      kaynak: DAI_18,
      kaynakUrl: 'https://dainst.blog/the-tepe-telegrams/?p=562',
    },
    {
      id: 'insan',
      ad: 'Başsız insan figürü',
      kutu: [0.28, 0.7, 0.44, 0.27],
      etiket: 'bulgu',
      metin: 'Hayvanların arasında başsız bir insan bedeni gösterilmiş.',
      kaynak: DAI_18,
      kaynakUrl: 'https://dainst.blog/the-tepe-telegrams/?p=562',
    },
    {
      id: 'anlam',
      ad: 'Sahnenin anlamı',
      kutu: [0.0, 0.0, 1.0, 1.0],
      etiket: 'yorum',
      metin: 'Kazı ekibi, insan başlı hayvanları ve başsız bedenleri öncül Neolitik\'teki kafatası uygulamalarıyla ilişkilendiriyor. Akbabanın ve başsız figürün tam anlamı tartışmalı; kazıdan çıkan şey figürlerin kendisi, anlamı yorum.',
      kaynak: DAI_18,
      kaynakUrl: 'https://dainst.blog/the-tepe-telegrams/?p=562',
    },
  ],
};

// ---------------------------------------------------------------------------------------------
// Öteki bilgi kutuları
// ---------------------------------------------------------------------------------------------

export const catiBilgisi: Record<'catisiz' | 'catili', Bilgi> = {
  catisiz: {
    ad: 'Çatısız hal',
    etiket: 'bulgu',
    metin: 'Kazıda bulunan, duvarlar, dikilitaşlar ve zemin. Yapıların üstünün nasıl kapandığı kazıdan okunmuyor; bu hal yalnız bulunanı gösteriyor.',
  },
  catili: {
    ad: 'Çatılı hal',
    etiket: 'yorum',
    metin: 'Kazı yayınları yapıları "muhtemelen kısmen yer altında ve çatılı" diye tarif ediyor (Haklay ve Gopher 2020, Dietrich ve ark.\'na dayanarak). Çatının biçimi bu modelde benim çizdiğim tek bir olasılık: ortası yüksek konik bir örtü ve güney tarafında bir aralık (giriş). Kazı verisi değil. İçerisi loş: güneş yalnız aralıktan giriyor; gök ışığının çatıdan süzülmesini modellemedim.',
    kaynak: HK,
    kaynakUrl: HK_URL,
  },
};

export const ucgenBilgisi: Bilgi = {
  ad: 'B, C ve D merkezlerinin üçgeni',
  etiket: 'yorum',
  metin: 'Haklay ve Gopher, üç yapının "merkez noktalarının" kenarı yaklaşık 19,25 m olan ideal bir eşkenar üçgenin köşelerine 25–28 cm uzaklıkta durduğunu, bozulmanın %1,5\'ten az olduğunu buldu ve B, C, D\'nin tek bir plandan çıktığını öne sürdü. Tartışmalı: bir yapı önce kurulup ötekiler ona göre sonradan yerleştirilmiş de olabilir (Tristan Carter, Live Science\'ta). Merkez noktası da bir tanım: çevre dikilitaşlarına uzaklıkların standart sapmasının en küçük olduğu nokta.',
  kaynak: HK,
  kaynakUrl: HK_URL,
};

export interface KatmanDurumu {
  /** Kaydırıcı aralığının başlangıcı (dahil). */
  bas: number;
  ad: string;
  metin: string;
  etiket: Etiket;
}

/** Katman kaydırıcısı 0–3: değerin düştüğü ilk aralık seçilir (sondan başa bakılır). */
export const katmanlar: KatmanDurumu[] = [
  {
    bas: 0,
    ad: 'Katman III: halkalı büyük yapılar',
    etiket: 'bulgu',
    metin: 'En eski katmanda büyük, eğri planlı yapılar var (Öncül Çanak Çömleksiz Neolitik A, yaklaşık MÖ 9600–8800).',
  },
  {
    bas: 0.5,
    ad: 'Yapılar dolduruluyor',
    etiket: 'bulgu',
    metin: 'Yapıların içi kireçtaşı moloz, çakmaktaşı ve hayvan kemiğiyle doldurulmuş. Ne zaman ve neden doldurulduğu konusunda görüş birliği yok (D dolgusundaki kömür MÖ 9127–8763).',
  },
  {
    bas: 1.6,
    ad: 'Katman II: küçük dikdörtgen yapılar',
    etiket: 'bulgu',
    metin: 'Daha genç katmanda daha küçük, dikdörtgen yapılar (erken ve orta Öncül Çanak Çömleksiz Neolitik B, yaklaşık MÖ 8800–8000). Bu modelde yerleri şematik.',
  },
  {
    bas: 2.6,
    ad: 'Üstte dolgu ve höyük',
    etiket: 'bulgu',
    metin: 'Yerleşim yaklaşık MÖ 8000\'de bırakıldı; alanı zamanla toprak ve dolgu örttü, bugünkü höyük (en çok yaklaşık 15 m katman kalınlığı) oluştu.',
  },
];

export const katmanBul = (t: number) => [...katmanlar].reverse().find((k) => t >= k.bas) ?? katmanlar[0];

/** Katman II dikdörtgenleri (şematik): merkez, boyut (m), açı (derece). */
export const katmanIIYapilari: { merkez: Nokta; boyut: [number, number]; aci: number }[] = [
  { merkez: { x: -2, y: 8 }, boyut: [4.2, 3], aci: 12 },
  { merkez: { x: 9, y: 11 }, boyut: [3.6, 2.8], aci: -20 },
  { merkez: { x: -12, y: 9 }, boyut: [3.4, 2.6], aci: 35 },
  { merkez: { x: 1, y: 25 }, boyut: [3.8, 2.8], aci: -8 },
];

/** Ana kazı alanının merkezi (üçgenin ağırlık merkezi) ve kamera hedefi. */
export const alanMerkezi: Nokta = { x: 0, y: (MAKALE_KENAR * Math.sqrt(3)) / 6 };
