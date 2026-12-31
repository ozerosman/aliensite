// İçerik koleksiyonları.
//   icerik        : src/content altındaki bütün .md / .mdx dosyaları (guncellemeler/ hariç)
//   guncellemeler : src/content/guncellemeler/ altındaki sürüm kayıtları (her sürüm bir dosya)
//   araclar       : src/content/araclar/ altındaki Matematik Tezgâhı araçları (her araç bir dosya)
//   integraller   : src/content/integraller/ altındaki sık kullanılan integraller (her integral bir dosya)
//   dusunce       : src/content/dusunce/ altındaki Günlük Düşünce soruları (her soru bir dosya)
// Aşağıdaki şema, dosyaların başındaki bilgilerin (frontmatter) hangi alanları taşıyabileceğini söyler.
// "optional" olanları yazmak zorunda değilsin.
import { defineCollection } from 'astro:content';
import { glob, file } from 'astro/loaders';
import { z } from 'astro/zod';

const birYaDaCok = z.union([z.string(), z.array(z.string())]).optional();

const icerik = defineCollection({
  loader: glob({ pattern: ['**/*.{md,mdx}', '!guncellemeler/**', '!araclar/**', '!integraller/**', '!dusunce/**', '!siyer/**'], base: './src/content' }),
  schema: z.object({
    /** Sayfa başlığı (zorunlu olan tek alan). */
    baslik: z.string(),
    /** Başlıkta eğik serifle yazılacak kelime (v0.11): baslik "Küresel hacim elemanı", egik "elemanı". */
    egik: z.string().optional(),
    /** false ise sayfadaki ilk araç ya da anlatı metnin önüne alınmaz (bölümde aracUstte açıksa). */
    aracUstte: z.boolean().optional(),
    /** 'sahne' (varsayılan, v0.102): araç ekranı doldurur, yazı defterde (scripts/yuzey/sahne-duzeni.ts). 'yazi': alt alta düz sayfa. 'yuzey': içerik kendi yüzeyini kurar (ör. components/elektronik/kart/Kart.astro). Başlık, etiket ve bağlantı kutuları basılmaz. */
    duzen: z.enum(['sahne', 'yazi', 'yuzey']).default('sahne'),
    /** Liste sayfalarında görünen bir cümlelik özet. */
    ozet: z.string().optional(),
    /** Bölüm. Yazmazsan dosyanın bulunduğu ilk klasörden alınır (ör. fizik). */
    bolum: z.string().optional(),
    /** Ders. Yazmazsan ikinci klasörden alınır (ör. klasik-mekanik). */
    ders: z.string().optional(),
    /** Seviye (ör. giris, ileri). İsteğe bağlı. */
    seviye: z.string().optional(),
    /** Ders içindeki sıra. Küçük olan önce gelir. */
    sira: z.number().default(999),
    /** Atölye listesinde (v0.37) çizilecek parça: direnc, led, kondansator, bobin, transistor. Yazılmazsa bakır kart. */
    simge: z.string().optional(),
    /** Parçanın serigrafi kodu: R1, D1… */
    kod: z.string().optional(),
    etiketler: z.array(z.string()).default([]),
    /** "Bundan önce şunu oku" bağlantıları. Değer: sayfanın adresi, ör. fizik/klasik-mekanik/basit-sarkac */
    onceki: birYaDaCok,
    /** "Daha ileri konu" bağlantıları. */
    ileri: birYaDaCok,
    /**
     * "Bu nerede çıkar" bağlantıları. Biri yazılınca öteki sayfada da görünür (iki yönlü), ikisini birden yazman gerekmez.
     *   gerekenAraclar : bu sayfanın kullandığı Matematik Tezgâhı araçları/sayfaları, ör. matematik-tezgahi/koordinat-sistemleri/grad-div-curl
     *   kullanildigiYer: bu aracın/sayfanın kullanıldığı yerler, ör. fizik/elektromanyetik-teori/gauss-yasasi
     */
    gerekenAraclar: birYaDaCok,
    kullanildigiYer: birYaDaCok,
    /** true ise sayfa sadece bilgisayarında (npm run dev) görünür, yayına çıkmaz. */
    taslak: z.boolean().default(false),
    tarih: z.coerce.date().optional(),
  }),
});

/**
 * Sürüm kayıtları. Yeni sürüm = bu klasöre yeni bir MDX dosyası (ör. v0-3-0.mdx).
 * Köşedeki sürüm etiketi ve Güncellemeler sayfası buradan üretilir.
 * package.json'daki "version" en yeni kayıtla aynı olmak zorunda (derlemede kontrol edilir).
 */
const guncellemeler = defineCollection({
  loader: glob({ pattern: '*.{md,mdx}', base: './src/content/guncellemeler' }),
  schema: z.object({
    /** Sürüm numarası, başında v olmadan: 0.2.0 */
    surum: z.string().regex(/^\d+\.\d+\.\d+$/, 'Sürüm 0.2.0 biçiminde olmalı'),
    /** Yayın tarihi: 2026-12-12 */
    tarih: z.coerce.date(),
    baslik: z.string(),
    /** Listede başlığın altında görünen tek cümle. */
    ozet: z.string(),
  }),
});

