// Sembolik türev: ifade ağacından türevin formülünü çıkarır ve sadeleştirir.
//
//   const d = turevAl(ayristir('x^2 * sin(x)'));   // ağaç
//   latexYaz(d)   → '2\,x\,\sin\left(x\right) + x^{2}\,\cos\left(x\right)'
//   metinYaz(d)   → '2*x*sin(x) + x^2*cos(x)'
//
// Nasıl çalışıyor:
// 1. Ağaç önce sade bir "normal biçime" (N) çevrilir. Orada sadece beş tür var: sayı, ad, toplam,
//    çarpım, üs ve fonksiyon çağrısı. Çıkarma "−1 çarpı", bölme "üssü −1" olur:
//        a − b  →  a + (−1)·b          a / b  →  a · b^(−1)          sqrt(u) → u^(1/2)
//    Böylece türev kuralları dört satıra iniyor (toplam, çarpım, üs, zincir kuralı).
// 2. Her yeni toplam ve çarpım kurulurken sadeleşir: sayılar birleşir (kesir olarak, 1/3 0.333…
//    olmasın diye), 0 ve 1'ler atılır, aynı terimler toplanır (2x + 3x = 5x), aynı tabanın üsleri
//    toplanır (x · x² = x³).
// 3. Sonuç tekrar ifade ağacına çevrilir: eksi katsayılı terimler çıkarma, eksi üsler kesrin
//    paydası, 1/2 üssü karekök olur. Ağaç olduğu için latexYaz ile yazılır, derleAgac ile hesaplanır.
//
// Tanımadığımız fonksiyonda (Γ, agm, min, max…) TurevYok fırlar; çağıran sayısal türeve düşer.
import type { Dugum } from './agac.ts';

// ---------------------------------------------------------------- Kesirler
// Katsayılar mümkünse tam kesir (p/q) olarak tutulur; çok büyürse ondalığa (q = 0) düşer.
export interface Kesir {
  p: number;
  /** Payda. 0 ise kesir değil, p düz ondalık sayı. */
  q: number;
}
const ebob = (a: number, b: number): number => {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
};
const guvenli = (x: number) => Number.isSafeInteger(x);
function kesir(p: number, q = 1): Kesir {
  if (q === 0 || !guvenli(p) || !guvenli(q)) return { p: q === 0 ? p : p / q, q: 0 };
  if (q < 0) [p, q] = [-p, -q];
  const g = ebob(p, q) || 1;
  return { p: p / g, q: q / g };
}
const ondalik = (x: number): Kesir => ({ p: x, q: 0 });
export const kesirDeger = (k: Kesir) => (k.q === 0 ? k.p : k.p / k.q);
const kTopla = (a: Kesir, b: Kesir): Kesir =>
  a.q && b.q ? kesir(a.p * b.q + b.p * a.q, a.q * b.q) : ondalik(kesirDeger(a) + kesirDeger(b));
const kCarp = (a: Kesir, b: Kesir): Kesir => (a.q && b.q ? kesir(a.p * b.p, a.q * b.q) : ondalik(kesirDeger(a) * kesirDeger(b)));
const kTamMi = (k: Kesir) => (k.q ? k.q === 1 : Number.isInteger(k.p));
const kSifir = (k: Kesir) => k.p === 0;
const kBir = (k: Kesir) => kesirDeger(k) === 1;

/** "0.25" → 1/4. Sonlu ondalık yazımlar tam kesre çevrilir, "1e-30" gibi uçlar ondalık kalır. */
function metindenKesir(metin: string, deger: number): Kesir {
  const m = metin.match(/^(\d*)\.?(\d*)$/);
  if (m && m[2].length <= 12 && metin.length <= 15) {
    const q = 10 ** m[2].length;
    return kesir(Math.round(deger * q), q);
  }
  return Number.isInteger(deger) && guvenli(deger) ? kesir(deger) : ondalik(deger);
}

