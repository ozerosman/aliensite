// Karmaşık sayılar: aritmetik, esas dallar, ifade ağacını karmaşık fonksiyona derleme ve karmaşık
// Taylor katsayıları.
//
// z = x + iy bir çift sayı: { re: x, im: y }. Gerçek sayılı motor (derle.ts) hiç değişmedi; bu dosya
// aynı ifade ağacını (agac.ts) ikinci bir yoldan, karmaşık sayılarla hesaplanacak şekilde çevirir.
//
// Esas dallar (principal branch): log, karekök ve sabit olmayan kuvvetler çok değerli. Her biri için
// bir dal seçiyoruz ve seçimin bozulduğu yeri (dal kesiği, branch cut) açıkça söylüyoruz:
//   log z  = ln|z| + i arg z,  arg z ∈ (−π, π]        kesik: negatif gerçek eksen (−∞, 0]
//   √z     = e^(log z / 2)       (gerçek kısmı ≥ 0)   kesik: (−∞, 0]
//   z^w    = e^(w log z)         (w tam sayı değilse) kesik: (−∞, 0]
//   asin, acos: kesik (−∞, −1] ∪ [1, ∞);  atan: kesik i ekseninde, |Im| ≥ 1;  asinh: i ekseninde,
//   |Im| ≥ 1;  acosh: (−∞, 1];  atanh: (−∞, −1] ∪ [1, ∞).
// Kesiğin üstünde değer kesiğin "üst" yanından alınır (arg = +π), alışılmış seçim bu.
import { ayristir, adlar, type Dugum } from './agac.ts';
import { MatHata, oner } from './hata.ts';
import { faktoriyel } from './fonksiyonlar.ts';

export interface K {
  re: number;
  im: number;
}

export const k = (re: number, im = 0): K => ({ re, im });
export const I: K = { re: 0, im: 1 };
const SIFIR: K = { re: 0, im: 0 };
const BIR: K = { re: 1, im: 0 };

// ---------------------------------------------------------------------------------------------
//  Aritmetik
// ---------------------------------------------------------------------------------------------

export const topla = (a: K, b: K): K => ({ re: a.re + b.re, im: a.im + b.im });
export const cikar = (a: K, b: K): K => ({ re: a.re - b.re, im: a.im - b.im });
export const carp = (a: K, b: K): K => ({ re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re });
export const olcekle = (a: K, s: number): K => ({ re: a.re * s, im: a.im * s });
export const eslenik = (a: K): K => ({ re: a.re, im: -a.im });
export const eksi = (a: K): K => ({ re: -a.re, im: -a.im });
/** |z| (taşmasın diye hypot) */
export const mutlak = (a: K): number => Math.hypot(a.re, a.im);
/** arg z ∈ (−π, π]. Negatif gerçek eksende −0 sanal kısım da +π versin (kesiğin üst yanı). */
export const arg = (a: K): number => (a.im === 0 && a.re < 0 ? Math.PI : Math.atan2(a.im, a.re));

/** Bölme: Smith yöntemi (paydanın büyük bileşenine bölerek; taşma ve yuvarlamayı azaltır). */
export function bol(a: K, b: K): K {
  if (b.im === 0) return { re: a.re / b.re, im: a.im / b.re };
  if (Math.abs(b.re) >= Math.abs(b.im)) {
    const r = b.im / b.re;
    const d = b.re + b.im * r;
    return { re: (a.re + a.im * r) / d, im: (a.im - a.re * r) / d };
  }
  const r = b.re / b.im;
  const d = b.re * r + b.im;
  return { re: (a.re * r + a.im) / d, im: (a.im * r - a.re) / d };
}
export const ters = (a: K): K => bol(BIR, a);

/** e^z = eˣ (cos y + i sin y) */
export function exp(a: K): K {
  const r = Math.exp(a.re);
  if (a.im === 0) return { re: r, im: 0 };
  return { re: r * Math.cos(a.im), im: r * Math.sin(a.im) };
}
/** Esas logaritma: ln|z| + i arg z */
export const log = (a: K): K => ({ re: Math.log(mutlak(a)), im: arg(a) });

