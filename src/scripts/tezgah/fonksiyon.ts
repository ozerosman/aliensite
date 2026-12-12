// Fonksiyon çizicinin saf hesap tarafı: DOM yok, tuval yok; testler doğrudan bunu çağırır.
//
// Dört fonksiyon (f, g, h, k) yazılır. Biri ötekini kullanabilir: g = f(x)^2, h = f(g(x)).
// Bu çağrılar derlemeden önce yerine konur (f(g(x)) = f'nin formülünde x yerine g'nin formülü);
// sonunda her fonksiyon tek başına bir ifade ağacı olur. Sembolik türev ve Taylor serisi de bu
// açılmış ağaç üstünde çalışır.
//
// x dışındaki tek harfler (a, b, ω, v0…) parametredir: araç her biri için kaydırıcı açar.
// "ax" gibi uzun adlar parametre sayılmaz (a·x'in yazım hatası olabilir); hata kutusu bunu söyler.
import {
  ayristir,
  adlar,
  derleAgac,
  latexYaz,
  turevAl,
  TurevYok,
  yerineKoy,
  metinYaz,
  sadelestir,
  taylorKatsayilari,
  SeriYok,
  MatHata,
  FONKSIYONLAR,
  SABITLER,
  turev as sayisalTurev,
  ikinciTurev as sayisalIkinci,
  type Dugum,
} from '../mat/index.ts';
import { integral1, butceAc } from './integral.ts';

export const FADLAR = ['f', 'g', 'h', 'k'] as const;
export type FAd = (typeof FADLAR)[number];
export type F = (x: number) => number;
export type Parametreler = Record<string, number>;

// ---------------------------------------------------------------------------------------------
//  Derleme
// ---------------------------------------------------------------------------------------------

export interface TurevBilgi {
  /** Formül varsa ağaç, LaTeX ve hesap. Yoksa `neden` (tanınmayan fonksiyon) ve sayısal türev. */
  agac?: Dugum;
  latex?: string;
  neden?: string;
  bagla(p: Parametreler): F;
}

export interface FDerli {
  ad: FAd;
  kaynak: string;
  /** Kullanıcının yazdığı hal (g içinde f(x) duruyor): ekranda bu gösterilir. */
  latex: string;
  /** Çağrıları açılmış ağaç: hesap, türev ve seri bunun üstünde. */
  agac: Dugum;
  /** Bu fonksiyonun kullandığı parametreler. */
  parametreler: string[];
  /** Parametre değerlerini bağlayıp tek değişkenli fonksiyon döndürür. */
  bagla(p: Parametreler): F;
  turev: TurevBilgi;
  ikinci: TurevBilgi;
}

export interface Derleme {
  fonksiyonlar: Partial<Record<FAd, FDerli>>;
  hatalar: Partial<Record<FAd, MatHata>>;
  /** Bütün fonksiyonlardaki parametreler, ilk görülme sırasıyla. */
  parametreler: string[];
}

const YUNAN = new Set([
  'alpha', 'beta', 'gamma', 'delta', 'epsilon', 'zeta', 'eta', 'theta', 'iota', 'kappa', 'lambda', 'mu', 'nu', 'xi',
  'rho', 'sigma', 'upsilon', 'phi', 'chi', 'psi', 'omega',
]);
/** Parametre olabilecek ad: tek harf (a, ω), altlı tek harf (a1, v_0) ya da Yunan harfinin adı (omega). */
export const parametreAdiMi = (ad: string) => /^\p{L}(\d+|_[\p{L}\p{N}]+)?$/u.test(ad) || YUNAN.has(ad);

const fonksiyonMu = (ad: string) => Object.hasOwn(FONKSIYONLAR, ad);
const sabitMi = (ad: string) => Object.hasOwn(SABITLER, ad);

/** Ağaçta bir adın geçtiği ilk düğüm (hata yerini göstermek için). */
function adBul(d: Dugum, ad: string): Dugum | null {
  switch (d.tur) {
    case 'ad':
      return d.ad === ad ? d : null;
    case 'sayi':
      return null;
    case 'tekli':
    case 'faktoriyel':
      return adBul(d.arg, ad);
    case 'ikili':
      return adBul(d.sol, ad) ?? adBul(d.sag, ad);
    case 'cagri':
      for (const a of d.argumanlar) {
        const b = adBul(a, ad);
        if (b) return b;
      }
      return null;
    case 'liste':
      for (const a of d.ogeler) {
        const b = adBul(a, ad);
        if (b) return b;
      }
      return null;
  }
}

/** Ağacı derleyip parametre değerleriyle bağlanabilen hesap fonksiyonu yapar. */
function hesapci(agac: Dugum, parametreler: string[], kaynak: string): (p: Parametreler) => F {
  const d = derleAgac(agac, { degiskenler: ['x', ...parametreler] }, kaynak);
  return (p) => {
    const g: Record<string, number> = { x: 0 };
    for (const a of parametreler) g[a] = p[a] ?? 1;
    return (x) => {
      g.x = x;
      const v = d.hesapla(g);
      return typeof v === 'number' ? v : NaN;
    };
  };
}

/** Sembolik türev; olmazsa sayısal türeve düşer ve nedenini söyler. */
function turevBilgi(agac: Dugum | null, ust: (p: Parametreler) => F, parametreler: string[], ikinci: boolean, neden?: string): TurevBilgi {
  if (agac && !neden) {
    try {
      const t = turevAl(agac);
      return { agac: t, latex: latexYaz(t), bagla: hesapci(t, parametreler, '') };
    } catch (e) {
      if (!(e instanceof TurevYok)) throw e;
      neden = e.neden;
    }
  }
  return {
    neden,
    bagla: (p) => {
      const f = ust(p);
      return ikinci ? (x) => sayisalIkinci(f, x) : (x) => sayisalTurev(f, x);
    },
  };
}

/**
 * Dört kutuyu derler. Boş kutu tanımsız sayılır. Bir kutudaki hata sadece o kutuyu (ve onu
 * kullananları) durdurur.
 */