// ---------------------------------------------------------------- Normal biçim
export type N =
  | { t: 'n'; v: Kesir }
  | { t: 'a'; ad: string }
  | { t: '+'; s: N[] }
  | { t: '*'; s: N[] }
  | { t: '^'; b: N; e: N }
  | { t: 'f'; ad: string; s: N[] };

/** Türevi alınamayan bir şey geldi (tanınmayan fonksiyon, vektör). */
export class TurevYok extends Error {
  neden: string;
  constructor(neden: string) {
    super(`Bunun formülle türevini alamıyorum: ${neden}.`);
    this.name = 'TurevYok';
    this.neden = neden;
  }
}

const S = (v: Kesir | number): N => ({ t: 'n', v: typeof v === 'number' ? kesir(v) : v });
const SIFIR = S(0);
const BIR = S(1);
const EKSI_BIR = S(-1);
const YARIM = S(kesir(1, 2));
const sayiMi = (n: N): n is { t: 'n'; v: Kesir } => n.t === 'n';
const sayiEsit = (n: N, x: number) => sayiMi(n) && kesirDeger(n.v) === x;

// Kanonik anahtar: aynı ifade aynı anahtarı versin (x·y ile y·x dahil). Toplanacak terimleri ve
// birleşecek tabanları bununla tanıyoruz.
const ANAHTAR = new WeakMap<N, string>();
export function anahtar(n: N): string {
  let k = ANAHTAR.get(n);
  if (k !== undefined) return k;
  switch (n.t) {
    case 'n':
      k = n.v.q ? `${n.v.p}/${n.v.q}` : `#${n.v.p}`;
      break;
    case 'a':
      k = n.ad;
      break;
    case '+':
      k = `(+ ${n.s.map(anahtar).sort().join(' ')})`;
      break;
    case '*':
      k = `(* ${n.s.map(anahtar).sort().join(' ')})`;
      break;
    case '^':
      k = `(^ ${anahtar(n.b)} ${anahtar(n.e)})`;
      break;
    case 'f':
      k = `(${n.ad} ${n.s.map(anahtar).join(' ')})`;
      break;
  }
  ANAHTAR.set(n, k);
  return k;
}

/** İfade x'e bağlı mı? */
export function icerir(n: N, x: string): boolean {
  switch (n.t) {
    case 'n':
      return false;
    case 'a':
      return n.ad === x;
    case '^':
      return icerir(n.b, x) || icerir(n.e, x);
    default:
      return n.s.some((c) => icerir(c, x));
  }
}

/** Düğüm sayısı (türev çok büyürse durmak için). */
export function boyut(n: N): number {
  switch (n.t) {
    case 'n':
    case 'a':
      return 1;
    case '^':
      return 1 + boyut(n.b) + boyut(n.e);
    default:
      return 1 + n.s.reduce((t, c) => t + boyut(c), 0);
  }
}

// ---------------------------------------------------------------- Sadeleştiren kurucular

/** Katsayı ve geri kalan: 6x² → [6, x²] */
function katsayiAyir(n: N): [Kesir, N] {
  if (sayiMi(n)) return [n.v, BIR];
  if (n.t === '*' && sayiMi(n.s[0])) return [n.s[0].v, n.s.length === 2 ? n.s[1] : { t: '*', s: n.s.slice(1) }];
  return [kesir(1), n];
}

/** Toplam: iç içe toplamları açar, sayıları ve benzer terimleri birleştirir. */
export function topla(...terimler: N[]): N {
  const duz: N[] = [];
  const ac = (n: N) => (n.t === '+' ? n.s.forEach(ac) : duz.push(n));
  terimler.forEach(ac);
  let sabit = kesir(0);
  const gruplar = new Map<string, { k: Kesir; n: N }>();
  for (const t of duz) {
    if (sayiMi(t)) {
      sabit = kTopla(sabit, t.v);
      continue;
    }
    const [k, n] = katsayiAyir(t);
    const a = anahtar(n);
    const g = gruplar.get(a);
    if (g) g.k = kTopla(g.k, k);
    else gruplar.set(a, { k, n });
  }
  const s: N[] = [];
  for (const { k, n } of gruplar.values()) if (!kSifir(k)) s.push(carp(S(k), n));
  if (!kSifir(sabit)) s.push(S(sabit));
  if (!s.length) return SIFIR;
  return s.length === 1 ? s[0] : { t: '+', s };
}