/** Esas karekök (gerçek kısmı ≥ 0). Kesik payı kaybetmeyen formül. */
export function karekok(a: K): K {
  if (a.im === 0) return a.re >= 0 ? { re: Math.sqrt(a.re), im: 0 } : { re: 0, im: Math.sqrt(-a.re) };
  const m = mutlak(a);
  const t = Math.sqrt((m + Math.abs(a.re)) / 2);
  if (a.re >= 0) return { re: t, im: a.im / (2 * t) };
  return { re: Math.abs(a.im) / (2 * t), im: Math.sign(a.im) * t };
}

/** Tam sayı kuvvet: tekrar tekrar karesini alarak (0⁰ = 1; 0'ın negatif kuvveti ∞ olur). */
function tamKuvvet(a: K, n: number): K {
  let s = BIR;
  let t = a;
  for (let m = Math.abs(n); m > 0; m = Math.floor(m / 2)) {
    if (m % 2) s = carp(s, t);
    t = carp(t, t);
  }
  return n < 0 ? ters(s) : s;
}

/** zʷ. w tam sayıysa (ve büyük değilse) çarparak; değilse esas dal e^(w log z). */
export function kuvvet(a: K, w: K): K {
  if (w.im === 0 && Number.isInteger(w.re) && Math.abs(w.re) <= 1024) return tamKuvvet(a, w.re);
  if (a.re === 0 && a.im === 0) return w.re > 0 ? SIFIR : { re: NaN, im: NaN };
  if (w.im === 0 && w.re === 0.5) return karekok(a);
  return exp(carp(w, log(a)));
}

export function sin(a: K): K {
  return { re: Math.sin(a.re) * Math.cosh(a.im), im: Math.cos(a.re) * Math.sinh(a.im) };
}
export function cos(a: K): K {
  return { re: Math.cos(a.re) * Math.cosh(a.im), im: -Math.sin(a.re) * Math.sinh(a.im) };
}
export function sinh(a: K): K {
  return { re: Math.sinh(a.re) * Math.cos(a.im), im: Math.cosh(a.re) * Math.sin(a.im) };
}
export function cosh(a: K): K {
  return { re: Math.cosh(a.re) * Math.cos(a.im), im: Math.sinh(a.re) * Math.sin(a.im) };
}
/** tan z; |Im z| büyükken sin/cos taşmasın diye tanh yoluyla. */
export function tan(a: K): K {
  if (Math.abs(a.im) > 20) return { re: 0, im: Math.sign(a.im) };
  return bol(sin(a), cos(a));
}
export function tanh(a: K): K {
  if (Math.abs(a.re) > 20) return { re: Math.sign(a.re), im: 0 };
  return bol(sinh(a), cosh(a));
}

const iCarp = (a: K): K => ({ re: -a.im, im: a.re });
const iBol = (a: K): K => ({ re: a.im, im: -a.re });
const birEksiKare = (a: K) => cikar(BIR, carp(a, a));

/** asin z = −i log(iz + √(1 − z²)) */
export const asin = (a: K): K => iBol(log(topla(iCarp(a), karekok(birEksiKare(a)))));
/** acos z = π/2 − asin z */
export const acos = (a: K): K => cikar(k(Math.PI / 2), asin(a));
/** atan z = (i/2) [log(1 − iz) − log(1 + iz)] */
export const atan = (a: K): K => olcekle(iCarp(cikar(log(cikar(BIR, iCarp(a))), log(topla(BIR, iCarp(a))))), 0.5);
/** asinh z = log(z + √(z² + 1)) */
export const asinh = (a: K): K => log(topla(a, karekok(topla(carp(a, a), BIR))));
/** acosh z = log(z + √(z + 1) √(z − 1)) (kesik (−∞, 1]) */
export const acosh = (a: K): K => log(topla(a, carp(karekok(topla(a, BIR)), karekok(cikar(a, BIR)))));
/** atanh z = ½ [log(1 + z) − log(1 − z)] */
export const atanh = (a: K): K => olcekle(cikar(log(topla(BIR, a)), log(cikar(BIR, a))), 0.5);

// ---------------------------------------------------------------------------------------------
//  Fonksiyon tablosu
// ---------------------------------------------------------------------------------------------

export interface KFonksiyon {
  arg: number | [number, number];
  f: (...a: K[]) => K;
  /** Karmaşık türevi var mı (analitik mi). Re, Im, conj, abs, arg analitik değil. */
  analitik: boolean;
  aciklama: string;
}
const a1 = (f: (a: K) => K, aciklama: string, analitik = true): KFonksiyon => ({ arg: 1, f, analitik, aciklama });

