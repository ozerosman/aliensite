// ============================================================================
//  SİTENİN TEK YAPILANDIRMA DOSYASI
//  Bölüm, ders, seviye eklemek / silmek / sırasını ya da adını değiştirmek için
//  SADECE bu dosyayı düzenlemen yeter. Menü, ana sayfa ve liste sayfaları
//  buradan ve MDX dosyalarının başındaki bilgilerden kendiliğinden oluşur.
// ============================================================================

export interface DersAyar {
  /** Klasör adı ve adres parçası. Küçük harf, Türkçe karakter yok, boşluk yerine tire. */
  id: string;
  /** Sitede görünen ad. İstediğin zaman değiştirebilirsin. */
  baslik: string;
  aciklama?: string;
}

export interface DunyaAyar {
  /** data-dunya değeri ve adres dışı kimlik. Küçük harf, Türkçe karakter yok. */
  id: string;
  ad: string;
  /** Arka plan sahnesi: src/sahneler/<sahne>/Sahne.astro. Dosya yoksa ya da null ise düz zemin. Yanında Liste.astro varsa bölüm ve ders sayfaları kart yerine onu kullanır. */
  sahne: string | null;
  /** true ise köşede Sagittarius A* koordinatı durur (uzay dünyaları). */
  koordinat?: boolean;
  /**
   * Konu sayfalarının yüzeyi (v0.63): sayfa aşağı akmaz, parçalar düzlemde gezilir. yol: parçaları bağlayan çizginin ve levhaların dili
   * (styles/yuzey.css). yon 'sol': sağdan sola dizilir. Yazılmazsa 'yorunge'.
   */
  yuzey?: { yol: 'iz' | 'isin' | 'takimyildiz' | 'patika' | 'yol' | 'nakis' | 'yorunge'; yon?: 'sol' };
  /** Renk paleti (varsayılan): src/styles/paletler/<palet>.css */
  palet: string;
  /**
   * Ziyaretçinin Ayar panelinden geçebileceği paletler (v0.11). İlki varsayılan olmalı.
   * Seçim tarayıcıda o dünya için hatırlanır. Boş ya da yoksa anahtar görünmez.
   */
  paletler?: { id: string; ad: string }[];
  /**
   * Sahnenin gerçek bir yeri varsa (v0.18, Kadim Dünya: Göbeklitepe): güneş ve yıldızlar ziyaretçinin saatindeki anda
   * o yerin gökyüzünde nerede ise orada çizilir. Enlem ve boylam derece (kuzey ve doğu +). Yoksa sahne varsayılan yeri kullanır.
   */
  konum?: { ad: string; enlem: number; boylam: number };
  /**
   * Kodla üretilen ambiyans sesi (v0.12, v0.13'te çalma listesi oldu): bu dünyada hangi havaların çalacağı
   * (src/scripts/ses/havalar.ts → HAVALAR'daki kimlikler) ve her birinin ağırlığı. Hava sırası her ziyarette
   * karışıktır, aynı hava arka arkaya gelmez. `havaSn` bir havanın çalma süresi, `gecisSn` iki hava arası
   * yumuşak geçiş süresi (saniye aralığı). Yoksa bu dünyada ses yok ve Ayar panelinde ses anahtarı
   * görünmez. `varsayilan: 'acik'` olan dünyada (Kuran) ziyaretçi
   * hiç seçim yapmadıysa ses ilk dokunuşla başlar; ötekilerde kapalıdır. `vakit` yazılı hava yalnız sahnede o vakitken
   * çalar (sahne <html data-vakit> yazar). Ziyaretçi Ayar panelinden tek bir havayı sabitleyebilir.
   */
  ses?: {
    havalar: { id: string; agirlik?: number; vakit?: 'gunduz' | 'gece' }[];
    varsayilan?: 'acik';
    havaSn?: [number, number];
    gecisSn?: [number, number];
  } | null;
}