// Çarpanların sırası: sayı, adlar, sonra fonksiyonlar ve geri kalanı (2·a·x·sin(x) gibi okunsun).
function sira(n: N): string {
  const b = n.t === '^' ? n.b : n;
  const grup = b.t === 'n' ? 0 : b.t === 'a' ? (b.ad === 'x' ? 2 : 1) : b.t === 'f' ? 4 : 3;
  return grup + anahtar(b);
}

/** Çarpım: iç içe çarpımları açar, sayıları çarpar, aynı tabanın üslerini toplar. */
export function carp(...carpanlar: N[]): N {
  const duz: N[] = [];
  const ac = (n: N) => (n.t === '*' ? n.s.forEach(ac) : duz.push(n));
  carpanlar.forEach(ac);
  let k = kesir(1);
  const gruplar = new Map<string, { b: N; e: N[] }>();
  for (const c of duz) {
    if (sayiMi(c)) {
      k = kCarp(k, c.v);
      continue;
    }
    const [b, e] = c.t === '^' ? [c.b, c.e] : [c, BIR];
    const a = anahtar(b);
    const g = gruplar.get(a);
    if (g) g.e.push(e);
    else gruplar.set(a, { b, e: [e] });
  }
  if (kSifir(k)) return SIFIR;
  let s: N[] = [];
  let yeniden = false;
  for (const [a, { b, e }] of gruplar) {
    const u = us(b, e.length === 1 ? e[0] : topla(...e));
    // Üs alınınca taban değiştiyse (|x|² → x²) çarpanlar yeniden gruplanmalı (x · x⁻² = x⁻¹)
    if (sayiMi(u) || u.t === '*' || anahtar(u.t === '^' ? u.b : u) !== a) yeniden = true;
    s.push(u);
  }
  if (yeniden) return carp(S(k), ...s);
  s = s.filter((c) => !sayiEsit(c, 1)).sort((a, b) => (sira(a) < sira(b) ? -1 : sira(a) > sira(b) ? 1 : 0));
  if (!kBir(k)) s.unshift(S(k));
  if (!s.length) return BIR;
  return s.length === 1 ? s[0] : { t: '*', s };
}

/** Kesrin tam kuvveti, taşarsa ondalık. */
function kUs(k: Kesir, n: number): Kesir {
  let r = kesir(1);
  let t = k;
  for (let i = Math.abs(n); i > 0; i >>= 1) {
    if (i & 1) r = kCarp(r, t);
    t = kCarp(t, t);
  }
  return n < 0 ? (r.q ? kesir(r.q, r.p) : ondalik(1 / r.p)) : r;
}

/** Üs: b^e. x^0 = 1, x^1 = x, (x^a)^n = x^(an) (n tam sayıyken), (ab)^n = a^n b^n, e^u = exp(u). */
export function us(b: N, e: N): N {
  if (sayiMi(e)) {
    if (kSifir(e.v)) return BIR;
    if (kBir(e.v)) return b;
  }
  if (sayiMi(b)) {
    if (kBir(b.v)) return BIR;
    if (kSifir(b.v) && sayiMi(e) && kesirDeger(e.v) > 0) return SIFIR;
    if (sayiMi(e) && kTamMi(e.v) && Math.abs(kesirDeger(e.v)) <= 64 && b.v.q) {
      const r = kUs(b.v, kesirDeger(e.v));
      if (r.q) return S(r);
    }
    // Tam kare kesrin karekökü: (9/4)^(1/2) = 3/2
    if (sayiMi(e) && kesirDeger(e.v) === 0.5 && b.v.q && b.v.p > 0) {
      const p = Math.round(Math.sqrt(b.v.p));
      const q = Math.round(Math.sqrt(b.v.q));
      if (p * p === b.v.p && q * q === b.v.q) return S(kesir(p, q));
    }
  }
  if (b.t === 'a' && b.ad === 'e') return fn('exp', [e]);
  if (sayiMi(e) && kTamMi(e.v)) {
    if (b.t === '^') return us(b.b, carp(b.e, e));
    if (b.t === '*') return carp(...b.s.map((c) => us(c, e)));
  }
  if (b.t === 'f' && b.ad === 'exp') return fn('exp', [carp(b.s[0], e)]);
  // |u|^(çift sayı) = u^(çift sayı)
  if (b.t === 'f' && b.ad === 'abs' && sayiMi(e) && kTamMi(e.v) && kesirDeger(e.v) % 2 === 0) return us(b.s[0], e);
  return { t: '^', b, e };
}