export function fonksiyonlariDerle(kaynaklar: Partial<Record<FAd, string>>): Derleme {
  const tanimli = new Set(FADLAR.filter((a) => (kaynaklar[a] ?? '').trim()));
  const agaclar: Partial<Record<FAd, Dugum>> = {};
  const hatalar: Partial<Record<FAd, MatHata>> = {};
  // f( ile başlayan çağrı, f tanımlıysa fonksiyon çağrısıdır; değilse çarpma (k(x+1) = k·(x+1))
  const cagriMi = (ad: string) => fonksiyonMu(ad) || tanimli.has(ad as FAd);
  for (const a of tanimli) {
    try {
      agaclar[a] = ayristir(kaynaklar[a]!, cagriMi);
    } catch (e) {
      if (!(e instanceof MatHata)) throw e;
      hatalar[a] = e;
    }
  }

  // Çağrıları aç: f(g(x)) → f'nin ağacında x yerine g'nin (açılmış) ağacı
  const acik: Partial<Record<FAd, Dugum>> = {};
  const ac = (ad: FAd, yigin: FAd[]): Dugum => {
    if (acik[ad]) return acik[ad]!;
    const kaynak = kaynaklar[ad]!;
    const yurut = (d: Dugum): Dugum => {
      switch (d.tur) {
        case 'cagri': {
          const argumanlar = d.argumanlar.map(yurut);
          if (!tanimli.has(d.ad as FAd)) return { ...d, argumanlar };
          const hedef = d.ad as FAd;
          if (argumanlar.length !== 1) throw new MatHata(`${hedef} tek değişkenli: ${hedef}(x) gibi tek argümanla çağır.`, d.bas, d.son, kaynak);
          if (hedef === ad || yigin.includes(hedef))
            throw new MatHata(
              hedef === ad ? `${ad} kendini kullanamaz.` : `Döngü var: ${[...yigin, ad, hedef].join(' → ')}.`,
              d.adYeri.bas,
              d.adYeri.son,
              kaynak,
            );
          if (hatalar[hedef]) throw new MatHata(`${hedef} kutusunda hata var; önce onu düzelt.`, d.adYeri.bas, d.adYeri.son, kaynak);
          return yerineKoy(ac(hedef, [...yigin, ad]), 'x', argumanlar[0]);
        }
        case 'tekli':
        case 'faktoriyel':
          return { ...d, arg: yurut(d.arg) };
        case 'ikili':
          return { ...d, sol: yurut(d.sol), sag: yurut(d.sag) };
        case 'liste':
          return { ...d, ogeler: d.ogeler.map(yurut) };
        default:
          return d;
      }
    };
    return (acik[ad] = yurut(agaclar[ad]!));
  };

  const fonksiyonlar: Partial<Record<FAd, FDerli>> = {};
  const tumParametreler: string[] = [];
  for (const ad of FADLAR) {
    if (!agaclar[ad] || hatalar[ad]) continue;
    const kaynak = kaynaklar[ad]!;
    try {
      const agac = ac(ad, []);
      const parametreler: string[] = [];
      for (const n of adlar(agac)) {
        if (n === 'x' || sabitMi(n) || fonksiyonMu(n)) continue;
        const yer = adBul(agaclar[ad]!, n) ?? agac;
        if (tanimli.has(n as FAd))
          throw new MatHata(`${n} bir fonksiyon; ${n}(x) diye yaz.`, yer.bas, yer.son, kaynak);
        if (!parametreAdiMi(n))
          throw new MatHata(
            `'${n}' tanınmayan bir ad. Çarpım demek istediysen araya * ya da boşluk koy (${[...n].join('*')}); parametreler tek harf olur (a, b, ω, v0).`,
            yer.bas,
            yer.son,
            kaynak,
          );
        parametreler.push(n);
        if (!tumParametreler.includes(n)) tumParametreler.push(n);
      }
      const bagla = hesapci(agac, parametreler, kaynak);
      // Sonuç sayı olmalı: vektör yazılmışsa burada yakalanır
      const deneme = derleAgac(agac, { degiskenler: ['x', ...parametreler] }, kaynak).hesapla(
        Object.fromEntries([['x', 0.5], ...parametreler.map((p) => [p, 1])]),
      );
      if (typeof deneme !== 'number') throw new MatHata('Sonuç sayı olmalı; vektör ya da matris çizilemiyor.', 0, kaynak.length, kaynak);
      const turev = turevBilgi(agac, bagla, parametreler, false);
      const ikinci = turevBilgi(turev.agac ?? null, bagla, parametreler, true, turev.neden);
      fonksiyonlar[ad] = { ad, kaynak, latex: latexYaz(agaclar[ad]!), agac, parametreler, bagla, turev, ikinci };
    } catch (e) {
      if (!(e instanceof MatHata)) throw e;
      hatalar[ad] = e;
    }
  }
  return { fonksiyonlar, hatalar, parametreler: tumParametreler };
}

/** Parametrenin başlangıç değeri ve aralığı. */
export interface PAralik {
  min: number;
  max: number;
  adim: number;
}
export const PARAMETRE_ARALIK: PAralik = { min: -5, max: 5, adim: 0.01 };

/** Açılmış ağacın metni, parametreler sayıya çevrilmiş (integral tezgâhına taşımak için). */
export function sayiliMetin(agac: Dugum, p: Parametreler): string {
  let d = agac;
  for (const [ad, v] of Object.entries(p)) {
    const s = +v.toPrecision(12);
    const sayi: Dugum = { tur: 'sayi', deger: Math.abs(s), metin: String(Math.abs(s)), bas: 0, son: 0 };
    d = yerineKoy(d, ad, s < 0 ? { tur: 'tekli', islec: '-', arg: sayi, bas: 0, son: 0, parantez: true } : sayi);
  }
  // Sadeleştirince −(−0.3) gibi kalıntılar gider; olmazsa olduğu gibi
  try {
    return metinYaz(sadelestir(d));
  } catch {
    return metinYaz(d);
  }
}

// ---------------------------------------------------------------------------------------------
//  Parametrik ve kutupsal eğriler
// ---------------------------------------------------------------------------------------------
//
// Bir kutu y = f(x) yerine bir eğri de olabilir:
//   parametrik  x(t), y(t), t ∈ [t₀, t₁]
//   kutupsal    r(θ), θ ∈ [θ₀, θ₁]  →  x = r cos θ, y = r sin θ
// Eğriler başka kutuları kullanamaz ve başka kutular da onları kullanamaz (f(x) gibi çağrılmazlar).
// Hız vektörü (x′(t), y′(t)) sembolik türevle; olmazsa sayısal.