export interface BolumAyar {
  id: string;
  baslik: string;
  /** Sitenin kendi dilindeki adı ve neyden türediği (v0.37.1). Bölüm sayfasının başlığında büyük yazılır; menüde bilinen ad kalır. */
  ozAd?: { ad: string; kok: string };
  aciklama?: string;
  /** Bölümün ait olduğu dünya (dunyalar listesindeki id). Yazmazsan varsayılan dünya. */
  dunya?: string;
  /** false ise bölüm yayında hiç görünmez (menü, ana sayfa, sayfası yok); sadece npm run dev ile görünür. */
  yayinda?: boolean;
  /** true ise ana sayfada kara deliğin yörüngesinde dönen "istasyon" olarak görünür. */
  kapi?: boolean;
  /** Menüde gizlemek istersen false yap. */
  menude?: boolean;
  /** Dersler bu sırayla listelenir. Boş bırakılabilir. */
  dersler?: DersAyar[];
  /**
   * true ise bu bölümün ders sayfalarında sayfadaki ilk araç ya da anlatı metnin önüne alınır
   * (v0.11: "araç ilk ekranda, metin altta"). Bir sayfada istemezsen frontmatter'a aracUstte: false.
   */
  aracUstte?: boolean;
  /** Bölüm sayfasının başında kart olarak görünen, ders olmayan sayfalar (ör. araçlar, kütüphane). */
  ekler?: { baslik: string; yol: string; aciklama?: string }[];
}

export const site = {
  ad: 'Felektron',
  /** Adın eğik serifle yazılan kısmı (başlık yazı tipi: kalın sans + eğik serif). */
  adEgik: 'tron',
  baslik: 'Felektron · Fizik, gökyüzü ve elektronik',
  aciklama: 'Fizik, gökyüzü ve elektronik üzerine notlar, simülasyonlar ve projeler.',
  yazar: 'Osman Özer',
  /** Ana sayfadaki tanıtım yazısı. */
  tanitim:
    'Ben Osman, namıdiğer Uzaylı. ODTÜ Fizik öğrencisiyim; roket takımında aviyonik yapıyorum. Burası fizikle mühendisliği aynı potada erittiğim yer: öğrendiklerimi yazıyorum, simülasyonunu kuruyorum, devresini basıyorum.',
  /** HUD köşesindeki koordinat yazısı (Sagittarius A*'ın gökyüzü koordinatları). */
  koordinat: 'RA 17h45m40s · DEC −29°00′28″',
};

/**
 * Dünyalar. Her dünya = bir grup bölüm + ortak görünüm (sahne, palet, müzik).
 * Yeni dünya: bu listeye bir satır + istersen src/sahneler/<sahne>/Sahne.astro + src/styles/paletler/<palet>.css.
 * Sahnesi henüz yazılmamış dünyalar düz zeminle çalışır.
 */