const ESIT_SIFIR = new Set(['sin', 'tan', 'sinh', 'tanh', 'asin', 'atan', 'asinh', 'atanh', 'cbrt']);
const ESIT_BIR = new Set(['cos', 'cosh', 'exp', 'sec']);

/** Fonksiyon çağrısı; bilinen kesin değerler hesaplanır (sin 0 = 0, ln 1 = 0, ln e = 1…). */
export function fn(ad: string, s: N[]): N {
  const [u] = s;
  if (s.length === 1 && sayiMi(u)) {
    const v = kesirDeger(u.v);
    if (v === 0 && ESIT_SIFIR.has(ad)) return SIFIR;
    if (v === 0 && ESIT_BIR.has(ad)) return BIR;
    if (v === 1 && ad === 'ln') return SIFIR;
    if (ad === 'abs') return S(u.v.q ? kesir(Math.abs(u.v.p), u.v.q) : ondalik(Math.abs(u.v.p)));
    if (ad === 'sign') return S(Math.sign(v));
  }
  if (ad === 'ln' && u.t === 'a' && u.ad === 'e') return BIR;
  if (ad === 'ln' && u.t === 'f' && u.ad === 'exp') return u.s[0];
  if (ad === 'exp' && sayiMi(u) && kSifir(u.v)) return BIR;
  return { t: 'f', ad, s };
}

// ---------------------------------------------------------------- Ağaç → normal biçim

/** İfade ağacını normal biçime çevirir. */
export function normalle(d: Dugum): N {
  switch (d.tur) {
    case 'sayi':
      return S(metindenKesir(d.metin, d.deger));
    case 'ad':
      return { t: 'a', ad: d.ad };
    case 'tekli':
      return d.islec === '-' ? carp(EKSI_BIR, normalle(d.arg)) : normalle(d.arg);
    case 'faktoriyel':
      return fn('!', [normalle(d.arg)]);
    case 'ikili': {
      const a = normalle(d.sol);
      const b = normalle(d.sag);
      switch (d.islec) {
        case '+':
          return topla(a, b);
        case '-':
          return topla(a, carp(EKSI_BIR, b));
        case '*':
          return carp(a, b);
        case '/':
          return carp(a, us(b, EKSI_BIR));
        case '^':
          return us(a, b);
      }
    }
    case 'cagri': {
      const s = d.argumanlar.map(normalle);
      if (d.ad === 'sqrt' && s.length === 1) return us(s[0], YARIM);
      // log(u, b) = ln(u) / ln(b)
      if (d.ad === 'log' && s.length === 2) return carp(fn('ln', [s[0]]), us(fn('ln', [s[1]]), EKSI_BIR));
      return fn(d.ad, s);
    }
    case 'liste':
      throw new TurevYok('vektör ya da matris');
  }
}

// ---------------------------------------------------------------- Türev kuralları