export type FTur = 'y' | 'param' | 'kutup';
export interface EgriTanim {
  tur: 'param' | 'kutup';
  /** parametrikte x(t), kutupsalda r(θ) */
  x: string;
  /** parametrikte y(t) */
  y?: string;
  /** aralık: sayı ya da ifade (2*pi) */
  t0: string;
  t1: string;
}
export interface EgriNokta {
  x: number;
  y: number;
  /** hız (x′, y′) */
  vx: number;
  vy: number;
}
export interface EgriDerli {
  ad: FAd;
  tur: 'param' | 'kutup';
  /** değişkenin adı: t ya da θ */
  degisken: string;
  /** KaTeX: parametrikte [x(t), y(t)], kutupsalda [r(θ)] */
  latex: string[];
  /** türevlerin KaTeX'i (sembolik olduysa) */
  turevLatex: (string | null)[];
  parametreler: string[];
  t0: number;
  t1: number;
  /** Parametre değerleriyle: t → nokta ve hız */
  bagla(p: Parametreler): (t: number) => EgriNokta;
  /** Kutupsalda r(θ) */
  r?(p: Parametreler): F;
}

/** "2*pi", "-pi/2", "3" → sayı; olmazsa MatHata */
function sinirOku(s: string, ne: string): number {
  const d = derleAgac(ayristir(s.trim() || '0', fonksiyonMu), { degiskenler: [] }, s);
  const v = d.hesapla({});
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new MatHata(`${ne} bir sayı olmalı.`, 0, s.length, s);
  return v;
}

/**
 * Bir eğri kutusunu derler. Parametrikte değişken t; kutupsalda θ (theta ya da t de yazılabilir).
 * Diğer tek harfler parametre (a, b, k, ω…). Hata MatHata olarak fırlar; `alan` hangi kutuda
 * olduğunu söyler (x, y ya da aralık).
 */
export function egriDerle(ad: FAd, e: EgriTanim): EgriDerli {
  const degisken = e.tur === 'param' ? 't' : 'θ';
  const kaynaklar = e.tur === 'param' ? [e.x, e.y ?? ''] : [e.x];
  const agaclar = kaynaklar.map((k, i) => {
    if (!k.trim()) throw Object.assign(new MatHata(e.tur === 'param' ? `${i ? 'y' : 'x'}(t) kutusu boş.` : 'r(θ) kutusu boş.', 0, 1, k), { alan: i });
    try {
      let a = ayristir(k, fonksiyonMu);
      // kutupsalda theta ve t de θ sayılır
      if (e.tur === 'kutup') for (const es of ['theta', 't']) a = yerineKoy(a, es, { tur: 'ad', ad: 'θ', bas: 0, son: 0 });
      return a;
    } catch (h) {
      throw Object.assign(h as MatHata, { alan: i });
    }
  });
  const parametreler: string[] = [];
  agaclar.forEach((a, i) => {
    for (const n of adlar(a)) {
      if (n === degisken || sabitMi(n) || fonksiyonMu(n) || parametreler.includes(n)) continue;
      const yer = adBul(a, n) ?? a;
      if (n === 'x' || n === 'y' || (FADLAR as readonly string[]).includes(n) && n !== 'k')
        throw Object.assign(new MatHata(e.tur === 'param' ? `Parametrik eğride değişken t; '${n}' kullanılamaz.` : `Kutupsal eğride değişken θ; '${n}' kullanılamaz.`, yer.bas, yer.son, kaynaklar[i]), { alan: i });
      if (!parametreAdiMi(n))
        throw Object.assign(new MatHata(`'${n}' tanınmayan bir ad; parametreler tek harf olur (a, b, k, ω).`, yer.bas, yer.son, kaynaklar[i]), { alan: i });
      parametreler.push(n);
    }
  });
  let t0: number;
  let t1: number;
  try {
    t0 = sinirOku(e.t0, 'Başlangıç');
    t1 = sinirOku(e.t1, 'Bitiş');
  } catch (h) {
    throw Object.assign(h as MatHata, { alan: 2 });
  }
  if (!(t1 > t0)) throw Object.assign(new MatHata('Aralığın sonu başından büyük olmalı.', 0, e.t1.length, e.t1), { alan: 2 });
  const degiskenler = [degisken, ...parametreler];
  const hesap = (a: Dugum, k: string) => {
    const d = derleAgac(a, { degiskenler }, k);
    return (p: Parametreler): F => {
      const g: Record<string, number> = { [degisken]: 0 };
      for (const q of parametreler) g[q] = p[q] ?? 1;
      return (t) => {
        g[degisken] = t;
        const v = d.hesapla(g);
        return typeof v === 'number' ? v : NaN;
      };
    };
  };
  const fonk = agaclar.map((a, i) => hesap(a, kaynaklar[i]));
  // Sonuç sayı mı (vektör yazılmasın)
  fonk.forEach((h, i) => {
    const v = derleAgac(agaclar[i], { degiskenler }, kaynaklar[i]).hesapla(Object.fromEntries(degiskenler.map((q) => [q, 0.5])));
    if (typeof v !== 'number') throw Object.assign(new MatHata('Sonuç sayı olmalı.', 0, kaynaklar[i].length, kaynaklar[i]), { alan: i });
    void h;
  });
  const turevler = agaclar.map((a, i) => {
    try {
      const t = turevAl(a, degisken);
      return { latex: latexYaz(t) as string | null, f: hesap(t, kaynaklar[i]) };
    } catch (h) {
      if (!(h instanceof TurevYok)) throw h;
      return { latex: null, f: (p: Parametreler): F => ((u: F) => (t: number) => sayisalTurev(u, t))(fonk[i](p)) };
    }
  });
  const latex = agaclar.map((a) => latexYaz(a));
  if (e.tur === 'param')
    return {
      ad,
      tur: 'param',
      degisken,
      latex,
      turevLatex: turevler.map((t) => t.latex),
      parametreler,
      t0,
      t1,
      bagla(p) {
        const [X, Y] = fonk.map((h) => h(p));
        const [DX, DY] = turevler.map((t) => t.f(p));
        return (t) => ({ x: X(t), y: Y(t), vx: DX(t), vy: DY(t) });
      },
    };
  return {
    ad,
    tur: 'kutup',
    degisken,
    latex,
    turevLatex: turevler.map((t) => t.latex),
    parametreler,
    t0,
    t1,
    bagla(p) {
      const r = fonk[0](p);
      const dr = turevler[0].f(p);
      // x = r cos θ, y = r sin θ;  x′ = r′ cos θ − r sin θ,  y′ = r′ sin θ + r cos θ
      return (t) => {
        const R = r(t);
        const D = dr(t);
        const c = Math.cos(t);
        const s = Math.sin(t);
        return { x: R * c, y: R * s, vx: D * c - R * s, vy: D * s + R * c };
      };
    },
    r: (p) => fonk[0](p),
  };
}

