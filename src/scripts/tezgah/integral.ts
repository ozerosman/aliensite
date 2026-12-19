// İntegral tezgâhının saf hesap tarafı: DOM yok, Three.js yok; testler doğrudan bunu çağırır.
//
// Bir katlı integral = (katlılık, sistem, f, sıra, sınırlar). Sıra İÇTEN DIŞA yazılır:
// "dy dx" → ['y', 'x']: önce y üzerinden (içte), sonra x üzerinden (dışta) toplanır.
// Dıştaki değişkenin sınırları sayı; içtekilerin sınırları dıştakilere bağlı ifade olabilir:
//   x: 0 → 1,  y: 0 → sqrt(1 - x^2)      (çeyrek daire)
//
// Bütün integraller SAYISAL. Kesin değer iç içe uyarlamalı Gauss–Kronrod (7 ve 15 noktalı
// Gauss–Legendre ailesi) ile; Riemann toplamı her seviyede n eşit parçanın orta noktasıyla.
// Jakobiyen: eğri koordinatlarda küçük elemanın gerçek alanı/hacmi Δq₁Δq₂(Δq₃) değil,
// J · Δq₁Δq₂(Δq₃). J kartezyende 1, kutupsalda r, silindirikte s, küreselde r² sin θ.
import { derle, MatHata, type Derlenmis, type Degerler } from '../mat/index.ts';
import type { V3 } from './koordinat.ts';

export type Katlilik = 1 | 2 | 3;
export type ISistem = 'kartezyen' | 'kutupsal' | 'silindirik' | 'kuresel';

/** Her katlılıkta seçilebilen sistemler. */
export const SISTEMLER_K: Record<Katlilik, ISistem[]> = {
  1: ['kartezyen'],
  2: ['kartezyen', 'kutupsal'],
  3: ['kartezyen', 'silindirik', 'kuresel'],
};

/** Sistemin kendi değişkenleri (standart sırayla). */
export function sistemAdlari(k: Katlilik, S: ISistem): string[] {
  if (k === 1) return ['x'];
  if (k === 2) return S === 'kutupsal' ? ['r', 'θ'] : ['x', 'y'];
  if (S === 'silindirik') return ['s', 'φ', 'z'];
  if (S === 'kuresel') return ['r', 'θ', 'φ'];
  return ['x', 'y', 'z'];
}

/** f'de kullanılabilen bütün adlar: hangi sistem seçilirse seçilsin kartezyen adlar da var. */
export function fAdlari(k: Katlilik): string[] {
  if (k === 1) return ['x'];
  if (k === 2) return ['x', 'y', 'r', 'θ'];
  return ['x', 'y', 'z', 's', 'r', 'θ', 'φ'];
}

/** θ yerine theta, φ yerine phi de yazılabilsin. */
export const ESLER: Record<string, string> = { phi: 'φ', varphi: 'φ', ϕ: 'φ', theta: 'θ', vartheta: 'θ', ϑ: 'θ' };

/** Değişkenin LaTeX adı. */
export const texAd = (ad: string) => (ad === 'θ' ? '\\theta' : ad === 'φ' ? '\\varphi' : ad);

/** Jakobiyen: koordinat elemanı Δq'ların çarpımının kaç katı gerçek alan/hacim. */
export function jakobiyen(S: ISistem, q: ArrayLike<number>): number {
  if (S === 'kutupsal' || S === 'silindirik') return q[0];
  if (S === 'kuresel') return q[0] * q[0] * Math.sin(q[1]);
  return 1;
}
export const JAKOBIYEN_TEX: Record<ISistem, string> = { kartezyen: '1', kutupsal: 'r', silindirik: 's', kuresel: 'r^2\\sin\\theta' };

/**
 * Ölçek çarpanları: q_i'yi dq_i kadar artırınca noktanın aldığı yol h_i dq_i. Elemanın kenarları
 * bunlar; Jakobiyen (dik sistemlerde) çarpımları.
 */
export function olcekler(k: Katlilik, S: ISistem, q: ArrayLike<number>): number[] {
  if (k === 1) return [1];
  if (S === 'kutupsal') return [1, q[0]];
  if (S === 'silindirik') return [1, q[0], 1];
  if (S === 'kuresel') return [1, q[0], q[0] * Math.sin(q[1])];
  return k === 2 ? [1, 1] : [1, 1, 1];
}

/** Elemanın kenarlarının LaTeX adı (standart sırada). */
export function kenarTex(k: Katlilik, S: ISistem): string[] {
  if (k === 1) return ['dx'];
  if (S === 'kutupsal') return ['dr', 'r\\,d\\theta'];
  if (S === 'silindirik') return ['ds', 's\\,d\\varphi', 'dz'];
  if (S === 'kuresel') return ['dr', 'r\\,d\\theta', 'r\\sin\\theta\\,d\\varphi'];
  return k === 2 ? ['dx', 'dy'] : ['dx', 'dy', 'dz'];
}