/**
 * Matematik Tezgâhı araçları. Yeni araç = bu klasöre yeni bir MDX dosyası (ör. alan.mdx).
 * Dosya adı aracın kimliği ve adresi: /tezgah/alan/. Dosyanın gövdesi aracın kendi sayfası:
 * içinde araç bileşeni (ör. <AlanTezgahi />) ve istersen kısa bir "nasıl kullanılır" metni durur.
 * Araç listesi (/tezgah/) ve araç kabuğundaki "Bu nerede çıkar" kutusu buradan üretilir.
 */
const araclar = defineCollection({
  loader: glob({ pattern: '*.{md,mdx}', base: './src/content/araclar' }),
  schema: z.object({
    /** Aracın adı: "Alan tezgâhı". */
    baslik: z.string(),
    /** Başlıkta eğik serifle yazılacak kelime (v0.11): baslik "Küresel hacim elemanı", egik "elemanı". */
    egik: z.string().optional(),
    /** Listede görünen bir cümle. */
    aciklama: z.string(),
    /** Aracın kullanıldığı ders sayfaları, ör. matematik-tezgahi/koordinat-sistemleri/grad-div-curl */
    ilgili: birYaDaCok,
    /** Listedeki sıra. Küçük olan önce. */
    sira: z.number().default(999),
    /**
     * "İlk adım" (v0.12): aracın üstünde, ilk açana yol gösteren 3–5 numaralı adım. Her adımda tek eylem.
     *   metin : yapılacak tek şey ("v okunu sürükle")
     *   bak   : neye bakılacağı (isteğe bağlı)
     *   vurgu : parlatılacak öğelerin CSS seçicisi (araç içinde)
     *   yap   : adıma girilince aracın kendiliğinden yaptığı iş: ornek (örnek seçici değeri),
     *           tikla (seçici ya da seçici listesi), ac (aç/kapa düğmesi kapalıysa tıklar), yaz ([{ sec, deger }])
     */
    ilkAdim: z
      .array(
        z.object({
          metin: z.string(),
          bak: z.string().optional(),
          vurgu: z.string().optional(),
          yap: z
            .object({
              ornek: z.string().optional(),
              tikla: z.union([z.string(), z.array(z.string())]).optional(),
              ac: z.union([z.string(), z.array(z.string())]).optional(),
              yaz: z.array(z.object({ sec: z.string(), deger: z.string() })).optional(),
            })
            .optional(),
        }),
      )
      .optional(),
  }),
});

/**
 * Sık kullanılan integraller kütüphanesi. Yeni integral = bu klasöre yeni bir MDX dosyası.
 * Dosya adı kaydın adresi: gauss.mdx → /integraller/gauss/. Sayfanın üstündeki kontrol aracı
 * (parametreleri değiştir, formül ile sayısal integrali karşılaştır) bu alanlardan kurulur;
 * dosyanın gövdesine "Neden böyle?" türetmesi ve "Fizikte nerede çıkar" yazılır.
 * İfadeler matematik motorunun dilinde: exp(-a*x^2), sqrt(pi/a), inf = ∞.
 */
const parametre = z.object({
  /** İfadelerdeki adı: a, n, k… */
  ad: z.string(),
  min: z.number(),
  max: z.number(),
  /** Kaydırıcının adımı; tam sayı parametrede 1. */
  adim: z.number().optional(),
  /** Başlangıç değeri. */
  deger: z.number(),
  /** Ekranda görünen LaTeX adı (yazılmazsa ad). */
  tex: z.string().optional(),
});
const integraller = defineCollection({
  loader: glob({ pattern: '*.{md,mdx}', base: './src/content/integraller' }),
  schema: z.object({
    baslik: z.string(),
    /** Listede görünen bir cümle. */
    ozet: z.string(),
    /** Formülün LaTeX yazılışı (sayfanın üstünde büyük görünür). */
    formul: z.string(),
    /** "Nerede çıkar" etiketleri; listede aranabilir. */
    nerede: z.array(z.string()).default([]),
    /** Listedeki sıra. */
    sira: z.number().default(999),
    /** İntegrali alınan fonksiyon (değişken x, ve parametreler). */
    integrand: z.string(),
    alt: z.string(),
    ust: z.string(),
    /** Formülün verdiği değer; kontrol aracı bunu sayısal integralle karşılaştırır. */
    kapali: z.string(),
    parametreler: z.array(parametre).default([]),
    /** Sınır sonsuzsa grafikte gösterilen x aralığı. */
    cizim: z.tuple([z.number(), z.number()]).optional(),
    /** Aynı kayıtta birden fazla integral (seçiciyle). */
    varyantlar: z
      .array(z.object({ ad: z.string(), integrand: z.string(), kapali: z.string(), formul: z.string().optional() }))
      .optional(),
    /** Sitedeki ilgili sayfalar, ör. fizik/klasik-mekanik/basit-sarkac */
    baglantilar: birYaDaCok,
    /** İntegral tezgâhında bu integrale bağlı hazır örnek (src/scripts/tezgah/integral.ts → IORNEKLER). */
    tezgahOrnegi: z.string().optional(),
  }),
});