/**
 * Parametrik eğriyi çizgi parçalarına örnekler ([[x, y, x, y…], …]). Uyarlamalı: aralığın ortası
 * kirişten yarım pikselden fazla saparsa ikiye böl. Tanımsız yerde ya da kapanmayan sıçramada kopar.
 */
export function egriOrnekle(n: (t: number) => { x: number; y: number }, t0: number, t1: number, g: Gorunum, butce = 12000): number[][] {
  const sx = g.w / (g.x1 - g.x0);
  const sy = g.h / (g.y1 - g.y0);
  const N = 120;
  const parcalar: number[][] = [];
  let cizgi: number[] | null = null;
  const ok = (a: { x: number; y: number }) => Number.isFinite(a.x) && Number.isFinite(a.y);
  const kir = () => {
    if (cizgi && cizgi.length >= 4) parcalar.push(cizgi);
    cizgi = null;
  };
  const nokta = (a: { x: number; y: number }) => (cizgi ??= []).push(a.x, a.y);
  const bol = (a: number, pa: { x: number; y: number }, b: number, pb: { x: number; y: number }, d: number) => {
    const m = (a + b) / 2;
    const pm = n(m);
    butce--;
    const hepsi = ok(pa) && ok(pb) && ok(pm);
    if (hepsi && d >= 1 && Math.hypot((pm.x - (pa.x + pb.x) / 2) * sx, (pm.y - (pa.y + pb.y) / 2) * sy) < 0.5) return nokta(pb);
    if (d < 14 && butce > 0) {
      bol(a, pa, m, pm, d + 1);
      bol(m, pm, b, pb, d + 1);
      return;
    }
    if (!ok(pb)) return kir();
    if (!hepsi || Math.hypot((pb.x - pa.x) * sx, (pb.y - pa.y) * sy) > Math.max(20, 0.05 * g.h)) kir();
    nokta(pb);
  };
  let ta = t0;
  let pa = n(ta);
  if (ok(pa)) nokta(pa);
  for (let i = 1; i <= N; i++) {
    const tb = t0 + ((t1 - t0) * i) / N;
    const pb = n(tb);
    bol(ta, pa, tb, pb, 0);
    ta = tb;
    pa = pb;
  }
  kir();
  return parcalar;
}

// ---------------------------------------------------------------------------------------------
//  Uyarlamalı örnekleme
// ---------------------------------------------------------------------------------------------

export interface Gorunum {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  /** Çizim alanının piksel boyu */
  w: number;
  h: number;
}

/**
 * y = f(x) eğrisini çizgi parçaları (polyline) olarak örnekler: [[x, y, x, y, …], […]].
 * Başta ~4 pikselde bir nokta alınır. Bir aralığın ortasındaki değer, uçları birleştiren doğrudan
 * yarım pikselden fazla sapıyorsa aralık ikiye bölünür (eğrinin hızlı değiştiği yerde sık nokta).
 * Tanımsız noktada (NaN, ∞) ya da en küçük aralıkta bile kapanmayan bir sıçramada çizgi kopar:
 * 1/x ya da tan x'in iki kolu dikey bir çizgiyle birleşmez.
 */
export function ornekle(f: F, g: Gorunum, butce = 8000): number[][] {
  const sy = g.h / (g.y1 - g.y0);
  const N = Math.max(8, Math.ceil(g.w / 4));
  const dx = (g.x1 - g.x0) / N;
  const EN_DERIN = 14;
  const SICRAMA = Math.max(2, g.h * 0.004); // en küçük aralıkta bundan büyük değişim = kopma
  const parcalar: number[][] = [];
  let cizgi: number[] | null = null;
  const kir = () => {
    if (cizgi && cizgi.length >= 4) parcalar.push(cizgi);
    cizgi = null;
  };
  const nokta = (x: number, y: number) => {
    if (!cizgi) cizgi = [];
    cizgi.push(x, y);
  };
  const ok = Number.isFinite;

  const bol = (a: number, fa: number, b: number, fb: number, d: number) => {
    const m = (a + b) / 2;
    const fm = f(m);
    butce--;
    if (!ok(fa) || !ok(fb) || !ok(fm)) {
      if (d < EN_DERIN && butce > 0) {
        bol(a, fa, m, fm, d + 1);
        bol(m, fm, b, fb, d + 1);
        return;
      }
      if (ok(fb) && !ok(fm)) {
        kir();
        nokta(b, fb);
      } else if (!ok(fb)) kir();
      else nokta(b, fb);
      return;
    }
    const sapma = Math.abs(fm - (fa + fb) / 2) * sy;
    if (sapma < 0.5 && d >= 1) {
      nokta(b, fb);
      return;
    }
    if (d < EN_DERIN && butce > 0) {
      bol(a, fa, m, fm, d + 1);
      bol(m, fm, b, fb, d + 1);
      return;
    }
    // En küçük aralıkta hâlâ büyük fark: sıçrama (ya da bütçe bitti)
    if (Math.abs(fb - fa) * sy > SICRAMA && butce > 0) {
      kir();
      nokta(b, fb);
    } else nokta(b, fb);
  };

  let xa = g.x0;
  let fa = f(xa);
  if (ok(fa)) nokta(xa, fa);
  for (let i = 1; i <= N; i++) {
    const xb = g.x0 + i * dx;
    const fb = f(xb);
    bol(xa, fa, xb, fb, 0);
    xa = xb;
    fa = fb;
  }
  kir();
  return parcalar;
}

// ---------------------------------------------------------------------------------------------
//  Kökler, ekstremumlar, büküm noktaları, kesişimler
// ---------------------------------------------------------------------------------------------

export type IsaretTur = 'kok' | 'max' | 'min' | 'bukum' | 'kesisim';
export interface Isaret {
  tur: IsaretTur;
  x: number;
  y: number;
  /** Kesişimde iki fonksiyon */
  fonksiyonlar?: [FAd, FAd];
}

/** [a, b]'de işaret değiştiren g'nin kökü, ikiye bölmeyle. */
function ikiyeBol(g: F, a: number, b: number, ga: number): number {
  for (let i = 0; i < 80; i++) {
    const m = (a + b) / 2;
    if (m === a || m === b) break;
    const gm = g(m);
    if (gm === 0) return m;
    if (Math.sign(gm) === Math.sign(ga)) {
      a = m;
      ga = gm;
    } else b = m;
  }
  return (a + b) / 2;
}