/** u' çarpanının önündeki dış türevler (zincir kuralı): f(u)' = f'(u) · u'. */
function disTurev(ad: string, u: N, s: N[]): N {
  const kare = us(u, S(2));
  const f = (a: string) => fn(a, [u]);
  switch (ad) {
    case 'sin':
      return f('cos');
    case 'cos':
      return carp(EKSI_BIR, f('sin'));
    case 'tan':
      return us(f('cos'), S(-2));
    case 'cot':
      return carp(EKSI_BIR, us(f('sin'), S(-2)));
    case 'sec':
      return carp(f('sin'), us(f('cos'), S(-2)));
    case 'csc':
      return carp(EKSI_BIR, f('cos'), us(f('sin'), S(-2)));
    case 'asin':
      return us(topla(BIR, carp(EKSI_BIR, kare)), S(kesir(-1, 2)));
    case 'acos':
      return carp(EKSI_BIR, us(topla(BIR, carp(EKSI_BIR, kare)), S(kesir(-1, 2))));
    case 'atan':
      return us(topla(BIR, kare), EKSI_BIR);
    case 'sinh':
      return f('cosh');
    case 'cosh':
      return f('sinh');
    case 'tanh':
      return us(f('cosh'), S(-2));
    case 'asinh':
      return us(topla(kare, BIR), S(kesir(-1, 2)));
    case 'acosh':
      return us(topla(kare, EKSI_BIR), S(kesir(-1, 2)));
    case 'atanh':
      return us(topla(BIR, carp(EKSI_BIR, kare)), EKSI_BIR);
    case 'exp':
      return f('exp');
    case 'ln':
      return us(u, EKSI_BIR);
    case 'log':
      return carp(us(u, EKSI_BIR), us(fn('ln', [S(10)]), EKSI_BIR));
    case 'cbrt':
      return carp(S(kesir(1, 3)), us(f('cbrt'), S(-2)));
    case 'abs':
      // |u|' = u/|u| (u ≠ 0'da; u = 0'da türev yok)
      return carp(u, us(f('abs'), EKSI_BIR));
    case 'sign':
    case 'floor':
    case 'ceil':
    case 'round':
      // Basamak fonksiyonları: sıçrama noktaları dışında düz, türev 0.
      return SIFIR;
  }
  void s;
  throw new TurevYok(ad === '!' ? 'faktöriyel' : ad === 'gamma' ? 'Γ (gama) fonksiyonu' : `'${ad}' fonksiyonu`);
}

/** Normal biçimde türev. */
export function turevN(n: N, x = 'x'): N {
  if (!icerir(n, x)) return SIFIR;
  switch (n.t) {
    case 'n':
      return SIFIR;
    case 'a':
      return n.ad === x ? BIR : SIFIR;
    case '+':
      // Toplamın türevi türevlerin toplamı
      return topla(...n.s.map((c) => turevN(c, x)));
    case '*':
      // Çarpım kuralı: (uvw)' = u'vw + uv'w + uvw'
      return topla(...n.s.map((c, i) => carp(turevN(c, x), ...n.s.filter((_, j) => j !== i))));
    case '^': {
      const { b, e } = n;
      // Kuvvet kuralı: (u^r)' = r u^(r−1) u'   (üs sabitse)
      if (!icerir(e, x)) return carp(e, us(b, topla(e, EKSI_BIR)), turevN(b, x));
      // Üstel: (a^u)' = a^u ln(a) u'   (taban sabitse)
      if (!icerir(b, x)) return carp(n, fn('ln', [b]), turevN(e, x));
      // İkisi de değişiyorsa: u^v = e^(v ln u) → (u^v)' = u^v (v' ln u + v u'/u)
      return carp(n, topla(carp(turevN(e, x), fn('ln', [b])), carp(e, turevN(b, x), us(b, EKSI_BIR))));
    }
    case 'f': {
      if (n.s.length !== 1) throw new TurevYok(`'${n.ad}' fonksiyonu`);
      const u = n.s[0];
      return carp(disTurev(n.ad, u, n.s), turevN(u, x));
    }
  }
}

// ---------------------------------------------------------------- Normal biçim → ağaç