/** Sistemin koordinatlarından kartezyen nokta (2B'de z = 0, 1B'de y = z = 0). */
export function kartezyeneI(k: Katlilik, S: ISistem, q: ArrayLike<number>, c: V3 = [0, 0, 0]): V3 {
  if (k === 1) {
    c[0] = q[0];
    c[1] = 0;
    c[2] = 0;
  } else if (k === 2) {
    if (S === 'kutupsal') {
      c[0] = q[0] * Math.cos(q[1]);
      c[1] = q[0] * Math.sin(q[1]);
    } else {
      c[0] = q[0];
      c[1] = q[1];
    }
    c[2] = 0;
  } else if (S === 'silindirik') {
    c[0] = q[0] * Math.cos(q[1]);
    c[1] = q[0] * Math.sin(q[1]);
    c[2] = q[2];
  } else if (S === 'kuresel') {
    const st = Math.sin(q[1]);
    c[0] = q[0] * st * Math.cos(q[2]);
    c[1] = q[0] * st * Math.sin(q[2]);
    c[2] = q[0] * Math.cos(q[1]);
  } else {
    c[0] = q[0];
    c[1] = q[1];
    c[2] = q[2];
  }
  return c;
}

/** Bütün sıralar (içten dışa), ör. 2B kartezyen: [['y','x'], ['x','y']]. İlki "doğal" sıra. */
export function siralar(k: Katlilik, S: ISistem): string[][] {
  const a = sistemAdlari(k, S);
  if (k === 1) return [a];
  if (k === 2) return [[a[1], a[0]], [a[0], a[1]]];
  const [p, q, r] = a;
  return [
    [r, q, p],
    [q, r, p],
    [r, p, q],
    [p, r, q],
    [q, p, r],
    [p, q, r],
  ];
}

/** "dy\,dx" gibi diferansiyel yazılışı (içten dışa). */
export const diferansiyelTex = (sira: string[]) => sira.map((a) => `d${texAd(a)}`).join('\\,');

// ---------------------------------------------------------------------------------------------
//  Tanım ve derleme
// ---------------------------------------------------------------------------------------------

export interface IntegralTanim {
  katlilik: Katlilik;
  sistem: ISistem;
  /** İntegrali alınan fonksiyon; boşsa 1 (alan ya da hacim). */
  f: string;
  /** Değişken adları, içten dışa. */
  sira: string[];
  /** Değişken adına göre [alt, üst] sınır ifadeleri. */
  sinirlar: Record<string, [string, string]>;
}

/** Hatanın hangi kutuda olduğu: 'f' ya da değişken adı + 0 (alt) / 1 (üst), ör. 'y1'. */
export interface IHata {
  kutu: string;
  hata: MatHata;
}

export interface Kurulum {
  tanim: IntegralTanim;
  katlilik: Katlilik;
  sistem: ISistem;
  /** Sistemin değişkenleri, standart sırayla. q dizileri hep bu sırada. */
  adlar: string[];
  /** adlar içindeki indeksler, içten dışa: sira[0] en içteki değişken. */
  sira: number[];
  /** f(q) */
  f(q: ArrayLike<number>): number;
  /** Jakobiyen J(q) */
  J(q: ArrayLike<number>): number;
  /** seviye'nin (0 = en iç) sınırları; q'da daha dıştaki değişkenler dolu olmalı. */
  sinir(seviye: number, q: ArrayLike<number>): [number, number];
  /** Sınır ifadelerinin LaTeX'i, seviyeye göre [alt, üst]. */
  sinirTex: [string, string][];
  fTex: string;
  kartezyen(q: ArrayLike<number>, c?: V3): V3;
}

const sayiMi = (v: unknown): v is number => typeof v === 'number';

/** İfadede adın ilk geçtiği yer (hata işaretini oraya koymak için). */
function adYeri(kaynak: string, ad: string, esler: Record<string, string>): [number, number] {
  const adaylar = [ad, ...Object.keys(esler).filter((e) => esler[e] === ad)];
  for (const a of adaylar) {
    const m = new RegExp(`(^|[^A-Za-z0-9_θφ])(${a})(?![A-Za-z0-9_])`, 'u').exec(kaynak);
    if (m) return [m.index + m[1].length, m.index + m[1].length + a.length];
  }
  return [0, kaynak.length];
}

/**
 * Kutulardaki ifadeleri derler. Hata varsa kurulum yok, hatalar kutu kutu gelir (yeriyle).
 * sonluSinir: true ise ∞ sınır hata (tezgâhta çizebilmek için sınırlar sonlu olmalı).
 */