/**
 * Günlük Düşünce soruları (v0.15). Yeni soru = bu klasöre yeni bir MDX dosyası; dosya adı sorunun kimliği.
 * Gövde soru metnidir (düz yazı, en fazla üç cümle). Hangi gün hangi sorunun çıkacağını `sira` ve
 * `haftalik` belirler (src/lib/dusunce.ts): yeni soruları büyük sira numarasıyla sona ekle, eski günler değişmez.
 */
const dusunce = defineCollection({
  loader: glob({ pattern: '*.{md,mdx}', base: './src/content/dusunce' }),
  schema: z.object({
    /** Soru türü: altı türden biri. */
    tur: z.enum(['neden', 'fermi', 'gozlem', 'mantik', 'tarih', 'etik']),
    /** 1 kolay, 2 orta, 3 zor. */
    zorluk: z.number().int().min(1).max(3),
    /** true ise "Haftanın sorusu" havuzunda (cumartesi ve pazar çıkar). */
    haftalik: z.boolean().default(false),
    /** Düşünme yolu: cevabı vermez, nereden başlanacağını söyler. */
    ipucu: z.string().min(1),
    /** Havuz sırası; küçük olan önce. */
    sira: z.number(),
    /** Sitede ilgili sayfa: yol ("tezgah/integral") ve görünen ad. */
    bak: z.object({ yol: z.string(), ad: z.string() }).optional(),
    /** Fermi sorularında beklenen büyüklük mertebesi. */
    olcek: z.string().optional(),
  }),
});

/**
 * Kuran bölümü verisi (v0.19). Yeni olay = src/content/siyer/ altına yeni bir MDX dosyası.
 *   siyer   : olaylar (tarih, yer, yol, bir cümle, kaynak). Tarihler Jülyen takvimiyle (7. yüzyıl).
 *   yerler  : src/data/kuran/yerler.json (koordinat, yaklaşık mı)
 *   yollar  : src/data/kuran/yollar.json (yer kimliklerinden oluşan güzergâh)
 *   sureler : src/data/kuran/sureler.json (114 sure; nüzul sırası 1924 Kahire mushafı)
 */
const siyer = defineCollection({
  loader: glob({ pattern: '*.{md,mdx}', base: './src/content/siyer' }),
  schema: z.object({
    baslik: z.string(),
    /** Olayların kronolojik sırası. */
    sira: z.number(),
    /** Milâdî yıl (Jülyen). */
    yil: z.number(),
    /** YYYY-AA-GG (Jülyen). Yoksa yılın ortası kullanılır. */
    tarih: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    /** Tarihin ne kadar kesin olduğu: gun (gelenek günü), ay (ay biliniyor, gün ayın içine konmuş), yil. */
    kesinlik: z.enum(['gun', 'ay', 'yil']),
    hicri: z.string().optional(),
    yer: z.string(),
    yol: z.string().optional(),
    /** Yerel saat (Mekke), gökyüzü için. Yoksa site.config.ts → kuran.gokyuzu.varsayilanSaat. */
    saat: z.number().min(0).max(24).optional(),
    /** Haritadaki durakta görünen tek cümle; {anahtar} kişi yer tutucuları kuran.kisiler'dendir. */
    cumle: z.string(),
    kaynak: z.array(z.string()).min(1),
    /** Kaynakların ayrıldığı yer ya da tarihin nasıl konduğu. */
    ayrilik: z.string().optional(),
  }),
});
const yerler = defineCollection({
  loader: file('./src/data/kuran/yerler.json'),
  schema: z.object({
    ad: z.string(),
    enlem: z.number(),
    boylam: z.number(),
    tur: z.enum(['sehir', 'savas', 'vadi', 'magara', 'liman', 'bolge']),
    yaklasik: z.boolean(),
    /** bolge: uzak ölçekte de etiketlenir; yakin: yalnız Hicaz ölçeğine yaklaşınca. */
    olcek: z.enum(['bolge', 'yakin']),
  }),
});
const yollar = defineCollection({
  loader: file('./src/data/kuran/yollar.json'),
  schema: z.object({
    ad: z.string(),
    tur: z.enum(['kara', 'karma']),
    noktalar: z.array(z.string()).min(2),
    yaklasik: z.boolean(),
    not: z.string().optional(),
  }),
});
const sureler = defineCollection({
  loader: file('./src/data/kuran/sureler.json'),
  schema: z.object({
    no: z.number(),
    ad: z.string(),
    ayet: z.number(),
    tur: z.enum(['mekki', 'medeni']),
    nuzul: z.number(),
  }),
});

export const collections = { icerik, guncellemeler, araclar, integraller, dusunce, siyer, yerler, yollar, sureler };