export const dunyalar: DunyaAyar[] = [
  { id: 'uzay', ad: 'Uzay', sahne: 'kara-delik', palet: 'koyu', koordinat: true,
    ses: { havalar: [{ id: 'uzay', agirlik: 2 }, { id: 'darbe' }, { id: 'zaman' }, { id: 'sarkac' }] } },
  // Üç renk havası arasında Ayar panelinden geçilir; Osman 19 Aralık'ta üçünün de kalmasını istedi.
  // v0.12: varsayılan derin uzay (Osman'ın v0.11 sonrası isteği); ilki varsayılan.
  {
    id: 'tezgah',
    ad: 'Matematik Tezgâhı',
    // v0.51.1: atlas. Bir fonksiyonun yükselti haritası; kaydırınca fonksiyon değişir, fareden en dik çıkış yolu çizilir.
    sahne: 'atlas',
    yuzey: { yol: 'patika' },
    palet: 'derin-uzay',
    ses: { havalar: [{ id: 'zaman', agirlik: 2 }, { id: 'karanlik' }, { id: 'sarkac' }, { id: 'tezgah' }] },
    paletler: [
      { id: 'derin-uzay', ad: 'Derin uzay' },
      { id: 'altin-gece', ad: 'Altın gece' },
      { id: 'bordo-gece', ad: 'Bordo gece' },
    ],
  },
  // Atölye v0.37'de kendi yüzünü aldı: baskı devre (sahne, palet ve src/sahneler/atolye/Liste.astro). Kütüphane'nin sahnesi kendi aşamasında gelecek; o zamana kadar kara delik.
  { id: 'atolye', ad: 'Atölye', sahne: 'atolye', palet: 'devre', yuzey: { yol: 'iz' },
    ses: { havalar: [{ id: 'uzay', agirlik: 2 }, { id: 'darbe' }, { id: 'zaman' }, { id: 'sarkac' }] } },
  // Laboratuvar (v0.42): Fizik'in dünyası. Gece laboratuvarında çalışan bir Michelson girişimölçeri; kaydırınca ayna kayar, halkalar doğar.
  { id: 'laboratuvar', ad: 'Fizik', sahne: 'girisim', palet: 'laboratuvar', yuzey: { yol: 'isin' },
    ses: { havalar: [{ id: 'uzay', agirlik: 2 }, { id: 'darbe' }, { id: 'zaman' }, { id: 'sarkac' }] } },
  // Rasat (v0.41): Astronomi'nin dünyası. Sahne, konumdaki gerçek gece göğü; gündüz girilirse o akşamın göğü.
  { id: 'rasat', ad: 'Rasatölye', sahne: 'rasat', palet: 'rasat', yuzey: { yol: 'takimyildiz' },
    konum: { ad: 'Ankara', enlem: 39.93, boylam: 32.86 },
    ses: { havalar: [{ id: 'uzay', agirlik: 2 }, { id: 'darbe' }, { id: 'zaman' }, { id: 'sarkac' }] } },
  // Jüpiter (v0.68): Astrobiyoloji'nin dünyası. Bulutların içi; canlılar Sagan ve Salpeter'in 1976'daki hayali.
  { id: 'astrobiyoloji', ad: 'Astrobiyoloji', sahne: 'jupiter', palet: 'jupiter', yuzey: { yol: 'yorunge' },
    ses: { havalar: [{ id: 'uzay', agirlik: 2 }, { id: 'karanlik' }] } },
  // Atom (v0.69): Kimya'nın dünyası. Bir orbitalden periyodik tabloya uzaklaşma.
  { id: 'kimya', ad: 'Kimya', sahne: 'atom', palet: 'atom', yuzey: { yol: 'yorunge' },
    ses: { havalar: [{ id: 'sarkac', agirlik: 2 }, { id: 'uzay' }] } },
  // Kadim Dünya (v0.18): aydınlık dünya. Sahne Göbeklitepe'nin gökyüzü: güneş ve yıldızlar o anın gerçek konumunda.
  { id: 'kadim', ad: 'Kadim Dünya', sahne: 'tapinak', palet: 'aydinlik-yesil', yuzey: { yol: 'yol' },
    konum: { ad: 'Göbeklitepe', enlem: 37.2236, boylam: 38.9217 },
    // Sahnedeki güneş ufkun üstündeyse rüzgâr, altındaysa ateş; taş yapı her vakit
    ses: { havalar: [{ id: 'col', agirlik: 2, vakit: 'gunduz' }, { id: 'ates', agirlik: 2, vakit: 'gece' }, { id: 'tas' }] } },
  { id: 'kuran', ad: 'Kuran', sahne: 'kuran', palet: 'kum-gece', yuzey: { yol: 'nakis', yon: 'sol' },
    ses: { havalar: [{ id: 'ney', agirlik: 2 }, { id: 'seher' }], varsayilan: 'acik' } },
  { id: 'kutuphane', ad: 'Kütüphane', sahne: 'kara-delik', palet: 'koyu',
    ses: { havalar: [{ id: 'uzay', agirlik: 2 }, { id: 'darbe' }, { id: 'zaman' }, { id: 'sarkac' }] } },
  // Gözlem (v0.15): Günlük Düşünce'nin dünyası. Koyu gece göğü üstünde yavaş kıpırdayan kuzey ışıkları (aurora).
  // Ses listesi: Sarkaç ve Zaman organı (yeni hava yok).
  { id: 'gozlem', ad: 'Gözlem', sahne: 'aurora', palet: 'gozlem',
    ses: { havalar: [{ id: 'sarkac' }, { id: 'zaman' }] } },
];

/** Bölüme bağlı olmayan sayfaların (ana sayfa, Hakkımda, Güncellemeler) ve dünyası yazılmamış bölümlerin dünyası. */
export const varsayilanDunya = 'uzay';

/**
 * Seviyeler. Tamamen isteğe bağlı: bir sayfanın başına `seviye: giris` yazarsan rozet ve filtre çıkar,
 * yazmazsan hiçbir şey çıkmaz. Yeni seviye eklemek için bu listeye bir satır eklemen yeterli.
 */
export const seviyeler = [
  { id: 'giris', baslik: 'Giriş' },
  { id: 'ileri', baslik: 'İleri' },
];

/**
 * Bölümler ve dersler. Sıra = sitedeki sıra.
 * Burada tanımlı olmayan bir bölüm ya da ders klasörü açarsan o da otomatik görünür
 * (adı klasör adından üretilir); düzgün bir ad vermek için buraya eklersin.
 */
