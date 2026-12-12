// İçerik koleksiyonları.
//   icerik        : src/content altındaki bütün .md / .mdx dosyaları (guncellemeler/ hariç)
//   guncellemeler : src/content/guncellemeler/ altındaki sürüm kayıtları (her sürüm bir dosya)
//   araclar       : src/content/araclar/ altındaki Matematik Tezgâhı araçları (her araç bir dosya)
// Aşağıdaki şema, dosyaların başındaki bilgilerin (frontmatter) hangi alanları taşıyabileceğini söyler.
// "optional" olanları yazmak zorunda değilsin.
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const birYaDaCok = z.union([z.string(), z.array(z.string())]).optional();

const icerik = defineCollection({
  loader: glob({ pattern: ['**/*.{md,mdx}', '!guncellemeler/**', '!araclar/**'], base: './src/content' }),
  schema: z.object({
    /** Sayfa başlığı (zorunlu olan tek alan). */
    baslik: z.string(),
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
    /** Listede görünen bir cümle. */
    aciklama: z.string(),
    /** Aracın kullanıldığı ders sayfaları, ör. matematik-tezgahi/koordinat-sistemleri/grad-div-curl */
    ilgili: birYaDaCok,
    /** Listedeki sıra. Küçük olan önce. */
    sira: z.number().default(999),
  }),
});

export const collections = { icerik, guncellemeler, araclar };