export function integralDerle(t: IntegralTanim, { sonluSinir = true } = {}): { kurulum?: Kurulum; hatalar: IHata[] } {
  const hatalar: IHata[] = [];
  const adlar = sistemAdlari(t.katlilik, t.sistem);
  const sira = t.sira.map((a) => adlar.indexOf(a));
  if (sira.length !== adlar.length || sira.some((i) => i < 0) || new Set(sira).size !== sira.length)
    throw new Error(`Geçersiz sıra: ${t.sira.join(' ')} (${adlar.join(', ')} olmalı)`);

  // f
  const fKaynak = t.f.trim() || '1';
  let fD: Derlenmis | null = null;
  try {
    fD = derle(fKaynak, { degiskenler: fAdlari(t.katlilik), esler: ESLER });
    const dene = fD.hesapla(Object.fromEntries(fAdlari(t.katlilik).map((a) => [a, 0.3])));
    if (!sayiMi(dene)) throw new MatHata('f bir sayı olmalı (vektör ya da matris değil).', 0, fKaynak.length, fKaynak);
  } catch (e) {
    if (!(e instanceof MatHata)) throw e;
    hatalar.push({ kutu: 'f', hata: e });
  }

  // Sınırlar: seviye i'nin sınırı sadece daha dıştaki (j > i) değişkenlere bağlı olabilir.
  const sinirD: (Derlenmis | null)[][] = [];
  const sinirTex: [string, string][] = [];
  for (let i = 0; i < sira.length; i++) {
    const ad = adlar[sira[i]];
    const izinli = sira.slice(i + 1).map((j) => adlar[j]);
    const satir: (Derlenmis | null)[] = [];
    const tex: [string, string] = ['', ''];
    for (const u of [0, 1] as const) {
      const kaynak = (t.sinirlar[ad]?.[u] ?? '').trim();
      const kutu = `${ad}${u}`;
      if (!kaynak) {
        hatalar.push({ kutu, hata: new MatHata(`${u ? 'Üst' : 'Alt'} sınırı yaz.`, 0, 1, '') });
        satir.push(null);
        continue;
      }
      try {
        const d = derle(kaynak, { degiskenler: adlar, esler: ESLER });
        const yasak = d.degiskenler.filter((v) => !izinli.includes(v));
        if (yasak.length) {
          const [b, s] = adYeri(kaynak, yasak[0], ESLER);
          const ne =
            izinli.length === 0
              ? `En dıştaki değişkenin (${ad}) sınırları sayı olmalı.`
              : `${ad}'nin sınırı sadece dıştaki değişkenlere bağlı olabilir: ${izinli.join(', ')}.`;
          throw new MatHata(`${ne} '${yasak[0]}' burada kullanılamaz; sırayı ya da sınırı değiştir.`, b, s, kaynak);
        }
        const dene = d.hesapla(Object.fromEntries(adlar.map((a) => [a, 0.4])));
        if (!sayiMi(dene)) throw new MatHata('Sınır bir sayı olmalı.', 0, kaynak.length, kaynak);
        if (sonluSinir && izinli.length === 0 && !Number.isFinite(dene))
          throw new MatHata('Tezgâhta sınırlar sonlu olmalı (bölgeyi çizebilmek için). ∞ yerine büyük bir sayı yaz.', 0, kaynak.length, kaynak);
        tex[u] = d.latex();
        satir.push(d);
      } catch (e) {
        if (!(e instanceof MatHata)) throw e;
        hatalar.push({ kutu, hata: e });
        satir.push(null);
      }
    }
    sinirD.push(satir);
    sinirTex.push(tex);
  }
  if (hatalar.length) return { hatalar };

  const fAd = fAdlari(t.katlilik);
  const fDeger: Degerler = {};
  const sDeger: Degerler = {};
  const c: V3 = [0, 0, 0];
  const S = t.sistem;
  const k = t.katlilik;
  const fH = fD!;
  const kurulum: Kurulum = {
    tanim: t,
    katlilik: k,
    sistem: S,
    adlar,
    sira,
    sinirTex,
    fTex: fH.latex(),
    kartezyen: (q, cc = [0, 0, 0]) => kartezyeneI(k, S, q, cc),
    J: (q) => jakobiyen(S, q),
    f(q) {
      kartezyeneI(k, S, q, c);
      // Önce kartezyenden bütün adlar, sonra sistemin kendi koordinatları (açı 0..2π dışında da olabilir).
      fDeger.x = c[0];
      if (k > 1) {
        fDeger.y = c[1];
        if (k === 2) {
          fDeger.r = Math.hypot(c[0], c[1]);
          fDeger['θ'] = Math.atan2(c[1], c[0]);
        } else {
          const s = Math.hypot(c[0], c[1]);
          fDeger.z = c[2];
          fDeger.s = s;
          fDeger.r = Math.hypot(s, c[2]);
          fDeger['φ'] = Math.atan2(c[1], c[0]);
          fDeger['θ'] = Math.atan2(s, c[2]);
        }
      }
      for (let i = 0; i < adlar.length; i++) if (fAd.includes(adlar[i])) fDeger[adlar[i]] = q[i];
      return fH.hesapla(fDeger) as number;
    },
    sinir(seviye, q) {
      for (let j = seviye + 1; j < sira.length; j++) sDeger[adlar[sira[j]]] = q[sira[j]];
      const [a, b] = sinirD[seviye];
      return [a!.hesapla(sDeger) as number, b!.hesapla(sDeger) as number];
    },
  };
  return { kurulum, hatalar: [] };
}

