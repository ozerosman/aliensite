// Derleyici: ifade ağacını bir JavaScript fonksiyonuna (iç içe kapanışlara) çevirir.
// eval ya da new Function kullanılmaz: kullanıcının yazdığı metin hiçbir zaman kod olarak
// çalışmaz, sadece tanıdığımız işlemlere bağlanır. Ağaç bir kez çevrilir, sonra binlerce kez
// hızlıca hesaplanır (fonksiyon çizerken her pikselde).
import { ayristir, adlar, type Dugum } from './agac.ts';
import { MatHata, oner } from './hata.ts';
import { FONKSIYONLAR, SABITLER, faktoriyel, turu, type Deger } from './fonksiyonlar.ts';
import * as L from './lineer.ts';
import { latexYaz } from './katex.ts';

export type Degerler = Record<string, Deger>;
type Kapanis = (d: Degerler) => Deger;

export interface DerleAyar {
  /** İzin verilen değişkenler. Verilirse başka bir ad hatadır (yazım hatasına öneriyle). */
  degiskenler?: string[];
  /** Ek sabitler: { g: 9.81 }. Ayrıca pi, e, tau her zaman var. */
  sabitler?: Record<string, Deger>;
  /**
   * Aynı değişkenin başka yazılışları: { phi: 'φ', theta: 'θ' }. İfadede eş ad geçince asıl ada
   * bağlanır; değer de asıl adla verilir. Alan tezgâhında φ da phi da aynı açı olsun diye.
   */
  esler?: Record<string, string>;
}

export interface Derlenmis {
  kaynak: string;
  agac: Dugum;
  /** İfadede geçen değişkenler (sabitler hariç). */
  degiskenler: string[];
  /** Değişken değerleriyle hesapla. Eksik değişken hatadır. */
  hesapla(degerler?: Degerler): Deger;
  /** İfadenin KaTeX (LaTeX) yazılışı. */
  latex(): string;
}

// Object.hasOwn: düz nesnelerde `in` miras alınan adları da (constructor, toString) bulur;
// kullanıcının yazdığı bir ad asla JavaScript'in kendi özelliklerine ulaşmasın.
const var_ = (o: object, ad: string) => Object.hasOwn(o, ad);
const fonksiyonMu = (ad: string) => var_(FONKSIYONLAR, ad);

export function derle(kaynak: string, ayar: DerleAyar = {}): Derlenmis {
  return derleAgac(ayristir(kaynak, fonksiyonMu), ayar, kaynak);
}

/**
 * Hazır bir ifade ağacını derler. Ağaç metinden değil de başka yoldan geldiyse kullanılır:
 * sembolik türevin ağacı ya da fonksiyon çizicide g(x) = f(x)^2 gibi iç içe yazılmış fonksiyonlar.
 * `kaynak` sadece hata mesajında yer göstermek için.
 */
