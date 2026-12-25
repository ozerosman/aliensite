// BİLEŞEN TANIMI (v0.17). Görüntüleyicinin bir bileşen hakkında bildiği her şey burada, modelden AYRI tutulur:
// parçanın adı, malzemesi, açılma yönü, etiketi ve "ne işe yarar" cümlesi veridir; geometri ise `<bilesen>.model.ts`'te.
// Bu ayrım sayesinde ileride Blender'da yapılmış bir .glb dosyası aynı tanımla yüklenebilir (parça kimliği = düğüm adı).
// Burası saf veridir: Three.js ve DOM içermez, sunucu tarafında (Astro) da okunur.
import type { SozlukAdi } from '../gorsel/renkler.ts';

export type V3 = [number, number, number];

export interface MalzemeTanimi {
  renk: string;
  /** 0..1 (varsayılan 0) */
  metalik?: number;
  /** 0..1 pürüz (varsayılan 0,5) */
  puruz?: number;
  /** Kapalı durumdaki opaklık (kabuk parçaları için; varsayılan 1) */
  opaklik?: number;
}

export interface ParcaTanimi {
  /** Modeldeki nesnenin adı ile aynı. */
  id: string;
  /** Etikette ve parça listesinde görünen ad; İngilizce terim ilk geçtiği yerde parantez içinde. */
  ad: string;
  /** Tek cümle: ne işe yarar. */
  cumle: string;
  /** Etiket ve vurgu rengi: renk sözlüğünden (src/scripts/gorsel/renkler.ts). */
  renk: SozlukAdi;
  malzeme: MalzemeTanimi;
  /** Açılma: parça `yon` doğrultusunda `mesafe` (mm) kayar; `opaklikAcik` verilirse açıkken bu opaklığa iner. */
  acilma?: { yon: V3; mesafe: number; opaklikAcik?: number };
  /** Etiket: bağlantı noktası ve etiketin o noktadan uzaklığı (model koordinatı, mm). Yoksa listede görünür, sahnede etiketsiz kalır. */
  etiket?: { nokta: V3; ofset: V3 };
  /** Parça seçilince kamera ona bu uzaklığa (mm) yaklaşır; küçük parçalar için (çip, tel). Yoksa kamera oynamaz. */
  /** yukselti (derece): doluysa kamera bu yükseklik açısından bakar (çanağın içindeki çip için yukarıdan). */
  bakis?: { hedef: V3; uzaklik: number; yukselti?: number };
}

export interface SecenekTanimi {
  id: string;
  ad: string;
  secenekler: { id: string; ad: string }[];
  varsayilan: string;
  /** Doluysa seçim sayfadaki başka bir araçla paylaşılır (paylasim.ts). */
  paylasim?: string;
}

/** Sürekli ayar (sıcaklık, ışık, mil…). Değer modele secenek(id, metin) ile gider. */
export interface KaydiriciTanimi {
  id: string;
  ad: string;
  min: number;
  max: number;
  adim: number;
  varsayilan: number;
  yaz: (v: number) => string;
  /** Kadraj bu kaydırıcının aralığının bu oranında (0–1) da parçayı sığdırsın (örn. açılan folyo şeridi); daha ötesi yakınlaştırma sınırı içinde uzaklaşarak görülür. */
  kadrajaKat?: number;
}

/** Yan paneldeki küçük grafik: eğri ve o anki nokta. */
export interface Egri {
  xAd: string;
  yAd: string;
  noktalar: [number, number][];
  simdi: [number, number];
  logY?: boolean;
  /** Eksen aralığı; yoksa noktalardan. */
  x?: [number, number];
  y?: [number, number];
  xYaz?: (v: number) => string;
  yYaz?: (v: number) => string;
  /** Çizgi rengi (renk sözlüğünden); yoksa 'sonuc'. */
  renk?: SozlukAdi;
  /** İkinci çizgi, aynı x ve aynı y aralığında (örn. B/Bs ile L/L₀ birlikte); kendi noktası ve rengiyle (v0.34.1). */
  ek?: { yAd: string; noktalar: [number, number][]; simdi: [number, number]; renk: SozlukAdi };
}

export interface BilesenTanimi {
  id: string;
  ad: string;
  /** Gerçek ölçü çubuğu: köşede "5 mm" uzunluğunda çizgi. */
  olcek: { mm: number; yazi: string };
  kamera: { konum: V3; hedef: V3; yakinlik: [number, number] };
  parcalar: ParcaTanimi[];
  secenekler?: SecenekTanimi[];
  kaydiricilar?: KaydiriciTanimi[];
  /** Sayı kutusu Çalıştır'a basılmadan da görünsün. */
  hudHep?: boolean;
  /** Çalışırken sayı kutusu ve eğri her birkaç karede yenilensin (dolup boşalan değerler için). */
  canliHud?: boolean;
  /** Anahtar ışığın çarpanı (açık renkli gövdeler yanmasın diye); varsayılan 1. */
  isik?: number;
  calistir: {
    /** Düğme yazıları */
    ac: string;
    kapat: string;
    /** Çalışırken sahne altında görünen cümle */
    cumle: string;
    /** Seçenek `yon` = 'ters' iken gösterilecek cümle (yoksa `cumle`). */
    cumleTers?: string;
    /** HUD kutusu: başlık ve satırlar (id → model.hud() değeri) */
    hud: { baslik: string; satirlar: { ad: string; id: string; sonuc?: boolean }[] };
  };
  /** Sayı kaynağı satırı: hangi tip parça, hangi değerler. */
  kaynak: string;
  /** "Neden bu biçimde?" (v0.34): parçanın şeklini belirleyen fizik, birkaç cümle. Yoksa kutu çıkmaz. */
  neden?: string;
  /** 'tezgah': optik tezgâhının dili (koyu eloksal tabla, pirinç kenar, oda ışığı). Yoksa eski düz zemin. */
  gorunum?: 'tezgah';
  /** Tezgâh tablasının boyutu (mm) ve yüzeyinin z'si. */
  tabla?: { z: number; en: number; boy: number };
}

/** Model fabrikasına verilen başlangıç ayarı. */
export interface ModelAyar {
  /** Başlangıç seçenekleri (seçenek kimliği → değer). */
  secenekler: Record<string, string>;
  /** Sözlükten 'aki' rengi (akım noktaları için). */
  aki: string;
  /** Bütün sözlük renkleri (v0.34): alan çizgisi, artı ve eksi yük renkleri için. */
  renkler: Record<SozlukAdi, string>;
}

/** Bir modelin görüntüleyiciye verdiği arayüz. Gelecekteki .glb yükleyici de bunu üretir. */
export interface BilesenModeli {
  /** Sahneye eklenecek kök nesne. */
  kok: import('three').Object3D;
  /** Parça kimliğine göre nesne; açılma ve vurgu bunların üstünde yapılır. */
  parcalar: Map<string, import('three').Object3D>;
  /** Seçenek değişti (örn. uç biçimi, renk). Model kendi geometrisini ve malzemesini günceller. */
  secenek(id: string, deger: string): void;
  /** Çalıştır açık mı kapalı mı. */
  calistir(acik: boolean): void;
  /** Her karede (çalışırken). dt saniye. */
  adim(dt: number): void;
  /** HUD için canlı değerler (data-hud adı → metin). */
  hud(): Record<string, string>;
  egri?(): Egri;
  yokEt(): void;
}