export const KFONKSIYONLAR: Record<string, KFonksiyon> = {
  exp: a1(exp, 'e üzeri z'),
  ln: a1(log, 'esas logaritma: ln|z| + i arg z'),
  log: {
    arg: [1, 2],
    f: (a: K, b?: K) => (b === undefined ? log(a) : bol(log(a), log(b))),
    analitik: true,
    aciklama: 'log(z): esas logaritma (karmaşıkta e tabanında); log(z, b): b tabanında',
  },
  sqrt: a1(karekok, 'esas karekök (gerçek kısmı ≥ 0)'),
  sin: a1(sin, 'sinüs'),
  cos: a1(cos, 'kosinüs'),
  tan: a1(tan, 'tanjant'),
  cot: a1((a) => ters(tan(a)), 'kotanjant'),
  sec: a1((a) => ters(cos(a)), 'sekant'),
  csc: a1((a) => ters(sin(a)), 'kosekant'),
  sinh: a1(sinh, 'hiperbolik sinüs'),
  cosh: a1(cosh, 'hiperbolik kosinüs'),
  tanh: a1(tanh, 'hiperbolik tanjant'),
  asin: a1(asin, 'ters sinüs (esas dal)'),
  acos: a1(acos, 'ters kosinüs (esas dal)'),
  atan: a1(atan, 'ters tanjant (esas dal)'),
  asinh: a1(asinh, 'ters hiperbolik sinüs'),
  acosh: a1(acosh, 'ters hiperbolik kosinüs'),
  atanh: a1(atanh, 'ters hiperbolik tanjant'),
  Re: a1((a) => k(a.re), 'gerçek kısım', false),
  Im: a1((a) => k(a.im), 'sanal kısım', false),
  conj: a1(eslenik, 'eşlenik: x − iy', false),
  abs: a1((a) => k(mutlak(a)), 'mutlak değer |z|', false),
  arg: a1((a) => k(arg(a)), 'açı arg z, (−π, π]', false),
};

/** Karmaşık sabitler. `i` burada sabit: değişken ya da parametre olamaz. */
export const KSABITLER: Record<string, K> = {
  i: I,
  pi: k(Math.PI),
  π: k(Math.PI),
  e: k(Math.E),
  tau: k(2 * Math.PI),
  τ: k(2 * Math.PI),
};

// ---------------------------------------------------------------------------------------------
//  Derleme
// ---------------------------------------------------------------------------------------------

export type KDegerler = Record<string, K>;
export interface KDerlenmis {
  kaynak: string;
  agac: Dugum;
  /** Geçen değişkenler (sabitler hariç) */
  degiskenler: string[];
  /** Analitik olmayan bir fonksiyon (Re, Im, conj, abs, arg) geçiyor mu */
  analitik: boolean;
  hesapla(d: KDegerler): K;
}

const var_ = (o: object, ad: string) => Object.hasOwn(o, ad);
export const kFonksiyonMu = (ad: string) => var_(KFONKSIYONLAR, ad);

/** Ağaçta analitik olmayan fonksiyon (ya da faktöriyel) var mı. */
export function analitikMi(d: Dugum): boolean {
  switch (d.tur) {
    case 'cagri':
      return (!kFonksiyonMu(d.ad) || KFONKSIYONLAR[d.ad].analitik) && d.argumanlar.every(analitikMi);
    case 'tekli':
      return analitikMi(d.arg);
    case 'faktoriyel':
      return false;
    case 'ikili':
      return analitikMi(d.sol) && analitikMi(d.sag);
    case 'liste':
      return false;
    default:
      return true;
  }
}

/**
 * Metni karmaşık fonksiyona derler. `degiskenler` verilirse başka ad hatadır (yazım önerisiyle).
 * Fonksiyon çağrısı sadece KFONKSIYONLAR'daki adlarla; z(z+1) çarpmadır.
 */
export function kDerle(kaynak: string, degiskenler?: string[]): KDerlenmis {
  return kDerleAgac(ayristir(kaynak, kFonksiyonMu), degiskenler, kaynak);
}