export function derleAgac(agac: Dugum, ayar: DerleAyar = {}, kaynak = ''): Derlenmis {
  const sabitler: Record<string, Deger> = { ...SABITLER, ...ayar.sabitler };
  const izinli = ayar.degiskenler ? new Set(ayar.degiskenler) : null;
  const esler = ayar.esler ?? {};
  const asil = (ad: string) => (var_(esler, ad) ? esler[ad] : ad);
  // function bildirimi (ok fonksiyonu değil): TypeScript ancak böyle "bundan sonrası çalışmaz" diye anlıyor.
  function hata(mesaj: string, d: { bas: number; son: number }): never {
    throw new MatHata(mesaj, d.bas, d.son, kaynak);
  }
  /** lineer.ts'ten gelen boyut hatalarını ifadedeki yerle birlikte MatHata'ya çevirir. */
  const sar = <T,>(d: Dugum, f: () => T): T => {
    try {
      return f();
    } catch (e) {
      if (e instanceof MatHata) throw e;
      return hata((e as Error).message, d);
    }
  };

  function cevir(d: Dugum): Kapanis {
    switch (d.tur) {
      case 'sayi': {
        const v = d.deger;
        return () => v;
      }
      case 'ad': {
        const ad = asil(d.ad);
        if (fonksiyonMu(ad)) hata(`'${ad}' bir fonksiyon; parantezle yaz: ${ad}(x).`, d);
        const degiskenMi = izinli ? izinli.has(ad) : !var_(sabitler, ad);
        if (!degiskenMi) {
          if (var_(sabitler, ad)) {
            const v = sabitler[ad];
            return () => v;
          }
          const o = oner(d.ad, [...izinli!, ...Object.keys(esler), ...Object.keys(sabitler)]);
          hata(
            `Bilinmeyen değişken '${ad}'.` +
              (o ? ` Bunu mu demek istedin: ${o}?` : '') +
              (izinli!.size ? ` Kullanılabilenler: ${[...izinli!].join(', ')}.` : ''),
            d,
          );
        }
        return (g) => {
          const v = var_(g, ad) ? g[ad] : undefined;
          if (v === undefined) hata(`'${ad}' için değer verilmedi.`, d);
          return v;
        };
      }
      case 'tekli': {
        const a = cevir(d.arg);
        if (d.islec === '+') return a;
        return (g) => {
          const v = a(g);
          return typeof v === 'number' ? -v : carp(v, -1, d);
        };
      }
      case 'faktoriyel': {
        const a = cevir(d.arg);
        return (g) => {
          const v = a(g);
          if (typeof v !== 'number') hata(`Faktöriyel sayı ister, ${turu(v)} verildi.`, d);
          return faktoriyel(v as number);
        };
      }
      case 'ikili': {
        const a = cevir(d.sol);
        const b = cevir(d.sag);
        switch (d.islec) {
          case '+':
            return (g) => {
              const x = a(g), y = b(g);
              return typeof x === 'number' && typeof y === 'number' ? x + y : topla(x, y, 1, d);
            };
          case '-':
            return (g) => {
              const x = a(g), y = b(g);
              return typeof x === 'number' && typeof y === 'number' ? x - y : topla(x, y, -1, d);
            };
          case '*':
            return (g) => {
              const x = a(g), y = b(g);
              return typeof x === 'number' && typeof y === 'number' ? x * y : carp(x, y, d);
            };
          case '/':
            return (g) => {
              const x = a(g), y = b(g);
              if (typeof y !== 'number') hata(`${turu(y)} ile bölme tanımsız; sadece sayıya bölünebilir.`, d.sag);
              return typeof x === 'number' ? x / (y as number) : carp(x, 1 / (y as number), d);
            };
          case '^':
            return (g) => {
              const x = a(g), y = b(g);
              if (typeof x === 'number' && typeof y === 'number') return x ** y;
              return us(x, y, d);
            };
        }
      }
      // eslint-disable-next-line no-fallthrough
      case 'cagri': {
        const t = fonksiyonMu(d.ad) ? FONKSIYONLAR[d.ad] : undefined;
        if (!t) {
          const o = oner(d.ad, Object.keys(FONKSIYONLAR));
          hata(`Bilinmeyen fonksiyon '${d.ad}'.` + (o ? ` Bunu mu demek istedin: ${o}?` : ''), d.adYeri);
        }
        const [enAz, enCok] = typeof t.arg === 'number' ? [t.arg, t.arg] : t.arg;
        const n = d.argumanlar.length;
        if (n < enAz || n > enCok) {
          const beklenen = enAz === enCok ? `${enAz}` : enCok === Infinity ? `en az ${enAz}` : `${enAz} ya da ${enCok}`;
          hata(`'${d.ad}' ${beklenen} argüman alır, ${n} verildi.`, d);
        }
        const args = d.argumanlar.map(cevir);
        if (t.sayi && n === 1) {
          // En sık durum (sin(x) gibi): ara dizi kurmadan hızlı yol
          const f = t.f as (x: number) => number;
          const a0 = args[0];
          return (g) => {
            const v = a0(g);
            if (typeof v !== 'number') hata(`'${d.ad}' bir sayı ister, ${turu(v)} verildi.`, d.argumanlar[0]);
            return f(v as number);
          };
        }
        return (g) => {
          const vs = args.map((a) => a(g));
          if (t.sayi)
            vs.forEach((v, i) => {
              if (typeof v !== 'number') hata(`'${d.ad}' sayı ister, ${turu(v)} verildi.`, d.argumanlar[i]);
            });
          return sar(d, () => t.f(...vs));
        };
      }
      case 'liste': {
        if (!d.ogeler.length) hata('Boş vektör olmaz.', d);
        const ogeler = d.ogeler.map(cevir);
        return (g) => {
          const vs = ogeler.map((o) => o(g));
          if (vs.every((v) => typeof v === 'number')) return vs as number[];
          if (vs.every((v) => turu(v) === 'vektör')) {
            const boy = (vs[0] as number[]).length;
            if (vs.some((v) => (v as number[]).length !== boy)) hata('Matrisin bütün satırları aynı uzunlukta olmalı.', d);
            return vs as number[][];
          }
          return hata('Köşeli parantezin içinde ya hep sayı (vektör) ya hep aynı boyda vektör (matris) olmalı.', d);
        };
      }
    }
  }

  function topla(x: Deger, y: Deger, isaret: number, d: Dugum): Deger {
    const tx = turu(x), ty = turu(y);
    if (tx !== ty) hata(`${tx} ile ${ty} ${isaret > 0 ? 'toplanamaz' : 'birbirinden çıkarılamaz'}.`, d);
    return sar(d, () =>
      tx === 'vektör'
        ? isaret > 0
          ? L.topla(x as L.Vektor, y as L.Vektor)
          : L.cikar(x as L.Vektor, y as L.Vektor)
        : L.matrisTopla(x as L.Matris, y as L.Matris, isaret),
    );
  }

  function carp(x: Deger, y: Deger, d: Dugum): Deger {
    const tx = turu(x), ty = turu(y);
    if (tx === 'sayı') [x, y] = [y, x]; // sayıyı sağa al
    const [ta, tb] = tx === 'sayı' ? [ty, tx] : [tx, ty];
    if (tb === 'sayı') return ta === 'vektör' ? L.olcekle(x as L.Vektor, y as number) : L.matrisOlcekle(x as L.Matris, y as number);
    if (ta === 'vektör' && tb === 'vektör')
      hata('İki vektör * ile çarpılamaz: nokta çarpım için dot(a, b), vektörel çarpım için cross(a, b) yaz.', d);
    if (ta === 'matris' && tb === 'vektör') return sar(d, () => L.matrisVektor(x as L.Matris, y as L.Vektor));
    if (ta === 'matris' && tb === 'matris') return sar(d, () => L.matrisCarp(x as L.Matris, y as L.Matris));
    return hata('Vektör × matris tanımsız; matrisi sola yaz (A*v).', d);
  }

  function us(x: Deger, y: Deger, d: Dugum): Deger {
    if (typeof y !== 'number') hata(`Üs bir sayı olmalı, ${turu(y)} verildi.`, d.tur === 'ikili' ? d.sag : d);
    if (turu(x) !== 'matris') hata(`${turu(x)} üssü tanımsız.`, d);
    const n = y as number;
    if (!Number.isInteger(n)) hata('Matrisin sadece tam sayı kuvveti alınabilir.', d);
    return sar(d, () => {
      let taban = n < 0 ? L.ters(x as L.Matris) : (x as L.Matris);
      let sonuc = L.birimMatris(taban.length);
      for (let k = Math.abs(n); k > 0; k >>= 1) {
        if (k & 1) sonuc = L.matrisCarp(sonuc, taban);
        taban = L.matrisCarp(taban, taban);
      }
      return sonuc;
    });
  }

  const kok = cevir(agac);
  const kullanilan = [...new Set([...adlar(agac)].map(asil))].filter((a) => (izinli ? izinli.has(a) : !var_(sabitler, a)));
  return {
    kaynak,
    agac,
    degiskenler: kullanilan,
    hesapla: (degerler = {}) => kok(degerler),
    latex: () => latexYaz(agac),
  };
}

/**
 * Tek değişkenli sayı fonksiyonu, çizim için: fonksiyon('sin(x)/x') → (x) => sin(x)/x.
 * Sonuç sayı değilse (vektör çıktıysa) hata; tanımsız noktada NaN döner (çizgi orada kesilir).
 */
export function fonksiyon(kaynak: string, degisken = 'x', ayar: Omit<DerleAyar, 'degiskenler'> = {}): (x: number) => number {
  const d = derle(kaynak, { ...ayar, degiskenler: [degisken] });
  const g: Degerler = { [degisken]: 0 };
  const ilk = d.hesapla({ [degisken]: 0.5 });
  if (typeof ilk !== 'number') throw new MatHata(`Sonuç sayı değil (${turu(ilk)}); çizilecek fonksiyon sayı vermeli.`, 0, kaynak.length, kaynak);
  return (x) => {
    g[degisken] = x;
    return d.hesapla(g) as number;
  };
}

/** Bir kerelik hesap: hesapla('2^10') → 1024, hesapla('x^2', { x: 3 }) → 9 */
export const hesapla = (kaynak: string, degerler: Degerler = {}) => derle(kaynak).hesapla(degerler);