// ---------------------------------------------------------------------------------------------
//  Tek katlı uyarlamalı Gauss–Kronrod
// ---------------------------------------------------------------------------------------------

// 15 noktalı Kronrod düğümleri (pozitif yarı) ve ağırlıkları; içindeki 7 noktalı Gauss–Legendre
// ağırlıkları (tek indeksli düğümler). İki tahmin arasındaki fark hatanın ölçüsü.
const XK = [0.991455371120812639, 0.949107912342758525, 0.864864423359769073, 0.741531185599394440, 0.586087235467691130, 0.405845151377397167, 0.207784955007898468, 0];
const WK = [0.022935322010529225, 0.063092092629978553, 0.104790010322250184, 0.140653259715525919, 0.169004726639267903, 0.190350578064785410, 0.204432940075298892, 0.209482141084727828];
const WG = [0.129484966168869693, 0.279705391489276668, 0.381830050505118945, 0.417959183673469388];

/** Değerlendirme bütçesi: iç içe integraller patlamasın diye bütün seviyeler aynı sayacı paylaşır. */
export interface Butce {
  kalan: number;
  asildi: boolean;
}
export const butceAc = (n = 4e6): Butce => ({ kalan: n, asildi: false });

function gk15(g: (x: number) => number, a: number, b: number, butce: Butce): [number, number] {
  const m = (a + b) / 2;
  const h = (b - a) / 2;
  const fm = g(m);
  let k = WK[7] * fm;
  let gs = WG[3] * fm;
  for (let i = 0; i < 7; i++) {
    const d = h * XK[i];
    const t = g(m - d) + g(m + d);
    k += WK[i] * t;
    if (i % 2 === 1) gs += WG[(i - 1) / 2] * t;
  }
  butce.kalan -= 15;
  return [k * h, Math.abs((k - gs) * h)];
}

export interface Sonuc1 {
  deger: number;
  hata: number;
}

/**
 * [a, b] üzerinde ∫ g. Hatası en büyük aralığı ikiye bölerek ilerler (bütünsel uyarlama).
 * a ya da b sonsuz olabilir: o zaman değişken değiştirilir (x = t/(1−t) gibi), sonsuz aralık
 * sonlu bir aralığa sıkışır.
 */
export function integral1(
  g: (x: number) => number,
  a: number,
  b: number,
  { gTol = 1e-10, mTol = 1e-13, enCok = 400, butce = butceAc() }: { gTol?: number; mTol?: number; enCok?: number; butce?: Butce } = {},
): Sonuc1 {
  if (a === b) return { deger: 0, hata: 0 };
  if (Number.isNaN(a) || Number.isNaN(b)) return { deger: NaN, hata: NaN };
  if (a > b) {
    const s = integral1(g, b, a, { gTol, mTol, enCok, butce });
    return { deger: -s.deger, hata: s.hata };
  }
  // Uzak kuyrukta taşma (∞ · 0 = NaN) olursa o nokta 0 sayılır.
  const guvenli = (h: (t: number) => number, x: (t: number) => number) => (t: number) => {
    const v = h(t);
    return Number.isFinite(v) ? v : Math.abs(x(t)) > 50 ? 0 : v;
  };
  let G = g;
  let A = a;
  let B = b;
  if (a === -Infinity && b === Infinity) {
    const x = (t: number) => t / (1 - t * t);
    G = guvenli((t) => (g(x(t)) * (1 + t * t)) / (1 - t * t) ** 2, x);
    [A, B] = [-1, 1];
  } else if (b === Infinity) {
    const x = (t: number) => a + t / (1 - t);
    G = guvenli((t) => g(x(t)) / (1 - t) ** 2, x);
    [A, B] = [0, 1];
  } else if (a === -Infinity) {
    const x = (t: number) => b - (1 - t) / t;
    G = guvenli((t) => g(x(t)) / (t * t), x);
    [A, B] = [0, 1];
  }
  const araliklar: { a: number; b: number; d: number; h: number }[] = [];
  const [d0, h0] = gk15(G, A, B, butce);
  araliklar.push({ a: A, b: B, d: d0, h: h0 });
  let top = d0;
  let hata = h0;
  while (araliklar.length < enCok) {
    if (hata <= Math.max(mTol, gTol * Math.abs(top))) break;
    if (butce.kalan <= 0) {
      butce.asildi = true;
      break;
    }
    // en kötü aralık
    let e = 0;
    for (let i = 1; i < araliklar.length; i++) if (araliklar[i].h > araliklar[e].h) e = i;
    const w = araliklar[e];
    const m = (w.a + w.b) / 2;
    if (m <= w.a || m >= w.b) break; // daha fazla bölünemez
    const [d1, h1] = gk15(G, w.a, m, butce);
    const [d2, h2] = gk15(G, m, w.b, butce);
    top += d1 + d2 - w.d;
    hata += h1 + h2 - w.h;
    araliklar[e] = { a: w.a, b: m, d: d1, h: h1 };
    araliklar.push({ a: m, b: w.b, d: d2, h: h2 });
  }
  // Toplamı baştan topla (yuvarlama hatası birikmesin)
  top = 0;
  hata = 0;
  for (const w of araliklar) {
    top += w.d;
    hata += w.h;
  }
  return { deger: top, hata };
}