export const bolumler: BolumAyar[] = [
  {
    id: 'fizik',
    baslik: 'Fizik',
    aciklama: 'Ders notları, sezgi, matematik ve simülasyonlar.',
    dunya: 'laboratuvar',
    kapi: true,
    dersler: [
      { id: 'klasik-mekanik', baslik: 'Klasik Mekanik' },
      { id: 'elektromanyetik-teori', baslik: 'Elektromanyetik Teori' },
      { id: 'ozel-gorelilik', baslik: 'Özel Görelilik', aciklama: 'Işık hızına yaklaşan bir trende ölçülenle görüneni ayırıyorum; ışık saatinden uzay-zaman çizimine ve ikizlere gidiyorum.' },
      { id: 'genel-gorelilik', baslik: 'Genel Görelilik', aciklama: 'Kütle uzay-zamanı büküyor, ışık da o bükülmüş yoldan geliyor. Kütleyi elimle gezdirip kara deliğe kadar büyütüyorum.' },
      { id: 'lazer-ve-optik', baslik: 'Lazer ve Optik', aciklama: 'Lazerin koşullarını, kazancı ve kovuğu yavaş çekimde izlediğim sahneler ve uygulamalar.' },
      { id: 'isin-optigi', baslik: 'Işın optiği', aciklama: 'Kırılma, mercek, görüntü ve teleskop; hepsi üç boyutlu bir optik masada.' },
      { id: 'dalga-optigi', baslik: 'Dalga optiği', aciklama: 'Yarıklar, kırınım ağı ve girişimölçer; ışığın dalga olduğunu gösteren sahneler.' },
      { id: 'analog-kutlecekim', baslik: 'Analog kütleçekim', aciklama: 'Suda ve başka akışkanlarda kara deliğin dalga denklemini kuran düzenekler; kütleçekim yok, yalnız aynı matematik.' },
      // İleride açılacaklar. Açmak için baştaki // işaretlerini silmen yeterli:
      { id: 'kuantum-mekanigi', baslik: 'Kuantum Mekaniği' },
      { id: 'istatistik-fizik', baslik: 'İstatistik Fizik', aciklama: 'Çok sayıda parçacığın birlikte verdiği karar' },
      { id: 'akiskanlar', baslik: 'Akışkanlar', aciklama: 'Girdap, sürükleme ve kaldırma; akışın içine kendi şeklimi koyuyorum' },
      // { id: 'genel-fizik', baslik: 'Genel Fizik (PHYS101–102)' },
    ],
  },
  {
    id: 'astronomi',
    baslik: 'Astronomi',
    ozAd: { ad: 'Rasatölye', kok: 'rasat + atölye' },
    aciklama: 'Güneş Sistemi’nden galaksilere tek bir gezgin.',
    dunya: 'rasat',
    kapi: true,
    dersler: [
      { id: 'gunes-sistemi', baslik: 'Güneş Sistemi', aciklama: 'Gezegenlerin gerçek yeri, gerçek ölçek ve ışığın yolculuğu.' },
      { id: 'gokyuzu', baslik: 'Gökyüzü ve Takımyıldızları' },
      { id: 'teleskop', baslik: 'Teleskop' },
      { id: 'samanyolu', baslik: 'Yıldızlar ve Samanyolu' },
      { id: 'galaksiler', baslik: 'Galaksiler' },
    ],
  },
  {
    id: 'kimya',
    baslik: 'Kimya',
    aciklama: 'Tek bir atomdan başlıyorum. Uzaklaştıkça periyodik tablo çıkıyor.',
    dunya: 'kimya',
  },
  {
    id: 'astrobiyoloji',
    baslik: 'Astrobiyoloji',
    aciklama: 'Dünya’nın dışında yaşam nasıl olurdu? Jüpiter’in bulutlarından başlıyorum.',
    dunya: 'astrobiyoloji',
  },
  {
    id: 'elektronik',
    baslik: 'Elektronik',
    ozAd: { ad: 'Devregâh', kok: 'devre + gâh (yer)' },
    aciklama: 'Komponentlerden PCB’ye: ne işe yarar, nasıl bağlanır.',
    dunya: 'atolye',
    kapi: true,
    dersler: [
      { id: 'temel-komponentler', baslik: 'Temel Komponentler', aciklama: 'Direnç, kondansatör, bobin, diyot, LED, buzzer' },
      { id: 'aktif-komponentler', baslik: 'Aktif Komponentler', aciklama: 'Transistör, op-amp, regülatör' },
      { id: 'entegreler', baslik: 'Entegreler' },
      { id: 'sensorler', baslik: 'Sensörler' },
      { id: 'datasheet-okuma', baslik: 'Datasheet Okuma' },
      { id: 'pinler-ve-paketler', baslik: 'Pinler ve Paketler' },
      { id: 'pcb', baslik: 'PCB' },
      { id: 'laboratuvar', baslik: 'Laboratuvar', aciklama: 'Breadboard, sinyal üreteci, osiloskop' },
    ],
  },
  {
    id: 'sorular',
    baslik: 'Sorular ve Paradokslar',
    ozAd: { ad: 'Sorudoks', kok: 'soru + paradoks' },
    aciklama: 'Soru, ipucu, çözüm ve varsa simülasyon.',
    dunya: 'uzay',
  },
  {
    id: 'okumalar',
    baslik: 'Okumalar',
    ozAd: { ad: 'Kitapsar', kok: 'kitap + pulsar' },
    aciklama: 'Kitap özetleri ve okuma notları.',
    dunya: 'kutuphane',
    dersler: [{ id: 'schutz', baslik: 'Schutz · A First Course in General Relativity' }],
  },
  {
    id: 'projeler',
    baslik: 'Projeler',
    aciklama: 'Yaptıklarım: amaç, malzeme, adımlar, sonuç.',
    dunya: 'atolye',
  },
  {
    id: 'matematik-tezgahi',
    baslik: 'Matematik Tezgâhı',
    ozAd: { ad: 'Matematlas', kok: 'matematik + atlas' },
    aciklama: 'Fizik için gereken matematik, görerek ve temelden.',
    dunya: 'tezgah',
    kapi: true,
    aracUstte: true,
    dersler: [
      { id: 'fonksiyonlar', baslik: 'Fonksiyonlar, limit ve türev', aciklama: 'Limit ve süreklilik, ε–δ; türev, kesenden teğete; Taylor serisi' },
      { id: 'karmasik-seriler', baslik: 'Karmaşık sayılar ve seriler', aciklama: 'Karmaşık sayılar ve Euler formülü; karmaşık fonksiyonlar düzlemi nasıl büker; seriler ve yakınsama yarıçapı' },
      { id: 'koordinat-sistemleri', baslik: 'Koordinat Sistemleri', aciklama: 'Kartezyen, silindirik, küresel; birim vektörler, hacim elemanları, grad-div-curl' },
      { id: 'integraller', baslik: 'İntegraller', aciklama: 'Çok katlı integral, Jakobiyen, çizgi ve yüzey integralleri, Stokes ve diverjans teoremleri' },
      { id: 'lineer-cebir', baslik: 'Lineer cebir', aciklama: 'Matris bir dönüşümdür: determinant, bileşke, ters, Ax = b; özdeğer ve özvektör' },
      { id: 'diferansiyel-denklemler', baslik: 'Diferansiyel denklemler', aciklama: 'Eğim alanı: denklemi yaz, noktayı bırak, eğri kendi yolunu bulsun' },
      { id: 'olasilik', baslik: 'Olasılık', aciklama: 'Zarları topla, çan eğrisi kendiliğinden çıksın' },
    ],
    ekler: [
      { baslik: 'Araçlar', yol: 'tezgah', aciklama: 'Fonksiyon çizici, karmaşık düzlem, seriler, matris, Fourier, Lagrange çarpanları, alan tezgâhı, koordinat aracı, integral ve alan integrali tezgâhı: tek başına ve tam ekran.' },
      { baslik: 'İntegraller kütüphanesi', yol: 'integraller', aciklama: 'Fizikte sık çıkan integraller: formül, kontrol aracı, türetme.' },
    ],
  },
  {
    id: 'kuran',
    baslik: 'Kuran',
    aciklama: 'Kuran, indiği yer ve dönemle birlikte: harita, siyer ve sureler; sonra ayet ayet kelime katmanı ve tefsirler.',
    dunya: 'kuran',
    kapi: true,
    dersler: [{ id: 'vahiy', baslik: 'Vahyin 23 yılı', aciklama: 'Dönemin haritası, siyer zaman çizgisi ve surelerin dönemlere yerleşmesi' },
      { id: 'konular', baslik: 'Konular', aciklama: 'Bir konu, birkaç ayet ve kendi sahnesi. Perdeyi arala, kelimeye dokun, içinde gez' },
      { id: 'sureler', baslik: 'Sureler', aciklama: 'Ayet ayet: kelimeler, kökler ve müfessirlerin cevapları' },
      { id: 'kokler', baslik: 'Kökler', aciklama: 'Bir kökün bütün Kuran’daki yolculuğu: hangi kelimelerde, hangi surelerde, hangi dönemde' }],
  },
  {
    id: 'kadim',
    baslik: 'Kadim Dünya',
    ozAd: { ad: 'Kadimyum', kok: 'kadim + kadmiyum' },
    aciklama: 'Medeniyetler, metinler ve inançlar, gizemler.',
    dunya: 'kadim',
    // v0.18'de yayına açıldı. Metinler ve inançlar, Gizemler sonraki aşamalarda ders olarak eklenecek.
    dersler: [
      { id: 'medeniyetler', baslik: 'Medeniyetler', aciklama: 'Göbeklitepe ile başlıyorum; Sümer, Mısır, Antik Hint ve Yunan sırada.' },
    ],
  },
];