/** x'te f sürekli mi (iki yanı tanımlı ve sıçrama yok)? Ölçü: ekranda birkaç piksel. */
function surekli(f: F, x: number, g: Gorunum): boolean {
  const d = (g.x1 - g.x0) * 1e-7;
  const a = f(x - d);
  const b = f(x + d);
  return Number.isFinite(a) && Number.isFinite(b) && (Math.abs(b - a) * g.h) / (g.y1 - g.y0) < 2;
}

/** g'nin görünür aralıktaki işaret değiştirdiği yerler (sürekli olanlar). */
function isaretDegisimleri(g: F, gor: Gorunum, f: F, N = 900): { x: number; once: number }[] {
  const sonuc: { x: number; once: number }[] = [];
  const kay = (gor.x1 - gor.x0) * 1.234e-6; // ızgara tam köke/tekil noktaya düşmesin
  const dx = (gor.x1 - gor.x0) / N;
  let xa = gor.x0 + kay;
  let ga = g(xa);
  for (let i = 1; i <= N; i++) {
    const xb = gor.x0 + kay + i * dx;
    const gb = g(xb);
    if (Number.isFinite(ga) && Number.isFinite(gb) && ga !== 0 && Math.sign(ga) !== Math.sign(gb)) {
      const r = gb === 0 ? xb : ikiyeBol(g, xa, xb, ga);
      if (surekli(f, r, gor)) sonuc.push({ x: r, once: ga });
    }
    xa = xb;
    ga = gb;
    if (sonuc.length > 60) break;
  }
  return sonuc;
}

/**
 * Görünür aralıktaki işaretler. f′ ve f″ formülden (varsa); kökler f'nin, ekstremumlar f′'nün,
 * büküm noktaları f″'nün işaret değiştirdiği yerler. Sıçrama ve tanımsız noktalar elenir
 * (1/x'in 0'daki işaret değişimi kök değil).
 */
export function isaretler(f: F, d1: F, d2: F, gor: Gorunum, istek: { kok?: boolean; ekstremum?: boolean; bukum?: boolean } = {}): Isaret[] {
  const out: Isaret[] = [];
  const olcek = (gor.y1 - gor.y0) || 1;
  const ekstremum = istek.ekstremum || istek.kok ? isaretDegisimleri(d1, gor, f) : [];
  if (istek.kok) {
    for (const k of isaretDegisimleri(f, gor, f)) out.push({ tur: 'kok', x: k.x, y: 0 });
    // Değmeli kök (x² 0'da): işaret değişmez ama ekstremumda değer 0
    for (const e of ekstremum) {
      const y = f(e.x);
      if (Math.abs(y) <= 1e-9 * olcek && !out.some((o) => Math.abs(o.x - e.x) < 1e-9 * (gor.x1 - gor.x0)))
        out.push({ tur: 'kok', x: e.x, y: 0 });
    }
  }
  if (istek.ekstremum) for (const e of ekstremum) out.push({ tur: e.once > 0 ? 'max' : 'min', x: e.x, y: f(e.x) });
  if (istek.bukum) for (const b of isaretDegisimleri(d2, gor, f)) out.push({ tur: 'bukum', x: b.x, y: f(b.x) });
  // Sıfırın yanındaki 1e-27 gibi kalıntılar 0 yazılsın
  const tol = 1e-12 * (gor.x1 - gor.x0);
  for (const i of out) {
    if (Math.abs(i.x) < tol) i.x = 0;
    if (Math.abs(i.y) < 1e-12 * olcek) i.y = 0;
  }
  return out.filter((i) => Number.isFinite(i.y));
}

/** İki fonksiyonun kesişimleri: f − g'nin kökleri (ikisi de orada sürekli). */
export function kesisimler(f: F, g: F, gor: Gorunum): { x: number; y: number }[] {
  const fark: F = (x) => f(x) - g(x);
  return isaretDegisimleri(fark, gor, f)
    .filter((k) => surekli(g, k.x, gor))
    .map((k) => ({ x: k.x, y: f(k.x) }));
}

// ---------------------------------------------------------------------------------------------
//  Limit ve ε–δ
// ---------------------------------------------------------------------------------------------

export type LimitSonuc = { tur: 'sayi'; L: number } | { tur: 'arti-sonsuz' } | { tur: 'eksi-sonsuz' } | { tur: 'yok' };

export interface TekYan {
  /** x a'ya yaklaşırken alınan noktalar ve değerler (tablo için) */
  tablo: { x: number; y: number }[];
  sonuc: LimitSonuc;
}

export interface LimitBilgi {
  a: number;
  sol?: TekYan;
  sag?: TekYan;
  sonuc: LimitSonuc;
  /** 'var': limit var; 'farkli': soldan ve sağdan farklı; 'sonsuz'; 'yok' (salınıyor ya da tanımsız) */
  durum: 'var' | 'farkli' | 'sonsuz' | 'yok';
  /** f(a) (a sonluysa) */
  fa: number;
  /** a sonluysa: sürekli, delik (f(a) tanımsız ama limit var), kaldırılabilir (f(a) ≠ L), sıçrama, sonsuz */
  sureklilik?: 'surekli' | 'delik' | 'kaldirilabilir' | 'sicrama' | 'sonsuz' | 'yok';
}

/** Bir yandan yaklaşan değerlerden limiti tahmin eder. */
function tekYanSonuc(ys: number[]): LimitSonuc {
  const son = ys.slice(-4);
  // Sonsuza gidiyor: son değerler çok büyük ve aynı işaretli, büyüklüğü artıyor
  if (son.every((y) => y === Infinity || y > 1e7) && Math.abs(son[3]) >= Math.abs(son[0])) return { tur: 'arti-sonsuz' };
  if (son.every((y) => y === -Infinity || y < -1e7) && Math.abs(son[3]) >= Math.abs(son[0])) return { tur: 'eksi-sonsuz' };
  // Yakınsama: ardışık farkların en küçüğü yeterince küçükse. Yuvarlama hatası başlayınca (1 − cos x
  // gibi çok yakın iki sayının farkı 0'a çöker) farklar yeniden büyür; oradan sonrasına bakılmaz.
  let enIyi = -1;
  let enAz = Infinity;
  for (let k = 1; k < ys.length - 1; k++) {
    const d = Math.abs(ys[k + 1] - ys[k]);
    if (!Number.isFinite(d)) continue;
    if (enIyi >= 0 && enAz <= 1e-6 * Math.max(1, Math.abs(ys[enIyi])) && d > 10 * enAz) break;
    if (d < enAz) [enAz, enIyi] = [d, k + 1];
  }
  if (enIyi < 0) return { tur: 'yok' };
  const L = ys[enIyi];
  if (enAz <= 1e-5 * Math.max(1, Math.abs(L))) return { tur: 'sayi', L: Math.abs(L) < 1e-12 ? 0 : L };
  return { tur: 'yok' };
}