// ---------------------------------------------------------------------------------------------
//  Katlı integral (iç içe)
// ---------------------------------------------------------------------------------------------

export interface KatliAyar {
  /** false ise Jakobiyen 1 alınır ("Jakobiyeni unut"). */
  jakobiyen?: boolean;
  butce?: Butce;
}

/**
 * seviye'deki değişken üzerinden (ve onun içindekilerden) integral; q'da dıştaki değişkenler dolu.
 * ustKesir < 1 ise üst sınır lo + (hi − lo)·ustKesir: süpürme oynatıcısının "buraya kadar" değeri.
 */
export function seviyeIntegral(k: Kurulum, seviye: number, q: number[], ayar: KatliAyar & { ustKesir?: number } = {}): Sonuc1 {
  const { jakobiyen: jak = true, butce = butceAc(), ustKesir = 1 } = ayar;
  const [lo, hi] = k.sinir(seviye, q);
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) return { deger: NaN, hata: NaN };
  const ust = lo + (hi - lo) * ustKesir;
  const idx = k.sira[seviye];
  const ic = seviye === 0;
  const g = (v: number) => {
    q[idx] = v;
    if (ic) return k.f(q) * (jak ? k.J(q) : 1);
    return seviyeIntegral(k, seviye - 1, q, { jakobiyen: jak, butce }).deger;
  };
  // İç seviyeler daha sıkı (hataları dışa birikir), dış seviyeler daha az aralıkla.
  const derin = k.sira.length - 1 - seviye; // 0: en dış
  return integral1(g, lo, ust, {
    gTol: derin === 0 ? 1e-9 : 1e-10,
    mTol: 1e-14,
    enCok: k.sira.length === 1 ? 2000 : derin === 0 ? 300 : 120,
    butce,
  });
}

export interface KatliSonuc extends Sonuc1 {
  /** Bütçe bittiyse değer yaklaşık. */
  yaklasik: boolean;
  degerlendirme: number;
}

/** Bütün integral. */
export function katliIntegral(k: Kurulum, ayar: KatliAyar = {}): KatliSonuc {
  const butce = ayar.butce ?? butceAc();
  const bas = butce.kalan;
  const q = new Array(k.adlar.length).fill(0);
  const s = seviyeIntegral(k, k.sira.length - 1, q, { ...ayar, butce });
  return { ...s, yaklasik: butce.asildi, degerlendirme: bas - butce.kalan };
}

/**
 * En dış seviyenin integrandı G(v): dış değişken v'de sabitken içteki her şeyin integrali.
 * "Şeritlerin değeri" grafiği bunu çizer; altındaki alan bütün integral.
 */
export function disIntegrand(k: Kurulum, adet = 81, ayar: KatliAyar = {}): { v: number[]; G: number[] } {
  const L = k.sira.length;
  const q = new Array(k.adlar.length).fill(0);
  const [lo, hi] = k.sinir(L - 1, q);
  const v: number[] = [];
  const G: number[] = [];
  const butce = ayar.butce ?? butceAc(3e6);
  for (let i = 0; i < adet; i++) {
    const x = lo + ((hi - lo) * i) / (adet - 1);
    q[k.sira[L - 1]] = x;
    v.push(x);
    G.push(L === 1 ? k.f(q) * (ayar.jakobiyen === false ? 1 : k.J(q)) : seviyeIntegral(k, L - 2, q, { ...ayar, butce }).deger);
  }
  return { v, G };
}

// ---------------------------------------------------------------------------------------------
//  Riemann toplamı ve hücreler
// ---------------------------------------------------------------------------------------------

export interface Hucre {
  /** Koordinat uzayında hücrenin köşeleri (standart sırada). */
  alt: number[];
  ust: number[];
  orta: number[];
  /** f ve J orta noktada. */
  f: number;
  J: number;
  /** Δq'ların çarpımı (Jakobiyensiz "koordinat hacmi"; işaretli). */
  olcu: number;
  /** Her seviyedeki sıra numarası, içten dışa. */
  no: number[];
}

/**
 * İç içe orta nokta Riemann hücreleri: en dış değişkenin aralığı n'e bölünür; her parçanın
 * ortasında içteki değişkenin sınırları hesaplanıp o da n'e bölünür, ve böyle devam.
 * Hücreler bölgenin "merdivenli" hali; n büyüdükçe bölgeyi doldurur.
 */