/**
 * Bilgi etiketleri (v0.18, Kadim Dünya ilkesi): her bilgi üç etiketten biriyle durur, okuyan neye baktığını bilir.
 * <Etiketli tur="bulgu"> kutusu ve zaman çizgisindeki noktalar bu listeden okur. Yeni etiket = bir satır.
 * renk: paletin CSS değişkeni (var(--vurgu) gibi); adres: kutu kenarı ve rozet o renkte çizilir.
 */
export const bilgiEtiketleri: { id: string; ad: string; kisa: string; renk: string; aciklama: string }[] = [
  { id: 'bulgu', ad: 'Kazı ne buldu', kisa: 'Bulgu', renk: 'var(--vurgu)', aciklama: 'Kazıda ya da ölçümde elde edilen şey: yapı, buluntu, tarih.' },
  { id: 'yorum', ad: 'Araştırmacılar ne diyor', kisa: 'Yorum', renk: 'var(--vurgu-2)', aciklama: 'Bulguları açıklayan akademik okumalar; araştırmacılar arasında değişebilir.' },
  { id: 'spekulasyon', ad: 'Spekülasyon', kisa: 'Spekülasyon', renk: '#a23b4a', aciklama: 'Akademik olarak kabul görmeyen ya da tartışmalı okumalar.' },
  { id: 'kaynak', ad: 'Kaynak ne diyor', kisa: 'Kaynak', renk: 'var(--vurgu)', aciklama: 'Antik bir yazarın ya da bir tarihçinin yazdığı şey; kazı ya da ölçüm değil, metin.' },
  { id: 'tamamlama', ad: 'Eksiği ben tamamladım', kisa: 'Tamamlama', renk: '#8a6a2a', aciklama: 'Kazının ya da kaynağın vermediği yeri, bilinenlerden yola çıkarak şematik doldurdum; gerçekte böyle olduğunu iddia etmiyorum.' },
];