const Y = { bas: 0, son: 0 };
const sayiD = (x: number): Dugum => {
  const metin = Number.isInteger(x) ? String(x) : String(+x.toPrecision(12));
  return { tur: 'sayi', deger: x, metin, ...Y };
};
const carpD = (a: Dugum, b: Dugum): Dugum => ({ tur: 'ikili', islec: '*', sol: a, sag: b, ortuk: b.tur !== 'sayi' || undefined, ...Y });
const zincir = (ds: Dugum[]): Dugum => ds.reduce((a, b) => carpD(a, b));

/** Terim eksi işaretli mi (toplamda çıkarma olarak yazmak için)? */
function eksiMi(n: N): boolean {
  if (sayiMi(n)) return kesirDeger(n.v) < 0;
  return n.t === '*' && sayiMi(n.s[0]) && kesirDeger(n.s[0].v) < 0;
}
const ters = (n: N): N => carp(EKSI_BIR, n);

/** Çarpımı pay / payda olarak yazar: 3 x^(−2) sin(x) → 3 sin(x) / x². */
function carpimD(k: Kesir, s: N[]): Dugum {
  const pay: Dugum[] = [];
  const payda: Dugum[] = [];
  const eksi = kesirDeger(k) < 0;
  const ka = k.q ? kesir(Math.abs(k.p), k.q) : ondalik(Math.abs(k.p));
  if (ka.q === 0) {
    if (ka.p !== 1) pay.push(sayiD(ka.p));
  } else {
    if (ka.p !== 1) pay.push(sayiD(ka.p));
    if (ka.q !== 1) payda.push(sayiD(ka.q));
  }
  for (const c of s) {
    if (c.t === '^' && sayiMi(c.e) && kesirDeger(c.e.v) < 0) {
      const e = c.e.v.q ? kesir(-c.e.v.p, c.e.v.q) : ondalik(-c.e.v.p);
      payda.push(agacYap(us(c.b, S(e))));
    } else pay.push(agacYap(c));
  }
  const p = pay.length ? zincir(pay) : sayiD(1);
  const sonuc: Dugum = payda.length ? { tur: 'ikili', islec: '/', sol: p, sag: zincir(payda), ...Y } : p;
  return eksi ? { tur: 'tekli', islec: '-', arg: sonuc, ...Y } : sonuc;
}

/** Normal biçimi ifade ağacına çevirir (latexYaz ve derleAgac bunu kullanır). */
export function agacYap(n: N): Dugum {
  switch (n.t) {
    case 'n': {
      const { p, q } = n.v;
      if (q === 0 || q === 1) return p < 0 ? { tur: 'tekli', islec: '-', arg: sayiD(-p), ...Y } : sayiD(p);
      return carpimD(n.v, []);
    }
    case 'a':
      return { tur: 'ad', ad: n.ad, ...Y };
    case '+': {
      // Sabit en sona, eksi terimler çıkarma olarak. İlk terim eksiyse ilk artı terim başa geçer
      // (−x² + 1 yerine 1 − x²).
      const s = [...n.s.filter((c) => !sayiMi(c)), ...n.s.filter(sayiMi)];
      const arti = s.findIndex((c) => !eksiMi(c));
      if (eksiMi(s[0]) && arti > 0) s.unshift(...s.splice(arti, 1));
      let d = agacYap(s[0]);
      for (const c of s.slice(1))
        d = eksiMi(c)
          ? { tur: 'ikili', islec: '-', sol: d, sag: agacYap(ters(c)), ...Y }
          : { tur: 'ikili', islec: '+', sol: d, sag: agacYap(c), ...Y };
      return d;
    }
    case '*': {
      const [k, geri] = katsayiAyir(n);
      return carpimD(k, geri.t === '*' ? geri.s : [geri]);
    }
    case '^': {
      if (sayiMi(n.e) && kesirDeger(n.e.v) < 0) return carpimD(kesir(1), [n]);
      if (sayiMi(n.e) && kesirDeger(n.e.v) === 0.5) return { tur: 'cagri', ad: 'sqrt', adYeri: Y, argumanlar: [agacYap(n.b)], ...Y };
      return { tur: 'ikili', islec: '^', sol: agacYap(n.b), sag: agacYap(n.e), ...Y };
    }
    case 'f':
      if (n.ad === '!') return { tur: 'faktoriyel', arg: agacYap(n.s[0]), ...Y };
      return { tur: 'cagri', ad: n.ad, adYeri: Y, argumanlar: n.s.map(agacYap), ...Y };
  }
}