const ayniSonuc = (a: LimitSonuc, b: LimitSonuc) =>
  a.tur === b.tur && (a.tur !== 'sayi' || Math.abs(a.L - (b as { L: number }).L) <= 1e-6 * Math.max(1, Math.abs(a.L)));

/**
 * x → a limiti (a sayı, +∞ ya da −∞). Sonlu a'da x = a ∓ 10⁻ᵏ (k = 1…12) noktalarında, sonsuzda
 * x = ±10ᵏ'de değer alınır; değerlerin nereye yerleştiğine bakılır. Sayısal bir tahmin: değerlerin
 * oturduğu yer limit diye yazılır.
 */
export function limitBul(f: F, a: number): LimitBilgi {
  if (!Number.isFinite(a)) {
    const s = Math.sign(a);
    const tablo = Array.from({ length: 12 }, (_, k) => {
      const x = s * 10 ** (k + 1);
      return { x, y: f(x) };
    });
    const yan: TekYan = { tablo, sonuc: tekYanSonuc(tablo.map((t) => t.y)) };
    const sonuc = yan.sonuc;
    return {
      a,
      [s > 0 ? 'sol' : 'sag']: yan,
      sonuc,
      durum: sonuc.tur === 'sayi' ? 'var' : sonuc.tur === 'yok' ? 'yok' : 'sonsuz',
      fa: NaN,
    };
  }
  const olc = Math.max(1, Math.abs(a));
  const yan = (s: number): TekYan => {
    const tablo = Array.from({ length: 12 }, (_, k) => {
      const x = a + s * olc * 10 ** -(k + 1);
      return { x, y: f(x) };
    });
    return { tablo, sonuc: tekYanSonuc(tablo.map((t) => t.y)) };
  };
  const sol = yan(-1);
  const sag = yan(1);
  const fa = f(a);
  let sonuc: LimitSonuc = { tur: 'yok' };
  let durum: LimitBilgi['durum'] = 'yok';
  if (ayniSonuc(sol.sonuc, sag.sonuc) && sol.sonuc.tur !== 'yok') {
    sonuc = sol.sonuc.tur === 'sayi' ? { tur: 'sayi', L: (sol.sonuc.L + (sag.sonuc as { L: number }).L) / 2 } : sol.sonuc;
    durum = sonuc.tur === 'sayi' ? 'var' : 'sonsuz';
  } else if (sol.sonuc.tur !== 'yok' && sag.sonuc.tur !== 'yok') durum = 'farkli';
  let sureklilik: LimitBilgi['sureklilik'] = 'yok';
  if (durum === 'var' && sonuc.tur === 'sayi') {
    if (!Number.isFinite(fa)) sureklilik = 'delik';
    else sureklilik = Math.abs(fa - sonuc.L) <= 1e-6 * Math.max(1, Math.abs(sonuc.L)) ? 'surekli' : 'kaldirilabilir';
  } else if (durum === 'farkli') sureklilik = sol.sonuc.tur === 'sayi' && sag.sonuc.tur === 'sayi' ? 'sicrama' : 'sonsuz';
  else if (durum === 'sonsuz') sureklilik = 'sonsuz';
  return { a, sol, sag, sonuc, durum, fa, sureklilik };
}

/**
 * ε–δ: |f(x) − L| < ε her 0 < |x − a| < δ için sağlanan en büyük δ (en fazla D).
 * a etrafında hem sık (logaritmik) hem düzgün aralıklı noktalara bakılır; bandın dışına çıkan en
 * yakın nokta bulunur, sonra ikiye bölmeyle sınır inceltilir. Sonsuzda (a = ±∞) aynı soru M ile:
 * x > M (ya da x < −M) için |f(x) − L| < ε sağlanan en küçük M.
 */
export function deltaBul(f: F, a: number, L: number, eps: number, D: number): { delta: number; sinirda: boolean } {
  const kotu = (x: number) => {
    const y = f(x);
    return Number.isFinite(y) ? Math.abs(y - L) >= eps : false; // tanımsız nokta tanım kümesinde değil
  };
  if (!Number.isFinite(a)) {
    // M'yi ara: x = s·t, t ∈ [D/1000, 1e9] (D: görünür genişlik)
    const s = Math.sign(a);
    const ts: number[] = [];
    for (let i = 0; i <= 600; i++) ts.push((D / 1000) * 10 ** ((i / 600) * Math.log10(1e12 / D)));
    let enUzak = -1;
    for (let i = ts.length - 1; i >= 0; i--)
      if (kotu(s * ts[i])) {
        enUzak = i;
        break;
      }
    if (enUzak < 0) return { delta: ts[0], sinirda: true };
    if (enUzak === ts.length - 1) return { delta: Infinity, sinirda: false };
    let lo = ts[enUzak];
    let hi = ts[enUzak + 1];
    for (let i = 0; i < 50; i++) {
      const m = (lo + hi) / 2;
      if (kotu(s * m)) lo = m;
      else hi = m;
    }
    return { delta: hi, sinirda: false };
  }
  const ds: number[] = [];
  for (let i = 0; i <= 1500; i++) ds.push(D * 10 ** (-12 + (12 * i) / 1500));
  for (let i = 1; i <= 2000; i++) ds.push((D * i) / 2000);
  ds.sort((u, v) => u - v);
  let delta = D;
  let sinirda = true;
  for (const s of [-1, 1]) {
    let onceki = 0;
    for (const d0 of ds) {
      // Öbür yandan bulunan δ'ya kadar bak; δ'nın kendisi de denenir (sınır iki örnek arasında kalmasın)
      const d = Math.min(d0, delta * (1 - 1e-12));
      if (d <= onceki) {
        if (d0 >= delta) break;
        continue; // iki dizide aynı nokta (0.1·D gibi)
      }
      if (kotu(a + s * d)) {
        let lo = onceki;
        let hi = d;
        for (let i = 0; i < 50; i++) {
          const m = (lo + hi) / 2;
          if (kotu(a + s * m)) hi = m;
          else lo = m;
        }
        if (lo < delta) {
          delta = lo;
          sinirda = false;
        }
        break;
      }
      onceki = d;
      if (d0 >= delta) break;
    }
  }
  return { delta, sinirda };
}