/**
 * Bölüm olmayan tekil sayfalar (src/pages altındaki dosyalar). Menünün sonuna eklenir.
 * menude: false olanlar menüde görünmez; bir bölümün eki ise (ör. Araçlar → Matematik Tezgâhı)
 * o bölümün başlığı altında sekme olarak çıkar ve o bölümün dünyasını alır.
 */
export const ekSayfalar: { baslik: string; yol: string; aciklama?: string; menude?: boolean }[] = [
  { baslik: 'Fikir göğü', yol: 'yollar', aciklama: 'Aynı fikrin geçtiği sayfalar: sarkaçtan LC devresine, Şems’ten bu gecenin göğüne.' },
  { baslik: 'Günlük Düşünce', yol: 'dusunce', aciklama: 'Her gün bir düşünme sorusu: ipucunu aç, cevabını yaz, Claude ile tartış.' },
  { baslik: 'Araçlar', yol: 'tezgah', aciklama: 'Matematik Tezgâhı araçları, tek başına ve tam ekran.', menude: false },
  { baslik: 'İntegraller', yol: 'integraller', aciklama: 'Sık kullanılan integraller: parametreni değiştir, formülü sayısal integralle karşılaştır.', menude: false },
  { baslik: 'Hakkımda', yol: 'hakkimda', aciklama: 'Ben kimim, bu site ne.' },
];