// ---------------------------------------------------------------- Dış kullanım

/** Ağacın sadeleşmiş hali (normal biçime çevirip geri). */
export const sadelestir = (d: Dugum): Dugum => agacYap(normalle(d));

/** En fazla bu kadar düğümlük türev; daha büyüğü ekranda okunmaz ve yavaşlatır. */
export const TUREV_SINIR = 4000;

/**
 * Sembolik türev: d/dx. Sonuç sadeleşmiş bir ifade ağacı.
 * Tanınmayan fonksiyonda ya da türev çok büyürse TurevYok fırlar.
 */
export function turevAl(d: Dugum, x = 'x'): Dugum {
  const t = turevN(normalle(d), x);
  if (boyut(t) > TUREV_SINIR) throw new TurevYok('formül çok uzadı');
  return agacYap(t);
}

/** Ağaçta bir adın yerine başka bir ağaç koyar (f(g(x)) için: f'nin x'ine g'yi koymak). */
export function yerineKoy(d: Dugum, ad: string, yeni: Dugum): Dugum {
  switch (d.tur) {
    case 'ad':
      return d.ad === ad ? yeni : d;
    case 'sayi':
      return d;
    case 'tekli':
    case 'faktoriyel':
      return { ...d, arg: yerineKoy(d.arg, ad, yeni) };
    case 'ikili':
      return { ...d, sol: yerineKoy(d.sol, ad, yeni), sag: yerineKoy(d.sag, ad, yeni) };
    case 'cagri':
      return { ...d, argumanlar: d.argumanlar.map((a) => yerineKoy(a, ad, yeni)) };
    case 'liste':
      return { ...d, ogeler: d.ogeler.map((a) => yerineKoy(a, ad, yeni)) };
  }
}

// İşlem önceliği (metinYaz'da parantez gerekip gerekmediğine karar vermek için)
function guc(d: Dugum): number {
  if (d.tur === 'ikili') return d.islec === '+' || d.islec === '-' ? 1 : d.islec === '^' ? 4 : 2;
  if (d.tur === 'tekli') return 1.5;
  return 5;
}

/** Ağacı tekrar yazılabilir metne çevirir: motorun ayrıştırıcısı bunu aynen okur. */
export function metinYaz(d: Dugum): string {
  const p = (x: Dugum, enAz: number) => (guc(x) < enAz ? `(${metinYaz(x)})` : metinYaz(x));
  switch (d.tur) {
    case 'sayi':
      return d.metin;
    case 'ad':
      return d.ad;
    case 'tekli':
      return d.islec === '-' ? `-${p(d.arg, 2)}` : metinYaz(d.arg);
    case 'faktoriyel':
      return `${p(d.arg, 5)}!`;
    case 'ikili':
      switch (d.islec) {
        case '+':
          return `${metinYaz(d.sol)} + ${p(d.sag, 1.5)}`;
        case '-':
          return `${metinYaz(d.sol)} - ${p(d.sag, 2)}`;
        case '*':
          return `${p(d.sol, 2)}*${p(d.sag, 2.5)}`;
        case '/':
          return `${p(d.sol, 2)}/${p(d.sag, 4)}`;
        case '^':
          return `${p(d.sol, 5)}^${p(d.sag, 5)}`;
      }
    case 'cagri':
      return `${d.ad}(${d.argumanlar.map(metinYaz).join(', ')})`;
    case 'liste':
      return `[${d.ogeler.map(metinYaz).join(', ')}]`;
  }
}