// ---------------------------------------------------------------------------------------------
//  Taylor
// ---------------------------------------------------------------------------------------------

export interface TaylorBilgi {
  katsayilar: number[];
  /** Seri hesabı yoksa sayısal türevlerle en fazla 4. dereceye kadar. */
  sayisal?: string;
}

const binom = (n: number, k: number) => {
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return r;
};

/** f⁽ᵏ⁾(a) / k!, k = 0…n. Önce seri hesabı (tam kurallar), olmazsa merkezi farklar. */
export function taylor(fd: FDerli, p: Parametreler, a: number, n: number): TaylorBilgi {
  try {
    return { katsayilar: taylorKatsayilari(fd.agac, a, n, p) };
  } catch (e) {
    if (!(e instanceof SeriYok)) throw e;
    const f = fd.bagla(p);
    const h = 0.05 * Math.max(1, Math.abs(a));
    const m = Math.min(n, 4);
    const c: number[] = [];
    let fakt = 1;
    for (let k = 0; k <= n; k++) {
      if (k > 0) fakt *= k;
      if (k > m) {
        c.push(NaN);
        continue;
      }
      // k'inci merkezi fark: Σ (−1)ʲ C(k, j) f(a + (k/2 − j) h) / hᵏ
      let t = 0;
      for (let j = 0; j <= k; j++) t += (j % 2 ? -1 : 1) * binom(k, j) * f(a + (k / 2 - j) * h);
      c.push(t / h ** k / fakt);
    }
    return { katsayilar: c, sayisal: (e as Error).message };
  }
}

// ---------------------------------------------------------------------------------------------
//  İntegral: Riemann toplamları ve birikim
// ---------------------------------------------------------------------------------------------

export type Yontem = 'sol' | 'sag' | 'orta' | 'yamuk' | 'simpson';
export const YONTEMLER: { id: Yontem; ad: string }[] = [
  { id: 'sol', ad: 'Sol uç' },
  { id: 'sag', ad: 'Sağ uç' },
  { id: 'orta', ad: 'Orta nokta' },
  { id: 'yamuk', ad: 'Yamuk' },
  { id: 'simpson', ad: 'Simpson' },
];

export interface Parca {
  x0: number;
  x1: number;
  /** Dikdörtgende yükseklik; yamukta iki uç; Simpson'da üç nokta (x0, orta, x1) */
  y: number[];
}

/** [a, b]'yi n parçaya bölüp seçilen kuralla toplar. Simpson'da n çifte yuvarlanır (parça = iki aralık). */
export function riemannToplam(f: F, a: number, b: number, n: number, yontem: Yontem): { toplam: number; parcalar: Parca[]; n: number } {
  if (yontem === 'simpson' && n % 2) n++;
  const dx = (b - a) / n;
  const parcalar: Parca[] = [];
  let t = 0;
  if (yontem === 'simpson') {
    for (let i = 0; i < n; i += 2) {
      const x0 = a + i * dx;
      const y = [f(x0), f(x0 + dx), f(x0 + 2 * dx)];
      t += (dx / 3) * (y[0] + 4 * y[1] + y[2]);
      parcalar.push({ x0, x1: x0 + 2 * dx, y });
    }
  } else {
    for (let i = 0; i < n; i++) {
      const x0 = a + i * dx;
      const x1 = x0 + dx;
      if (yontem === 'yamuk') {
        const y = [f(x0), f(x1)];
        t += ((y[0] + y[1]) / 2) * dx;
        parcalar.push({ x0, x1, y });
      } else {
        const y = f(yontem === 'sol' ? x0 : yontem === 'sag' ? x1 : x0 + dx / 2);
        t += y * dx;
        parcalar.push({ x0, x1, y: [y] });
      }
    }
  }
  return { toplam: t, parcalar, n };
}

/** Kesin değer (uyarlamalı Gauss–Kronrod). Aralıkta tanımsız nokta varsa ya da yakınsamıyorsa NaN. */
export function kesinIntegral(f: F, a: number, b: number): { deger: number; hata: number; guvenilir: boolean } {
  const butce = butceAc(2e5);
  const s = integral1(f, a, b, { butce });
  const guvenilir = Number.isFinite(s.deger) && !butce.asildi && s.hata <= 1e-6 * Math.max(1, Math.abs(s.deger));
  return { ...s, guvenilir };
}

// 8 noktalı Gauss–Legendre (birikim fonksiyonunda her ızgara aralığı için)
const GL8: [number, number][] = [
  [-0.9602898564975363, 0.1012285362903763],
  [-0.7966664774136267, 0.2223810344533745],
  [-0.525532409916329, 0.3137066458778873],
  [-0.1834346424956498, 0.3626837833783620],
  [0.1834346424956498, 0.3626837833783620],
  [0.525532409916329, 0.3137066458778873],
  [0.7966664774136267, 0.2223810344533745],
  [0.9602898564975363, 0.1012285362903763],
];
const gl8 = (f: F, a: number, b: number) => {
  const m = (a + b) / 2;
  const r = (b - a) / 2;
  let t = 0;
  for (const [x, w] of GL8) t += w * f(m + r * x);
  return t * r;
};

/**
 * Birikim fonksiyonu F(x) = ∫ₐˣ f(t) dt, ızgaranın her noktasında. a'dan iki yana doğru aralık
 * aralık toplanır; tanımsız bir noktadan geçince F orada ve ötesinde tanımsız kalır.
 */
export function birikim(f: F, a: number, xs: number[]): number[] {
  const F = xs.map(() => NaN);
  // a'ya en yakın ızgara noktasından başla: önce a'dan o noktaya
  let i0 = 0;
  for (let i = 1; i < xs.length; i++) if (Math.abs(xs[i] - a) < Math.abs(xs[i0] - a)) i0 = i;
  F[i0] = gl8(f, a, xs[i0]);
  for (let i = i0 + 1; i < xs.length; i++) F[i] = F[i - 1] + gl8(f, xs[i - 1], xs[i]);
  for (let i = i0 - 1; i >= 0; i--) F[i] = F[i + 1] - gl8(f, xs[i], xs[i + 1]);
  // NaN bir kez çıktıysa a'dan uzaklaştıkça kalsın (toplama zaten taşıyor)
  return F;
}