/**
 * Üst menüde her zaman görünen bölümler, bu sırayla. Listede olmayan bölümler ve ekSayfalar "Diğer" altında açılır.
 * Henüz olmayan bir bölüm (ör. astronomi) burada durabilir; açılınca kendiliğinden yerine gelir.
 */
export const menuUst: string[] = ['fizik', 'elektronik', 'astronomi', 'matematik-tezgahi', 'kadim', 'kuran'];

/**
 * Günlük Düşünce (v0.15). Soru havuzu src/content/dusunce/ altındaki MDX dosyalarıdır.
 * Sıra sabit ve tarihe bağlıdır: aynı gün herkes için aynı soru. Gün İstanbul saatine göre gece yarısı değişir.
 * Hafta içi normal havuzdan, cumartesi ve pazar "Haftanın sorusu" havuzundan (ikisinde de aynı soru) çıkar.
 */
export const dusunce = {
  /** İlk sorunun çıktığı gün (YYYY-AA-GG). Yayına çıkış gününe ayarla; öncesindeki günler ilk soruyu gösterir. */
  baslangic: '2026-12-22',
};

/**
 * Kuran bölümü (v0.19). Metin, tarih, yer ve dönem verisi koda gömülü değildir:
 *   olaylar : src/content/siyer/*.mdx (her olay bir dosya)       yerler, yollar : src/data/kuran/*.json
 *   sureler : src/data/kuran/sureler.json (114 sure, 1924 Kahire nüzul sırası)
 * Burada yalnız görünümü ve yorum ayarlarını belirleyen değerler durur.
 */