export function riemannHucreleri(k: Kurulum, n: number): Hucre[] {
  const L = k.sira.length;
  const d = k.adlar.length;
  const out: Hucre[] = [];
  const alt = new Array(d).fill(0);
  const ust = new Array(d).fill(0);
  const orta = new Array(d).fill(0);
  const no = new Array(L).fill(0);
  const yinele = (seviye: number, olcu: number) => {
    const [lo, hi] = k.sinir(seviye, orta);
    const idx = k.sira[seviye];
    const h = (hi - lo) / n;
    for (let i = 0; i < n; i++) {
      alt[idx] = lo + i * h;
      ust[idx] = lo + (i + 1) * h;
      orta[idx] = lo + (i + 0.5) * h;
      no[seviye] = i;
      if (seviye === 0) out.push({ alt: [...alt], ust: [...ust], orta: [...orta], f: k.f(orta), J: k.J(orta), olcu: olcu * h, no: [...no] });
      else yinele(seviye - 1, olcu * h);
    }
  };
  yinele(L - 1, 1);
  return out;
}

/** Hücrelerden Riemann toplamı: Σ f · J · Δq₁Δq₂… */
export const hucreToplami = (h: Hucre[], jakobiyen = true) => h.reduce((t, c) => t + c.f * (jakobiyen ? c.J : 1) * c.olcu, 0);

/** Hücre listesi kurmadan Riemann toplamı (grafik için hızlı). */
export function riemannToplam(k: Kurulum, n: number, jakobiyen = true): number {
  const L = k.sira.length;
  const q = new Array(k.adlar.length).fill(0);
  const yinele = (seviye: number): number => {
    const [lo, hi] = k.sinir(seviye, q);
    const idx = k.sira[seviye];
    const h = (hi - lo) / n;
    let t = 0;
    for (let i = 0; i < n; i++) {
      q[idx] = lo + (i + 0.5) * h;
      t += seviye === 0 ? k.f(q) * (jakobiyen ? k.J(q) : 1) : yinele(seviye - 1);
    }
    return t * h;
  };
  return yinele(L - 1);
}

/** n arttıkça Riemann toplamı (grafik için). */
export function riemannSerisi(k: Kurulum, nEnCok: number, jakobiyen = true): { n: number; toplam: number }[] {
  const ns = new Set<number>();
  const adet = k.sira.length === 3 ? 14 : 24;
  for (let i = 0; i < adet; i++) ns.add(Math.max(1, Math.round(1 + ((nEnCok - 1) * i) / (adet - 1))));
  return [...ns].sort((a, b) => a - b).map((n) => ({ n, toplam: riemannToplam(k, n, jakobiyen) }));
}

// ---------------------------------------------------------------------------------------------
//  Bölge: içinde mi, sınır kutusu, iki bölgenin karşılaştırılması
// ---------------------------------------------------------------------------------------------

/** q (koordinat uzayında) bölgenin içinde mi? Dıştan içe her değişken kendi sınırları arasında mı. */
export function icinde(k: Kurulum, q: ArrayLike<number>): boolean {
  for (let s = k.sira.length - 1; s >= 0; s--) {
    const [lo, hi] = k.sinir(s, q);
    const v = q[k.sira[s]];
    if (!(v >= Math.min(lo, hi) && v <= Math.max(lo, hi))) return false;
  }
  return true;
}

/** Bölgenin koordinat uzayındaki sınır kutusu (iç sınırlar örneklenerek). */
export function sinirKutusu(k: Kurulum, adet = 13): { alt: number[]; ust: number[] } {
  const d = k.adlar.length;
  const alt = new Array(d).fill(Infinity);
  const ust = new Array(d).fill(-Infinity);
  const q = new Array(d).fill(0);
  const yinele = (seviye: number) => {
    const [lo, hi] = k.sinir(seviye, q);
    const idx = k.sira[seviye];
    for (const v of [lo, hi]) {
      if (Number.isFinite(v)) {
        alt[idx] = Math.min(alt[idx], v);
        ust[idx] = Math.max(ust[idx], v);
      }
    }
    if (seviye === 0) return;
    for (let i = 0; i < adet; i++) {
      q[idx] = lo + ((hi - lo) * i) / (adet - 1);
      yinele(seviye - 1);
    }
  };
  yinele(k.sira.length - 1);
  return { alt, ust };
}

export interface Karsilastirma {
  /** Örnek noktalar (koordinat uzayında) ve kodları: 1 ikisinde de, 2 sadece A'da, 3 sadece B'de. */
  noktalar: { q: number[]; kod: 1 | 2 | 3 }[];
  /** Izgara adımı (koordinat uzayında, her değişken için). */
  adim: number[];
  /** Sadece birinde olan kısmın yaklaşık gerçek alanı/hacmi (J ile). */
  farkOlcu: number;
  /** İkisinde de olan kısmın yaklaşık gerçek alanı/hacmi. */
  ortakOlcu: number;
}

/**
 * İki bölgeyi (aynı sistemde, farklı sırayla yazılmış) ızgarada örnekleyerek karşılaştırır.
 * m: her eksende nokta sayısı. Sıra değiştirmede "sınırları doğru yazdın mı" sorusunun cevabı.
 */