// ---------------------------------------------------------------------------------------------
//  Hazır örnekler
// ---------------------------------------------------------------------------------------------

export type Mod = 'ciz' | 'limit' | 'turev' | 'taylor' | 'integral';
export const MODLAR: { id: Mod; ad: string }[] = [
  { id: 'ciz', ad: 'Çiz' },
  { id: 'limit', ad: 'Limit' },
  { id: 'turev', ad: 'Türev' },
  { id: 'taylor', ad: 'Taylor' },
  { id: 'integral', ad: 'İntegral' },
];

export interface FOrnek {
  id: string;
  ad: string;
  fonksiyonlar: Partial<Record<FAd, string>>;
  /** y = f(x) yerine eğri olan kutular */
  egriler?: Partial<Record<FAd, EgriTanim>>;
  /** Eğri örneklerinde görünüm: y aralığı da verilir (eşit ölçek için) */
  y?: [number, number];
  parametreler?: Parametreler;
  /** Görünüm: x aralığı (y kendiliğinden sığdırılır) */
  x?: [number, number];
  /** Modlarda başlangıç noktaları */
  limitA?: number;
  turevX?: number;
  taylorA?: number;
  integral?: [number, number];
}

export const FORNEKLER: FOrnek[] = [
  { id: 'sonumlu', ad: 'Sönümlü salınım a·e^(−bx)·cos(ωx)', fonksiyonlar: { f: 'a*e^(-b*x)*cos(ω*x)' }, parametreler: { a: 1, b: 0.3, ω: 3 }, x: [-1, 12], integral: [0, 6] },
  { id: 'sinc', ad: 'sin(x)/x', fonksiyonlar: { f: 'sin(x)/x' }, x: [-15, 15], limitA: 0, taylorA: 0 },
  { id: 'x2ex', ad: 'x²·e^(−x)', fonksiyonlar: { f: 'x^2*e^(-x)' }, x: [-1.5, 10], turevX: 2, integral: [0, 8] },
  { id: 'ters', ad: '1/x', fonksiyonlar: { f: '1/x' }, x: [-5, 5], limitA: 0, integral: [1, 3] },
  { id: 'mutlak', ad: '|x|', fonksiyonlar: { f: 'abs(x)' }, x: [-4, 4], limitA: 0, turevX: 0.5 },
  { id: 'xsin', ad: 'x·sin(1/x)', fonksiyonlar: { f: 'x*sin(1/x)' }, x: [-0.6, 0.6], limitA: 0 },
  { id: 'gauss', ad: 'e^(−x²)', fonksiyonlar: { f: 'e^(-x^2)' }, x: [-4, 4], taylorA: 0, integral: [-1, 1] },
  { id: 'tan', ad: 'tan x', fonksiyonlar: { f: 'tan(x)' }, x: [-5, 5], limitA: 1.5707963267948966, taylorA: 0 },
  { id: 'isaret', ad: 'İşaret fonksiyonu sign(x)', fonksiyonlar: { f: 'sign(x)' }, x: [-3, 3], limitA: 0 },
  { id: 'kubik', ad: 'x³ − 3x', fonksiyonlar: { f: 'x^3 - 3x' }, x: [-3, 3], turevX: 1.5, integral: [-1, 2] },
  { id: 'sin', ad: 'sin x', fonksiyonlar: { f: 'sin(x)' }, x: [-10, 10], taylorA: 0, turevX: 1, integral: [0, 3.141592653589793] },
  { id: 'exp', ad: 'eˣ', fonksiyonlar: { f: 'e^x' }, x: [-4, 3], taylorA: 0 },
  { id: 'lorentz', ad: '1/(1 + x²)', fonksiyonlar: { f: '1/(1 + x^2)' }, x: [-3, 3], taylorA: 0, integral: [-1, 1] },
  { id: 'bileske', ad: 'Bileşke: f, g = f(x)², h = f(2x)', fonksiyonlar: { f: 'sin(x)', g: 'f(x)^2', h: 'f(2x)' }, x: [-7, 7] },
  // Parametrik ve kutupsal eğriler
  { id: 'cember', ad: 'Çember (parametrik)', fonksiyonlar: {}, egriler: { f: { tur: 'param', x: 'cos(t)', y: 'sin(t)', t0: '0', t1: '2*pi' } }, x: [-2.4, 2.4], y: [-1.5, 1.5] },
  { id: 'elips', ad: 'Elips x = a cos t, y = b sin t', fonksiyonlar: {}, egriler: { f: { tur: 'param', x: 'a*cos(t)', y: 'b*sin(t)', t0: '0', t1: '2*pi' } }, parametreler: { a: 2, b: 1 }, x: [-3.5, 3.5], y: [-2.2, 2.2] },
  { id: 'lissajous', ad: 'Lissajous sin(at + δ), sin(bt)', fonksiyonlar: {}, egriler: { f: { tur: 'param', x: 'sin(a*t + δ)', y: 'sin(b*t)', t0: '0', t1: '2*pi' } }, parametreler: { a: 3, b: 2, δ: 1.5708 }, x: [-2, 2], y: [-1.3, 1.3] },
  { id: 'sikloid', ad: 'Sikloid: yuvarlanan tekerlekteki nokta', fonksiyonlar: {}, egriler: { f: { tur: 'param', x: 't - sin(t)', y: '1 - cos(t)', t0: '0', t1: '4*pi' } }, x: [-1, 14], y: [-1, 3.5] },
  { id: 'kardiyoit', ad: 'Kardiyoit r = 1 + cos θ', fonksiyonlar: {}, egriler: { f: { tur: 'kutup', x: '1 + cos(θ)', t0: '0', t1: '2*pi' } }, x: [-1.6, 2.8], y: [-1.5, 1.5] },
  { id: 'gul', ad: 'Gül eğrisi r = cos(kθ)', fonksiyonlar: {}, egriler: { f: { tur: 'kutup', x: 'cos(k*θ)', t0: '0', t1: '2*pi' } }, parametreler: { k: 4 }, x: [-1.8, 1.8], y: [-1.2, 1.2] },
  { id: 'arsimet', ad: 'Arşimet sarmalı r = aθ', fonksiyonlar: {}, egriler: { f: { tur: 'kutup', x: 'a*θ', t0: '0', t1: '6*pi' } }, parametreler: { a: 0.2 }, x: [-6, 6], y: [-4, 4] },
];

export const ornekBul = (id: string) => FORNEKLER.find((o) => o.id === id);