export const kuran = {
  /** Haritanın ve zaman çizgisinin kapsadığı yıllar (milâdî, Jülyen). */
  yillar: [610, 632] as [number, number],
  /**
   * Hz. Peygamber ve sahabe adlarından sonra saygı ifadesi (s.a.v., r.a.) yazılsın mı?
   * false yaparsan bütün sitede ifadeler kalkar, olay metinlerine dokunman gerekmez.
   */
  sayginIfade: true,
  saygi: { peygamber: 's.a.v.', sahabe: 'r.a.', sahabiye: 'r.anhâ' },
  /** Olay cümlelerindeki {anahtar} yer tutucuları. tur: peygamber | sahabe | sahabiye | yok (ifade eklenmez). */
  kisiler: {
    muhammed: { ad: 'Hz. Muhammed', tur: 'peygamber' },
    hatice: { ad: 'Hz. Hatice', tur: 'sahabiye' },
    'ebu-bekir': { ad: 'Hz. Ebû Bekir', tur: 'sahabe' },
    'ebu-talib': { ad: 'Ebû Tâlib', tur: 'yok' },
  } as Record<string, { ad: string; tur: 'peygamber' | 'sahabe' | 'sahabiye' | 'yok' }>,
  /**
   * Dönemler: sureler 1924 Kahire nüzul sırasındaki konumlarına göre dönemlere yerleşir; her dönemin içinde
   * sureler döneme eşit aralıkla dağıtılır. Bu bir YORUMDUR: konum aralıkları bu sitenin ayarıdır, Nöldeke ve
   * başka akademik dönemlendirmeler farklı sınırlar çizer. Sınırları değiştirmek için yalnız bu liste yeter.
   */
  donemler: [
    { id: 'erken-mekke', ad: 'Erken Mekke', yil: [610, 615], konum: [1, 48], renk: 'mekki' },
    { id: 'orta-mekke', ad: 'Orta Mekke', yil: [615, 619], konum: [49, 68], renk: 'mekki' },
    { id: 'gec-mekke', ad: 'Geç Mekke', yil: [619, 622], konum: [69, 86], renk: 'mekki' },
    { id: 'medine', ad: 'Medine', yil: [622, 632], konum: [87, 114], renk: 'medeni' },
  ] as { id: string; ad: string; yil: [number, number]; konum: [number, number]; renk: 'mekki' | 'medeni' }[],
  /** Gökyüzünün hesaplandığı yer: Mekke (Kâbe çevresi). */
  gokyuzu: { enlem: 21.4225, boylam: 39.8262, /** Ziyaretçiye gösterilen "Mekke saati" (bugünün saat dilimi, UTC+3). Olay saatleri ise yerel güneş saatidir (UT + boylam/15). */ saatFarki: 3, /** "O gün" gökyüzünde saati belirtilmemiş olaylar için yerel saat. */ varsayilanSaat: 21 },
  /**
   * Harita. Arazi yüksekliği public/kuran/arazi/meta.json'dan okunur (araclar/kuran/yukseklik-isle.py üretir).
   * Dosya yoksa arazi düz çizilir ve haritada "yükseklik verisi yok" yazar; kıyı çizgisi her durumda gerçektir.
   */
  harita: {
    araziMeta: '/kuran/arazi/meta.json',
    /** Düzlemleştirme için standart paralel (derece). */
    enlem0: 24,
    /** Kıyı ve arazi penceresi: [boylam0, enlem0, boylam1, enlem1] (kiyi.json ile aynı). */
    sinir: [28, 6, 64, 42] as [number, number, number, number],
    /** Dikey abartı varsayılanı (arazi 3000 km'de sığ görünmesin diye); kaydırıcıda 1–12. */
    dikeyAbarti: 6,
  },
  /**
   * Şehir yürüyüşleri (v0.31 Mekke, v0.31.1 Medine). Her şehrin yükseklik penceresi public/kuran/arazi/meta.json içindeki
   * aynı adlı "detay"dır; yapı verisi src/data/kuran/<veri>/ altındadır. Yıl durakları ve her yılın varsayılan günü siyer
   * olaylarından gelir; saat, yerel güneş saatidir.
   */
  sehir: {
    mekke: {
      ad: 'Mekke',
      veri: 'mekke',
      sayfa: '/kuran/vahiy/mekke-sokaklari/',
      pencere: 'mekke',
      merkez: { enlem: 21.4225, boylam: 39.8262 },
      yillar: [
        { yil: 610, olay: 'ilk-vahiy' },
        { yil: 622, olay: 'hicret' },
        { yil: 632, olay: 'veda-haci' },
      ] as { yil: number; olay: string }[],
      /** Sabah ışığı: yerel güneş saati. */
      varsayilanSaat: 8,
      /** Kamera şehre bu uzaklıktan (km) yakınsa haritada "Şehre in" düğmesi görünür: Hicaz ölçeği (≈950 km) ve yakınlaşma; Bölge ölçeğinde (≈4300 km) görünmez. */
      yaklasmaKm: 2200,
    },
    medine: {
      ad: 'Medine',
      veri: 'medine',
      sayfa: '/kuran/vahiy/medine-sokaklari/',
      pencere: 'medine',
      /** Mescid-i Nebevî'nin bugünkü yeri; yürüyüşün yerel koordinat başlangıcı. Mescidin ilk biçiminin tam yeri yorumdur. */
      merkez: { enlem: 24.4672, boylam: 39.6111 },
      yillar: [
        { yil: 622, olay: 'hicret' },
        { yil: 625, olay: 'uhud' },
        { yil: 627, olay: 'hendek' },
      ] as { yil: number; olay: string }[],
      varsayilanSaat: 8,
      yaklasmaKm: 2200,
    },
    zulmecaz: {
      ad: 'Zülmecâz',
      veri: 'zulmecaz',
      sayfa: '/kuran/vahiy/zulmecaz-panayiri/',
      pencere: 'mekke',
      /** Panayır alanının merkezi: Arafat yakını (bir fersah) ya da Mina yöresi diye iki görüş var; ikisinin ortası seçildi, yeri yorumdur. */
      merkez: { enlem: 21.3834, boylam: 39.9398 },
      /** Zilhicce'nin 1'i: Veda haccının 9 Zilhicce'si 632-03-06 ise 1 Zilhicce 632-02-27. 610 ve 622 için aynı gün alındı (câhiliye takviminde nesî' var; yorumdur). */
      yillar: [
        { yil: 610, olay: 'ilk-vahiy', tarih: '0610-02-27' },
        { yil: 622, olay: 'hicret', tarih: '0622-02-27' },
        { yil: 632, olay: 'veda-haci', tarih: '0632-02-27' },
      ] as { yil: number; olay: string; tarih?: string }[],
      varsayilanSaat: 16,
      /** Mekke'den yalnız ~12 km uzakta: düğme ancak bölgeye yakından bakılınca açılır (Hicaz ölçeğinde Mekke'nin düğmesi kalır). */
      yaklasmaKm: 80,
      /** Haritadaki düğmenin yazısı: "Şehre in" yerine */
      dugme: 'Panayıra in',
    },
  },
};