export function bolgeKarsilastir(A: Kurulum, B: Kurulum, m: number): Karsilastirma {
  const d = A.adlar.length;
  const kA = sinirKutusu(A);
  const kB = sinirKutusu(B);
  const alt = kA.alt.map((v, i) => Math.min(v, kB.alt[i]));
  const ust = kA.ust.map((v, i) => Math.max(v, kB.ust[i]));
  const adim = alt.map((v, i) => (ust[i] - v) / m || 1);
  const noktalar: Karsilastirma['noktalar'] = [];
  let farkOlcu = 0;
  let ortakOlcu = 0;
  const hacim = adim.reduce((a, b) => a * b, 1);
  const q = new Array(d).fill(0);
  const yinele = (i: number) => {
    if (i === d) {
      const a = icinde(A, q);
      const b = icinde(B, q);
      if (!a && !b) return;
      const kod = a && b ? 1 : a ? 2 : 3;
      noktalar.push({ q: [...q], kod });
      const olcu = hacim * Math.abs(A.J(q));
      if (kod === 1) ortakOlcu += olcu;
      else farkOlcu += olcu;
      return;
    }
    for (let j = 0; j < m; j++) {
      q[i] = alt[i] + (j + 0.5) * adim[i];
      yinele(i + 1);
    }
  };
  yinele(0);
  return { noktalar, adim, farkOlcu, ortakOlcu };
}

// ---------------------------------------------------------------------------------------------
//  Hazır örnekler
// ---------------------------------------------------------------------------------------------

export interface IOrnek {
  id: string;
  ad: string;
  tanim: IntegralTanim;
  /** Bilinen kapalı sonuç (değer ve LaTeX). */
  kapali?: { deger: number; tex: string };
  /** Panelde sonucun altına yazılan kısa not. */
  not?: string;
}

const sinirlar = (s: Record<string, [string, string]>) => s;

export const IORNEKLER: IOrnek[] = [
  {
    id: 'sinus',
    ad: 'Sinüsün yarım dalgası',
    tanim: { katlilik: 1, sistem: 'kartezyen', f: 'sin(x)', sira: ['x'], sinirlar: sinirlar({ x: ['0', 'pi'] }) },
    kapali: { deger: 2, tex: '2' },
  },
  {
    id: 'ceyrek-daire',
    ad: 'Çeyrek daire alanı',
    tanim: { katlilik: 2, sistem: 'kartezyen', f: '1', sira: ['y', 'x'], sinirlar: sinirlar({ x: ['0', '1'], y: ['0', 'sqrt(1 - x^2)'] }) },
    kapali: { deger: Math.PI / 4, tex: '\\pi/4' },
    not: 'f = 1 olunca integral bölgenin alanı.',
  },
  {
    id: 'disk-moment',
    ad: 'Diskin eylemsizlik momenti',
    tanim: { katlilik: 2, sistem: 'kutupsal', f: 'r^2', sira: ['r', 'θ'], sinirlar: sinirlar({ θ: ['0', '2*pi'], r: ['0', '1'] }) },
    kapali: { deger: Math.PI / 2, tex: '\\pi/2' },
    not: 'Yüzey yoğunluğu 1, yarıçap 1: kütle M = π, sonuç ½MR².',
  },
  {
    id: 'gauss-kare',
    ad: 'Gauss integralinin karesi',
    tanim: { katlilik: 2, sistem: 'kutupsal', f: 'exp(-r^2)', sira: ['r', 'θ'], sinirlar: sinirlar({ θ: ['0', '2*pi'], r: ['0', '4'] }) },
    kapali: { deger: Math.PI * (1 - Math.exp(-16)), tex: '\\pi\\,(1 - e^{-16}) \\approx \\pi' },
    not: 'r = 4\'te kesildi (∞ çizilemiyor); kesilen kısım π·e⁻¹⁶ ≈ 3.5·10⁻⁷. Sonsuza kadar alınınca π, karekökü √π.',
  },
  {
    id: 'koni',
    ad: 'Koni hacmi',
    tanim: { katlilik: 3, sistem: 'silindirik', f: '1', sira: ['z', 's', 'φ'], sinirlar: sinirlar({ φ: ['0', '2*pi'], s: ['0', '1'], z: ['s', '1'] }) },
    kapali: { deger: Math.PI / 3, tex: '\\pi/3' },
    not: 'Tepesi orijinde, yüksekliği ve taban yarıçapı 1 olan koni: z, s\'den 1\'e.',
  },
  {
    id: 'kure',
    ad: 'Küre hacmi (küreselde)',
    tanim: { katlilik: 3, sistem: 'kuresel', f: '1', sira: ['r', 'θ', 'φ'], sinirlar: sinirlar({ φ: ['0', '2*pi'], θ: ['0', 'pi'], r: ['0', '1'] }) },
    kapali: { deger: (4 * Math.PI) / 3, tex: '\\tfrac{4}{3}\\pi' },
  },
  {
    id: 'cubuk-yogunluk',
    ad: 'Yoğunluğu değişen çubuk',
    tanim: { katlilik: 1, sistem: 'kartezyen', f: '1 + x', sira: ['x'], sinirlar: sinirlar({ x: ['0', '2'] }) },
    kapali: { deger: 4, tex: '4' },
    not: 'Çubuğun yoğunluğu 1 + x: kütlesi 4. Aşağıdaki Fizik bölümünde kütle merkezi 7/6 çıkar; çubuğun ağır ucuna kayıyor.',
  },
  {
    id: 'yarim-kure-homojen',
    ad: 'Yarım küre (homojen)',
    tanim: { katlilik: 3, sistem: 'kuresel', f: '1', sira: ['r', 'θ', 'φ'], sinirlar: sinirlar({ φ: ['0', '2*pi'], θ: ['0', 'pi/2'], r: ['0', '1'] }) },
    kapali: { deger: (2 * Math.PI) / 3, tex: '\\tfrac{2}{3}\\pi' },
    not: 'Yoğunluk 1 olan dolu yarım küre: hacmi = kütlesi. Aşağıdaki Fizik bölümünde kütle merkezi z̄ = 3/8 çıkar.',
  },
  {
    id: 'yarim-kure-km',
    ad: 'Yarım kürenin kütle merkezi',
    tanim: { katlilik: 3, sistem: 'kuresel', f: 'z', sira: ['r', 'θ', 'φ'], sinirlar: sinirlar({ φ: ['0', '2*pi'], θ: ['0', 'pi/2'], r: ['0', '1'] }) },
    kapali: { deger: Math.PI / 4, tex: '\\pi/4' },
    not: '∭ z dV = π/4; hacme (2π/3) bölünce kütle merkezi z̄ = 3/8.',
  },
];

