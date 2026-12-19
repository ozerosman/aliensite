// İçerik yardımcıları: bölüm → ders → konu ağacını site.config.ts ile MDX dosyalarından kurar.
// Sayfalar ve menü hep bu dosyadaki fonksiyonları kullanır; hiçbir yerde ders adı elle yazılmaz.
import { getCollection, type CollectionEntry } from 'astro:content';
import { bolumler, seviyeler, dunyalar, varsayilanDunya, type BolumAyar, type DersAyar, type DunyaAyar } from '../site.config';

export interface Konu {
  /** Dosya yolu = adres. Ör: fizik/klasik-mekanik/basit-sarkac */
  id: string;
  url: string;
  baslik: string;
  ozet?: string;
  bolum: string;
  ders?: string;
  seviye?: string;
  sira: number;
  etiketler: string[];
  onceki: string[];
  ileri: string[];
  gerekenAraclar: string[];
  kullanildigiYer: string[];
  taslak: boolean;
  entry: CollectionEntry<'icerik'>;
}

export interface Ders extends DersAyar {
  url: string;
  sektor: number;
  konular: Konu[];
}

export interface Bolum extends BolumAyar {
  url: string;
  /** Bölümün dünyası (yazılmadıysa varsayılan dünya). */
  dunya: string;
  sektor: number;
  dersler: Ders[];
  /** Bir derse bağlı olmayan sayfalar (ör. projeler/utuyle-pcb). */
  serbest: Konu[];
  toplam: number;
}

/** Site içi adres üretir (ör. yol("fizik") → "/fizik/"). */
export function yol(p = ''): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const temiz = p.replace(/^\/+|\/+$/g, '');
  return temiz ? `${base}/${temiz}/` : `${base}/`;
}

/** public klasöründeki bir dosyanın adresi (ör. görseller). */
export function dosya(p: string): string {
  if (/^https?:\/\//.test(p)) return p;
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  return `${base}/${p.replace(/^\/+/, '')}`;
}

/** "klasik-mekanik" → "Klasik Mekanik". Yapılandırmada adı olmayan klasörler için. */
export function baslikYap(id: string): string {
  return id
    .split('-')
    .map((k) => k.charAt(0).toLocaleUpperCase('tr') + k.slice(1))
    .join(' ');
}

export function seviyeAdi(id?: string): string | undefined {
  if (!id) return undefined;
  return seviyeler.find((s) => s.id === id)?.baslik ?? baslikYap(id);
}

const dizi = (v?: string | string[]) => (v ? (Array.isArray(v) ? v : [v]) : []).map((s) => s.replace(/^\/+|\/+$/g, ''));

const sirala = (liste: Konu[]) =>
  [...liste].sort((a, b) => a.sira - b.sira || a.baslik.localeCompare(b.baslik, 'tr'));

let onbellek: Promise<Konu[]> | undefined;

const gizliBolumler = new Set(bolumler.filter((b) => b.yayinda === false).map((b) => b.id));

/** Bütün içerik sayfaları. Taslaklar yayında gizlenir, geliştirme modunda görünür. */
export function tumKonular(): Promise<Konu[]> {
  onbellek ??= getCollection('icerik').then((girdiler) =>
    girdiler
      // Yayında: taslaklar ve `yayinda: false` bölümlerin sayfaları çıkmaz. Geliştirme modunda hepsi görünür.
      .filter((e) => import.meta.env.DEV || (!e.data.taslak && !gizliBolumler.has(e.data.bolum ?? e.id.split('/')[0])))
      .map((entry) => {
        const parcalar = entry.id.split('/');
        const d = entry.data;
        return {
          id: entry.id,
          url: yol(entry.id),
          baslik: d.baslik,
          ozet: d.ozet,
          // Frontmatter'da yazıyorsa o geçerli; yazmıyorsa klasör yapısından çıkarılır.
          bolum: d.bolum ?? parcalar[0],
          ders: d.ders ?? (parcalar.length > 2 ? parcalar[1] : undefined),
          seviye: d.seviye,
          sira: d.sira,
          etiketler: d.etiketler,
          onceki: dizi(d.onceki),
          ileri: dizi(d.ileri),
          gerekenAraclar: dizi(d.gerekenAraclar),
          kullanildigiYer: dizi(d.kullanildigiYer),
          taslak: d.taslak,
          entry,
        } satisfies Konu;
      }),
  );
  return onbellek;
}

/** Bölüm → ders → konu ağacı. */
export async function agac(): Promise<Bolum[]> {
  const konular = await tumKonular();

  // Önce yapılandırmadaki sıra, sonra içerikte olup yapılandırmada olmayan bölümler.
  // `yayinda: false` olan bölümler (ve içerikleri) sadece geliştirme modunda var.
  const gizli = import.meta.env.DEV ? new Set<string>() : gizliBolumler;
  const bolumIdleri = bolumler.map((b) => b.id).filter((id) => !gizli.has(id));
  for (const k of konular) if (!bolumIdleri.includes(k.bolum) && !gizli.has(k.bolum)) bolumIdleri.push(k.bolum);

  return bolumIdleri.map((id, i) => {
    const ayar: BolumAyar = bolumler.find((b) => b.id === id) ?? { id, baslik: baslikYap(id) };
    const benim = konular.filter((k) => k.bolum === id);

    const dersIdleri = (ayar.dersler ?? []).map((d) => d.id);
    for (const k of benim) if (k.ders && !dersIdleri.includes(k.ders)) dersIdleri.push(k.ders);

    const dersler: Ders[] = dersIdleri.map((did, j) => {
      const da: DersAyar = ayar.dersler?.find((d) => d.id === did) ?? { id: did, baslik: baslikYap(did) };
      return { ...da, sektor: j + 1, url: yol(`${id}/${did}`), konular: sirala(benim.filter((k) => k.ders === did)) };
    });

    return {
      ...ayar,
      dunya: ayar.dunya ?? varsayilanDunya,
      sektor: i + 1,
      url: yol(id),
      dersler,
      serbest: sirala(benim.filter((k) => !k.ders)),
      toplam: benim.length,
    };
  });
}

/**
 * Bir adresin ait olduğu bölüm: bölümün kendi adresi ya da ekleri (site.config.ts → ekler, ör.
 * Matematik Tezgâhı'nın "tezgah" ve "integraller" ekleri). Menüde hangi başlığın yanacağını ve
 * dünyası yazılmamış sayfaların (ör. /tezgah/alan/) hangi dünyayı alacağını bulur.
 */
export function adresinBolumu(adres: string): BolumAyar | undefined {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const ilk = adres.slice(base.length).replace(/^\/+/, '').split('/')[0];
  if (!ilk) return undefined;
  return bolumler.find((b) => b.id === ilk || (b.ekler ?? []).some((e) => e.yol.replace(/^\/+|\/+$/g, '').split('/')[0] === ilk));
}

/** Dünya ayarını bulur; bilinmeyen bir id yazılmışsa derleme anlaşılır bir hatayla durur. */
export function dunyaBul(id: string = varsayilanDunya): DunyaAyar {
  const d = dunyalar.find((x) => x.id === id);
  if (!d) throw new Error(`"${id}" adında bir dünya yok. site.config.ts içindeki dunyalar listesine bak.`);
  return d;
}

/** İki haneli sektör numarası: 3 → "03" */
export const sektorNo = (n: number) => String(n).padStart(2, '0');