export function kDerleAgac(agac: Dugum, degiskenler?: string[], kaynak = ''): KDerlenmis {
  const izinli = degiskenler ? new Set(degiskenler) : null;
  function hata(mesaj: string, d: { bas: number; son: number }): never {
    throw new MatHata(mesaj, d.bas, d.son, kaynak);
  }
  type Kap = (g: KDegerler) => K;

  function cevir(d: Dugum): Kap {
    switch (d.tur) {
      case 'sayi': {
        const v = k(d.deger);
        return () => v;
      }
      case 'ad': {
        if (kFonksiyonMu(d.ad)) hata(`'${d.ad}' bir fonksiyon; parantezle yaz: ${d.ad}(z).`, d);
        const degisken = izinli ? izinli.has(d.ad) : !var_(KSABITLER, d.ad);
        if (!degisken) {
          if (var_(KSABITLER, d.ad)) {
            const v = KSABITLER[d.ad];
            return () => v;
          }
          const o = oner(d.ad, [...izinli!, ...Object.keys(KSABITLER)]);
          hata(`Bilinmeyen ad '${d.ad}'.` + (o ? ` Bunu mu demek istedin: ${o}?` : ''), d);
        }
        const ad = d.ad;
        return (g) => {
          const v = var_(g, ad) ? g[ad] : undefined;
          if (v === undefined) hata(`'${ad}' için değer verilmedi.`, d);
          return v;
        };
      }
      case 'tekli': {
        const a = cevir(d.arg);
        return d.islec === '-' ? (g) => eksi(a(g)) : a;
      }
      case 'faktoriyel': {
        const a = cevir(d.arg);
        return (g) => {
          const v = a(g);
          return v.im === 0 ? k(faktoriyel(v.re)) : { re: NaN, im: NaN };
        };
      }
      case 'ikili': {
        const a = cevir(d.sol);
        const b = cevir(d.sag);
        switch (d.islec) {
          case '+':
            return (g) => topla(a(g), b(g));
          case '-':
            return (g) => cikar(a(g), b(g));
          case '*':
            return (g) => carp(a(g), b(g));
          case '/':
            return (g) => bol(a(g), b(g));
          case '^':
            return (g) => kuvvet(a(g), b(g));
        }
      }
      // eslint-disable-next-line no-fallthrough
      case 'cagri': {
        if (!kFonksiyonMu(d.ad)) {
          const o = oner(d.ad, Object.keys(KFONKSIYONLAR));
          hata(
            `'${d.ad}' karmaşık düzlemde yok.` + (o ? ` Bunu mu demek istedin: ${o}?` : ` Olanlar: ${Object.keys(KFONKSIYONLAR).join(', ')}.`),
            d.adYeri,
          );
        }
        const t = KFONKSIYONLAR[d.ad];
        const [enAz, enCok] = typeof t.arg === 'number' ? [t.arg, t.arg] : t.arg;
        const n = d.argumanlar.length;
        if (n < enAz || n > enCok) hata(`'${d.ad}' ${enAz === enCok ? enAz : `${enAz} ya da ${enCok}`} argüman alır, ${n} verildi.`, d);
        const args = d.argumanlar.map(cevir);
        if (n === 1) {
          const f = t.f as (a: K) => K;
          const a0 = args[0];
          return (g) => f(a0(g));
        }
        return (g) => t.f(...args.map((a) => a(g)));
      }
      case 'liste':
        return hata('Karmaşık düzlemde vektör yok; tek bir sayı yaz.', d);
    }
  }

  const kok = cevir(agac);
  const kullanilan = [...adlar(agac)].filter((a) => (izinli ? izinli.has(a) : !var_(KSABITLER, a)));
  return { kaynak, agac, degiskenler: kullanilan, analitik: analitikMi(agac), hesapla: kok };
}

/** Bir kerelik: kHesapla('e^(i*pi)') → { re: −1, im: ≈0 } */
export const kHesapla = (kaynak: string, degerler: KDegerler = {}) => kDerle(kaynak).hesapla(degerler);

/** Karmaşık türev, merkezi farkla (analitik fonksiyonda yön fark etmez). */
export function kTurev(f: (z: K) => K, z: K): K {
  const h = 1e-6 * Math.max(1, mutlak(z));
  const a = f({ re: z.re + h, im: z.im });
  const b = f({ re: z.re - h, im: z.im });
  return olcekle(cikar(a, b), 1 / (2 * h));
}