/** Tanımlar aynı mı (örnek seçiciyi "kendi integralim"e çevirmek için)? */
export function tanimEsit(a: IntegralTanim, b: IntegralTanim): boolean {
  const t = (s: string) => s.replace(/\s+/g, '');
  if (a.katlilik !== b.katlilik || a.sistem !== b.sistem || t(a.f || '1') !== t(b.f || '1') || a.sira.join() !== b.sira.join()) return false;
  return a.sira.every((v) => t(a.sinirlar[v]?.[0] ?? '') === t(b.sinirlar[v]?.[0] ?? '') && t(a.sinirlar[v]?.[1] ?? '') === t(b.sinirlar[v]?.[1] ?? ''));
}

/** Katlılık ya da sistem değişince kutulara yazılan başlangıç (her sistemde bir bölge). */
export function varsayilan(k: Katlilik, S: ISistem): IntegralTanim {
  const bul = (id: string) => structuredClone(IORNEKLER.find((o) => o.id === id)!.tanim);
  if (k === 1) return bul('sinus');
  if (k === 2) {
    if (S === 'kutupsal') return { katlilik: 2, sistem: 'kutupsal', f: '1', sira: ['r', 'θ'], sinirlar: { θ: ['0', 'pi/2'], r: ['0', '1'] } };
    return bul('ceyrek-daire');
  }
  if (S === 'silindirik') return bul('koni');
  if (S === 'kuresel') return bul('kure');
  // Dörtyüzlü: x + y + z ≤ 1, hacmi 1/6
  return { katlilik: 3, sistem: 'kartezyen', f: '1', sira: ['z', 'y', 'x'], sinirlar: { x: ['0', '1'], y: ['0', '1 - x'], z: ['0', '1 - x - y'] } };
}

/**
 * Bölgenin parametre gösterimi: us[seviye] ∈ [0, 1] (içten dışa). Dıştan içe her değişken kendi
 * sınırları arasında us oranında yer alır. Bölgeyi ızgara olarak çizmek için: (u, v) kare ızgarası
 * bölgenin içine "bükülür". q'yu doldurur ve döndürür.
 */
export function paramNokta(k: Kurulum, us: ArrayLike<number>, q: number[] = new Array(k.adlar.length).fill(0)): number[] {
  for (let s = k.sira.length - 1; s >= 0; s--) {
    const [lo, hi] = k.sinir(s, q);
    q[k.sira[s]] = lo + (hi - lo) * us[s];
  }
  return q;
}

/** Hazır örneği tezgâhta açan adres parametreleri (?k=2&s=…); kütüphane sayfalarındaki bağlantı için. */
export function ornekAdresi(t: IntegralTanim): string {
  const p = new URLSearchParams();
  p.set('k', String(t.katlilik));
  p.set('s', t.sistem);
  p.set('f', t.f);
  p.set('o', t.sira.join(','));
  for (const a of t.sira) {
    p.set(`A.${a}0`, t.sinirlar[a]?.[0] ?? '');
    p.set(`A.${a}1`, t.sinirlar[a]?.[1] ?? '');
  }
  return p.toString();
}