// ---------------------------------------------------------------------------------------------
//  Yazı
// ---------------------------------------------------------------------------------------------

/** Kısa sayı metni (−0 yok, gereksiz sıfır yok). */
function kisa(x: number, b: number): string {
  if (!Number.isFinite(x)) return Number.isNaN(x) ? 'NaN' : x > 0 ? '∞' : '−∞';
  if (x === 0) return '0';
  const a = Math.abs(x);
  const s = a >= 1e5 || a < 1e-4 ? x.toExponential(Math.max(0, b - 1)) : String(+x.toPrecision(b));
  return s.replace(/e\+?(-?)(\d+)$/, (_, e, n) => `·10^${e}${n}`).replace('-', '−');
}

/** a + bi biçiminde metin: "1.5 − 2i", "3i", "−1". */
export function kMetin(z: K, b = 4): string {
  const re = Math.abs(z.re) < 1e-12 * Math.max(1, Math.abs(z.im)) ? 0 : z.re;
  const im = Math.abs(z.im) < 1e-12 * Math.max(1, Math.abs(z.re)) ? 0 : z.im;
  if (!Number.isFinite(re) || !Number.isFinite(im)) return Number.isNaN(re) || Number.isNaN(im) ? 'tanımsız' : '∞';
  if (im === 0) return kisa(re, b);
  const ims = kisa(Math.abs(im), b) === '1' ? '' : kisa(Math.abs(im), b);
  if (re === 0) return (im < 0 ? '−' : '') + ims + 'i';
  return `${kisa(re, b)} ${im < 0 ? '−' : '+'} ${ims}i`;
}

/** Aynı şey KaTeX için. */
export function kTex(z: K, b = 4): string {
  return kMetin(z, b)
    .replace(/·10\^(−?\d+)/g, (_, n) => `\\cdot 10^{${n.replace('−', '-')}}`)
    .replace(/−/g, '-')
    .replace(/∞/g, '\\infty')
    .replace('tanımsız', '\\text{tanımsız}');
}

// ---------------------------------------------------------------------------------------------
//  Karmaşık Taylor katsayıları (seri.ts'in karmaşık hali)
// ---------------------------------------------------------------------------------------------
// f(a + t) = c₀ + c₁t + c₂t² + …   Burada a da cₖ'ler de karmaşık. Yöntem seri.ts ile aynı: z yerine
// [a, 1, 0, …] serisini koyup her işlemi kesik serilerle yapmak (toplama terim terim, çarpma Cauchy
// çarpımı, exp/log/sin… türev denkleminden çıkan yinelemeyle).

export type KSeri = K[];

export class KSeriYok extends Error {
  neden: string;
  constructor(neden: string) {
    super(neden);
    this.neden = neden;
    this.name = 'KSeriYok';
  }
}

const ksabit = (v: K, m: number): KSeri => [v, ...Array.from({ length: m - 1 }, () => SIFIR)];
const ktopla = (a: KSeri, b: KSeri, s = 1): KSeri => a.map((x, i) => ({ re: x.re + s * b[i].re, im: x.im + s * b[i].im }));
const kolcek = (a: KSeri, s: K): KSeri => a.map((x) => carp(x, s));

function kcarp(a: KSeri, b: KSeri): KSeri {
  const m = a.length;
  const r: KSeri = [];
  for (let n = 0; n < m; n++) {
    let re = 0;
    let im = 0;
    for (let j = 0; j <= n; j++) {
      re += a[j].re * b[n - j].re - a[j].im * b[n - j].im;
      im += a[j].re * b[n - j].im + a[j].im * b[n - j].re;
    }
    r.push({ re, im });
  }
  return r;
}

function ksifirSay(a: KSeri): number {
  const olc = Math.max(...a.map(mutlak));
  if (!(olc > 0)) return a.length;
  let z = 0;
  while (z < a.length && mutlak(a[z]) <= 1e-13 * olc) z++;
  return z;
}

const NAN: K = { re: NaN, im: NaN };
const nanSeri = (m: number): KSeri => Array.from({ length: m }, () => NAN);

function kbol(a: KSeri, b: KSeri): KSeri {
  const m = a.length;
  let z = 0;
  if (mutlak(b[0]) <= 1e-13 * Math.max(...b.map(mutlak))) {
    z = ksifirSay(b);
    if (z >= m || ksifirSay(a) < z) return nanSeri(m); // kutup
  }
  const A = a.slice(z);
  const B = b.slice(z);
  const q: KSeri = nanSeri(m);
  for (let n = 0; n < m - z; n++) {
    let t = A[n];
    for (let j = 0; j < n; j++) t = cikar(t, carp(q[j], B[n - j]));
    q[n] = bol(t, B[0]);
  }
  return q;
}

const kturev = (a: KSeri): KSeri => [...a.slice(1).map((x, i) => olcekle(x, i + 1)), SIFIR];
const kintegral = (a: KSeri, c0: K): KSeri => [c0, ...a.slice(0, -1).map((x, i) => olcekle(x, 1 / (i + 1)))];

function kexp(u: KSeri): KSeri {
  const m = u.length;
  const w: KSeri = [exp(u[0])];
  for (let n = 1; n < m; n++) {
    let t = SIFIR;
    for (let j = 1; j <= n; j++) t = topla(t, olcekle(carp(u[j], w[n - j]), j));
    w.push(olcekle(t, 1 / n));
  }
  return w;
}

function klog(u: KSeri): KSeri {
  const m = u.length;
  if (mutlak(u[0]) === 0) return nanSeri(m);
  const w: KSeri = [log(u[0])];
  for (let n = 1; n < m; n++) {
    let t = SIFIR;
    for (let j = 1; j < n; j++) t = topla(t, olcekle(carp(w[j], u[n - j]), j));
    w.push(bol(cikar(u[n], olcekle(t, 1 / n)), u[0]));
  }
  return w;
}

function ksinCos(u: KSeri, hiperbolik = false): [KSeri, KSeri] {
  const m = u.length;
  const s: KSeri = [hiperbolik ? sinh(u[0]) : sin(u[0])];
  const c: KSeri = [hiperbolik ? cosh(u[0]) : cos(u[0])];
  const isaret = hiperbolik ? 1 : -1;
  for (let n = 1; n < m; n++) {
    let ts = SIFIR;
    let tc = SIFIR;
    for (let j = 1; j <= n; j++) {
      ts = topla(ts, olcekle(carp(u[j], c[n - j]), j));
      tc = topla(tc, olcekle(carp(u[j], s[n - j]), j));
    }
    s.push(olcekle(ts, 1 / n));
    c.push(olcekle(tc, isaret / n));
  }
  return [s, c];
}

/** uʳ (r karmaşık sabit): u w' = r u' w ⇒ wₙ = (1/(n u₀)) Σⱼ (r j − (n − j)) uⱼ wₙ₋ⱼ */
function kkuvvet(u: KSeri, r: K): KSeri {
  const m = u.length;
  if (r.im === 0 && Number.isInteger(r.re) && r.re >= 0 && r.re <= 64) {
    let w = ksabit(BIR, m);
    let t = u;
    for (let i = r.re; i > 0; i = Math.floor(i / 2)) {
      if (i % 2) w = kcarp(w, t);
      t = kcarp(t, t);
    }
    return w;
  }
  if (r.im === 0 && Number.isInteger(r.re) && r.re < 0) return kbol(ksabit(BIR, m), kkuvvet(u, k(-r.re)));
  if (mutlak(u[0]) === 0) return nanSeri(m);
  const w: KSeri = [kuvvet(u[0], r)];
  for (let n = 1; n < m; n++) {
    let t = SIFIR;
    for (let j = 1; j <= n; j++) t = topla(t, carp(cikar(olcekle(r, j), k(n - j)), carp(u[j], w[n - j])));
    w.push(bol(t, olcekle(u[0], n)));
  }
  return w;
}

const kturevden = (w0: K, u: KSeri, g: KSeri) => kintegral(kcarp(g, kturev(u)), w0);

function kcagir(ad: string, a: KSeri[]): KSeri {
  const [u] = a;
  const m = u.length;
  const bir = ksabit(BIR, m);
  const kare = kcarp(u, u);
  const yarim = k(-0.5);
  switch (ad) {
    case 'exp':
      return kexp(u);
    case 'ln':
      return klog(u);
    case 'log':
      return a.length === 2 ? kbol(klog(u), klog(a[1])) : klog(u);
    case 'sqrt':
      return kkuvvet(u, k(0.5));
    case 'sin':
      return ksinCos(u)[0];
    case 'cos':
      return ksinCos(u)[1];
    case 'tan': {
      const [s, c] = ksinCos(u);
      return kbol(s, c);
    }
    case 'cot': {
      const [s, c] = ksinCos(u);
      return kbol(c, s);
    }
    case 'sec':
      return kbol(bir, ksinCos(u)[1]);
    case 'csc':
      return kbol(bir, ksinCos(u)[0]);
    case 'sinh':
      return ksinCos(u, true)[0];
    case 'cosh':
      return ksinCos(u, true)[1];
    case 'tanh': {
      const [s, c] = ksinCos(u, true);
      return kbol(s, c);
    }
    case 'asin':
      return kturevden(asin(u[0]), u, kkuvvet(ktopla(bir, kare, -1), yarim));
    case 'acos':
      return kturevden(acos(u[0]), u, kolcek(kkuvvet(ktopla(bir, kare, -1), yarim), k(-1)));
    case 'atan':
      return kturevden(atan(u[0]), u, kbol(bir, ktopla(bir, kare)));
    case 'asinh':
      return kturevden(asinh(u[0]), u, kkuvvet(ktopla(kare, bir), yarim));
    case 'acosh':
      return kturevden(acosh(u[0]), u, kbol(bir, kcarp(kkuvvet(ktopla(u, bir), k(0.5)), kkuvvet(ktopla(u, bir, -1), k(0.5)))));
    case 'atanh':
      return kturevden(atanh(u[0]), u, kbol(bir, ktopla(bir, kare, -1)));
  }
  throw new KSeriYok(
    ['Re', 'Im', 'conj', 'abs', 'arg'].includes(ad)
      ? `${ad} analitik değil (karmaşık türevi yok), kuvvet serisi olmaz.`
      : `'${ad}' için seri hesabı yok.`,
  );
}

/**
 * f'nin a etrafındaki karmaşık Taylor katsayıları c₀…cₙ. degerler: z dışındaki adların değerleri.
 * Kutupta katsayılar NaN olur.
 */
export function kTaylorKatsayilari(agac: Dugum, a: K, n: number, degerler: KDegerler = {}, z = 'z'): KSeri {
  const m = n + 1 + 8;
  const hesap = (d: Dugum): KSeri => {
    switch (d.tur) {
      case 'sayi':
        return ksabit(k(d.deger), m);
      case 'ad': {
        if (d.ad === z) return [a, BIR, ...Array.from({ length: m - 2 }, () => SIFIR)];
        const v = var_(degerler, d.ad) ? degerler[d.ad] : var_(KSABITLER, d.ad) ? KSABITLER[d.ad] : NAN;
        return ksabit(v, m);
      }
      case 'tekli':
        return d.islec === '-' ? kolcek(hesap(d.arg), k(-1)) : hesap(d.arg);
      case 'ikili': {
        const u = hesap(d.sol);
        const v = hesap(d.sag);
        switch (d.islec) {
          case '+':
            return ktopla(u, v);
          case '-':
            return ktopla(u, v, -1);
          case '*':
            return kcarp(u, v);
          case '/':
            return kbol(u, v);
          case '^':
            if (v.slice(1).every((c) => c.re === 0 && c.im === 0)) return kkuvvet(u, v[0]);
            return kexp(kcarp(v, klog(u)));
        }
      }
      // eslint-disable-next-line no-fallthrough
      case 'cagri':
        return kcagir(d.ad, d.argumanlar.map(hesap));
      case 'faktoriyel':
        throw new KSeriYok('Faktöriyel analitik bir fonksiyon değil.');
      case 'liste':
        throw new KSeriYok('Vektörün serisi yok.');
    }
  };
  return hesap(agac).slice(0, n + 1);
}

/** Σ cₖ (z − a)ᵏ, Horner yöntemiyle. */
export function kTaylorDeger(c: KSeri, a: K, z: K): K {
  const t = cikar(z, a);
  let s = SIFIR;
  for (let j = c.length - 1; j >= 0; j--) s = topla(carp(s, t), c[j]);
  return s;
}
