// Fourier aracının saf hesap tarafı: DOM yok, tuval yok; testler doğrudan bunu çağırır.
//
// f(x), [−L, L] aralığında verilir ve 2L periyotla tekrarlanır. Katsayılar
//   a₀ = (1/L)∫f,   aₙ = (1/L)∫f cos(nπx/L),   bₙ = (1/L)∫f sin(nπx/L)
// ve kısmi toplam S_N(x) = a₀/2 + Σ₁ᴺ aₙ cos(nπx/L) + bₙ sin(nπx/L).
// İntegraller orta nokta kuralıyla (8192 dilim): sıçrama dilim kenarına düşünce bile hata küçük.
//
// İkinci yarı: çizilen kapalı şeklin karmaşık Fourier serisi (dönen çarklar).
import { ayristir, adlar, derleAgac, latexYaz, FONKSIYONLAR, SABITLER, MatHata, type Dugum } from '../mat/index.ts';
import { parametreAdiMi } from './fonksiyon.ts';

export type Parametreler = Record<string, number>;
export type FF = (x: number) => number;

export interface FourierDerli {
  kaynak: string;
  agac: Dugum;
  latex: string;
  parametreler: string[];
  /** Parametreleri bağlar; dönen fonksiyon [−L, L) dışındaki x'i periyotla geri sarar. */
  bagla(p: Parametreler, L: number): FF;
}

/** f(x) kutusu: değişken x, diğer tek harfler parametre. */
export function fourierDerle(kaynak: string): FourierDerli {
  if (!kaynak.trim()) throw new MatHata('Kutu boş.', 0, 1, kaynak);
  const agac = ayristir(kaynak, (ad) => Object.hasOwn(FONKSIYONLAR, ad));
  const parametreler: string[] = [];
  for (const ad of adlar(agac)) {
    if (ad === 'x' || Object.hasOwn(SABITLER, ad)) continue;
    if (!parametreAdiMi(ad)) throw new MatHata(`'${ad}' tanınmayan bir ad; değişken x, parametreler tek harf (a, d, ω).`, 0, kaynak.length, kaynak);
    parametreler.push(ad);
  }
  const d = derleAgac(agac, { degiskenler: ['x', ...parametreler] }, kaynak);
  const deneme = d.hesapla(Object.fromEntries([['x', 0.5], ...parametreler.map((p) => [p, 1])]));
  if (typeof deneme !== 'number') throw new MatHata('f(x) bir sayı olmalı.', 0, kaynak.length, kaynak);
  return {
    kaynak,
    agac,
    latex: latexYaz(agac),
    parametreler,
    bagla(p, L) {
      const g: Record<string, number> = { x: 0 };
      for (const a of parametreler) g[a] = p[a] ?? 1;
      return (x) => {
        g.x = x - 2 * L * Math.floor((x + L) / (2 * L));
        const v = d.hesapla(g);
        return typeof v === 'number' ? v : NaN;
      };
    },
  };
}

export const NMAX = 100;
const DILIM = 8192;

export interface Katsayilar {
  L: number;
  /** a[0] = a₀ (yarısı serideki sabit terim), a[n] = aₙ */
  a: number[];
  /** b[0] = 0 */
  b: number[];
  /** (1/L)∫f² dx */
  enerji: number;
}

/** Katsayıları NMAX'a kadar hesaplar. f bir yerde sonsuz ya da tanımsızsa o dilim 0 sayılır. */
export function katsayilar(f: FF, L: number, nmax = NMAX): Katsayilar {
  const h = (2 * L) / DILIM;
  const xs = new Float64Array(DILIM);
  const fs = new Float64Array(DILIM);
  let e = 0;
  for (let i = 0; i < DILIM; i++) {
    xs[i] = -L + (i + 0.5) * h;
    const v = f(xs[i]);
    fs[i] = Number.isFinite(v) ? v : 0;
    e += fs[i] * fs[i];
  }
  const a = [0];
  const b = [0];
  for (let i = 0; i < DILIM; i++) a[0] += fs[i];
  a[0] *= h / L;
  for (let n = 1; n <= nmax; n++) {
    let sa = 0;
    let sb = 0;
    const w = (n * Math.PI) / L;
    for (let i = 0; i < DILIM; i++) {
      const t = w * xs[i];
      sa += fs[i] * Math.cos(t);
      sb += fs[i] * Math.sin(t);
    }
    a.push((sa * h) / L);
    b.push((sb * h) / L);
  }
  return { L, a, b, enerji: (e * h) / L };
}

/** Kısmi toplam S_N(x). `ac`: hangi harmonikler açık (verilmezse hepsi). */
export function kismiToplam(c: Katsayilar, N: number, x: number, ac?: (n: number) => boolean): number {
  let s = c.a[0] / 2;
  const w = Math.PI / c.L;
  for (let n = 1; n <= Math.min(N, c.a.length - 1); n++) {
    if (ac && !ac(n)) continue;
    s += c.a[n] * Math.cos(n * w * x) + c.b[n] * Math.sin(n * w * x);
  }
  return s;
}

/** n. harmonik: aₙ cos(nπx/L) + bₙ sin(nπx/L) = Aₙ cos(nπx/L − φₙ). */
export function harmonik(c: Katsayilar, n: number, x: number): number {
  const t = (n * Math.PI * x) / c.L;
  return c.a[n] * Math.cos(t) + c.b[n] * Math.sin(t);
}
export const genlik = (c: Katsayilar, n: number) => Math.hypot(c.a[n], c.b[n]);

/** Parseval: (1/L)∫f² = a₀²/2 + Σ(aₙ² + bₙ²). Soldaki tam değer, sağdaki N terimle. */
export function parseval(c: Katsayilar, N: number): { sol: number; sag: number; fark: number } {
  let s = (c.a[0] * c.a[0]) / 2;
  for (let n = 1; n <= Math.min(N, c.a.length - 1); n++) s += c.a[n] * c.a[n] + c.b[n] * c.b[n];
  return { sol: c.enerji, sag: s, fark: c.enerji - s };
}

export interface Sicrama {
  x: number;
  /** sıçramanın solundaki ve sağındaki değer */
  sol: number;
  sag: number;
  boy: number;
}

/** Sıçrama noktaları: [−L, L] ve uçlardaki (periyodik) birleşme. Sürekli ama kıvrımlı yerler sayılmaz. */
export function sicramalar(f: FF, L: number): Sicrama[] {
  const n = 4000;
  const xs: number[] = [];
  const vs: number[] = [];
  for (let i = 0; i <= n; i++) {
    const x = -L + (2 * L * i) / n;
    xs.push(x);
    // Uçlarda aralığın içinden bak: x = L'de f(L) periyotla f(−L)'ye sarılır
    vs.push(f(i === n ? L - 1e-9 * L : i === 0 ? -L + 1e-9 * L : x));
  }
  const sonlu = vs.filter(Number.isFinite);
  if (sonlu.length < 10) return [];
  const aralik = Math.max(...sonlu) - Math.min(...sonlu);
  if (!(aralik > 0)) return [];
  const sonuc: Sicrama[] = [];
  const ekle = (x0: number, x1: number) => {
    // [x0, x1]'de sıçrama var: ikiye bölerek daralt
    let a = x0;
    let b = x1;
    const yan = (x: number, s: number) => f(x + s * 1e-9 * L);
    const ilk = f(a);
    for (let i = 0; i < 50; i++) {
      const m = (a + b) / 2;
      if (Math.abs(f(m) - ilk) > Math.abs(f(b) - f(m))) b = m;
      else a = m;
    }
    const x = (a + b) / 2;
    const sol = yan(x, -1);
    const sag = yan(x, 1);
    if (Math.abs(sag - sol) > 0.05 * aralik) sonuc.push({ x, sol, sag, boy: sag - sol });
  };
  // Dilim başına değişim eşiği: yumuşak bir eğride tek dilimde aralığın %5'inden fazla değişmez
  for (let i = 0; i < n; i++) {
    if (!(Number.isFinite(vs[i]) && Number.isFinite(vs[i + 1]))) continue;
    if (Math.abs(vs[i + 1] - vs[i]) > 0.08 * aralik) ekle(xs[i], xs[i + 1]);
  }
  // Sıçrama tam bir örnek noktasına düşünce (f(0) = 0 gibi) iki komşu aralık da yakalar: yakın olanları birleştir
  const tekil = sonuc.filter((j, i) => !sonuc.some((o, k) => k < i && Math.abs(o.x - j.x) < (8 * L) / n));
  // Periyodik birleşme (x = ±L)
  const bas = f(-L + 1e-9 * L);
  const son = f(L - 1e-9 * L);
  if (Math.abs(bas - son) > 0.05 * aralik) tekil.push({ x: L, sol: son, sag: bas, boy: bas - son });
  return tekil;
}

export interface Gibbs {
  x: number;
  boy: number;
  /** taşma miktarı (sıçramanın yüksek tarafının üstünde ya da alçak tarafının altında), mutlak */
  tasma: number;
  /** taşma / sıçrama boyu: N büyüdükçe ≈ 0.0895 */
  oran: number;
  /** taşmanın en yüksek olduğu yer ve değeri (S_N) */
  tepeX: number;
  tepeDeger: number;
}

/** Her sıçramada S_N'nin taşmasını ölçer. */
export function gibbs(c: Katsayilar, N: number, sic: Sicrama[], ac?: (n: number) => boolean): Gibbs[] {
  const w = ((2 * c.L) / (N + 1)) * 2.5;
  return sic.map((s) => {
    const yuksek = Math.max(s.sol, s.sag);
    const alcak = Math.min(s.sol, s.sag);
    let tasma = 0;
    let tepeX = s.x;
    let tepeDeger = yuksek;
    const adet = 1600;
    for (let i = 0; i <= adet; i++) {
      const x = s.x - w + (2 * w * i) / adet;
      const v = kismiToplam(c, N, x, ac);
      const ust = v - yuksek;
      const alt = alcak - v;
      if (ust > tasma) [tasma, tepeX, tepeDeger] = [ust, x, v];
      if (alt > tasma) [tasma, tepeX, tepeDeger] = [alt, x, v];
    }
    return { x: s.x, boy: Math.abs(s.boy), tasma, oran: tasma / Math.abs(s.boy), tepeX, tepeDeger };
  });
}

/** |f − S_N| için en büyük ve ortalama kare hata (sıçramaların hemen yanı dışlanmaz). */
export function hata(f: FF, c: Katsayilar, N: number, ac?: (n: number) => boolean): { enBuyuk: number; kok: number } {
  const adet = 2000;
  let m = 0;
  let k = 0;
  for (let i = 0; i < adet; i++) {
    const x = -c.L + ((i + 0.5) * 2 * c.L) / adet;
    const e = Math.abs(f(x) - kismiToplam(c, N, x, ac));
    if (Number.isFinite(e)) {
      m = Math.max(m, e);
      k += e * e;
    }
  }
  return { enBuyuk: m, kok: Math.sqrt(k / adet) };
}

/** Bir katsayıyı veren integralin altındaki şekil: f(x)·sin(nπx/L) ya da f(x)·cos(nπx/L). */
export function carpim(f: FF, L: number, tur: 'a' | 'b', n: number): FF {
  const w = (n * Math.PI) / L;
  return (x) => f(x) * (tur === 'a' ? Math.cos(w * x) : Math.sin(w * x));
}

// ------------------------------------------------------------------------------- Hazır dalgalar

export interface FOrnek {
  id: string;
  ad: string;
  f: string;
  L: string;
  parametreler?: Parametreler;
  /** Panelde gösterilen not (Parseval ve ζ bağlantısı gibi). */
  not?: 'testere' | 'x2' | 'kare';
}

export const FORNEKLER: FOrnek[] = [
  { id: 'kare', ad: 'Kare dalga', f: 'sign(x)', L: 'pi', not: 'kare' },
  { id: 'testere', ad: 'Testere dişi', f: 'x', L: 'pi', not: 'testere' },
  { id: 'ucgen', ad: 'Üçgen dalga', f: 'abs(x)', L: 'pi' },
  { id: 'abssin', ad: '|sin x|', f: 'abs(sin(x))', L: 'pi' },
  { id: 'yarim', ad: 'Yarım dalga doğrultucu', f: 'max(sin(x), 0)', L: 'pi' },
  { id: 'x2', ad: 'x²', f: 'x^2', L: 'pi', not: 'x2' },
  { id: 'darbe', ad: 'Darbe dizisi', f: '0.5*(1 + sign(d - abs(x)))', L: 'pi', parametreler: { d: 1 } },
];
export const fOrnekBul = (id: string) => FORNEKLER.find((o) => o.id === id);

// ------------------------------------------------------------------------------- Dönen çarklar

export interface Nokta {
  x: number;
  y: number;
}

/** Kapalı çokgeni (son nokta ilkine bağlanır) yay uzunluğuna göre M eşit parçaya böler. */
export function kapaliYenidenOrnekle(p: Nokta[], M: number): Nokta[] {
  if (p.length < 3) return [];
  const kapali = [...p, p[0]];
  const uz: number[] = [0];
  for (let i = 1; i < kapali.length; i++) uz.push(uz[i - 1] + Math.hypot(kapali[i].x - kapali[i - 1].x, kapali[i].y - kapali[i - 1].y));
  const T = uz[uz.length - 1];
  if (!(T > 0)) return [];
  const sonuc: Nokta[] = [];
  let j = 1;
  for (let i = 0; i < M; i++) {
    const s = (i / M) * T;
    while (j < uz.length - 1 && uz[j] < s) j++;
    const t = uz[j] === uz[j - 1] ? 0 : (s - uz[j - 1]) / (uz[j] - uz[j - 1]);
    sonuc.push({ x: kapali[j - 1].x + t * (kapali[j].x - kapali[j - 1].x), y: kapali[j - 1].y + t * (kapali[j].y - kapali[j - 1].y) });
  }
  return sonuc;
}

export interface Cark {
  /** frekans: terim e^(i·n·t) */
  n: number;
  re: number;
  im: number;
  /** yarıçap |cₙ| */
  r: number;
  /** başlangıç açısı arg cₙ */
  faz: number;
}

/**
 * Şeklin karmaşık Fourier serisi: z(t) = Σ cₙ e^(int), cₙ = (1/M) Σ z_k e^(−2πi n k/M).
 * Dönüş: bütün terimler (−M/2 < n ≤ M/2), büyüklüğe göre azalan sırada: ilk W terim en iyi W terimli yaklaşım.
 */
export function sekilSerisi(p: Nokta[]): Cark[] {
  const M = p.length;
  const cark: Cark[] = [];
  for (let n = -Math.floor((M - 1) / 2); n <= Math.floor(M / 2); n++) {
    let re = 0;
    let im = 0;
    for (let k = 0; k < M; k++) {
      const t = (-2 * Math.PI * n * k) / M;
      const c = Math.cos(t);
      const s = Math.sin(t);
      re += p[k].x * c - p[k].y * s;
      im += p[k].x * s + p[k].y * c;
    }
    re /= M;
    im /= M;
    cark.push({ n, re, im, r: Math.hypot(re, im), faz: Math.atan2(im, re) });
  }
  // Büyüklüğe göre sırala; eşitlikte (simetrik şekiller) küçük |n| önce
  return cark.sort((u, v) => v.r - u.r || Math.abs(u.n) - Math.abs(v.n) || u.n - v.n);
}

/** İlk W çarkın t anındaki uç noktaları (zincir): [başlangıç, 1. çarkın ucu, 2. çarkın ucu, …]. */
export function carkZinciri(cark: Cark[], W: number, t: number): Nokta[] {
  const z: Nokta[] = [{ x: 0, y: 0 }];
  let x = 0;
  let y = 0;
  for (let i = 0; i < Math.min(W, cark.length); i++) {
    const c = cark[i];
    const a = c.n * t;
    const co = Math.cos(a);
    const si = Math.sin(a);
    x += c.re * co - c.im * si;
    y += c.re * si + c.im * co;
    z.push({ x, y });
  }
  return z;
}

/** W çarkla çizilen kapalı eğri (K nokta, t = 0…2π). */
export function carklaCiz(cark: Cark[], W: number, K = 400): Nokta[] {
  const s: Nokta[] = [];
  for (let i = 0; i < K; i++) s.push(carkZinciri(cark, W, (2 * Math.PI * i) / K).at(-1)!);
  return s;
}

/** Çarklarla çizilen şekil ile hedef şekil arasındaki ortalama uzaklık (aynı M noktada, t_k = 2πk/M). */
export function sekilHatasi(p: Nokta[], cark: Cark[], W: number): number {
  let t = 0;
  for (let k = 0; k < p.length; k++) {
    const u = carkZinciri(cark, W, (2 * Math.PI * k) / p.length).at(-1)!;
    t += Math.hypot(u.x - p[k].x, u.y - p[k].y);
  }
  return t / p.length;
}

/** Hazır şekiller (çizmeden denemek için): merkez (0,0), yaklaşık 2 birim genişlik. */
export const SEKILLER: { id: string; ad: string; nokta(t: number): Nokta }[] = [
  { id: 'kalp', ad: 'Kalp', nokta: (t) => ({ x: (16 * Math.sin(t) ** 3) / 8, y: (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 8 }) },
  { id: 'yildiz', ad: 'Beş köşeli yıldız', nokta: (t) => {
      // Yıldız poligonu {5/2}: köşeler 144° atlayarak
      const f = (t / (2 * Math.PI)) * 5;
      const i = Math.floor(f);
      const u = f - i;
      const kose = (j: number) => ({ x: 1.6 * Math.sin((2 * Math.PI * ((2 * j) % 5)) / 5), y: 1.6 * Math.cos((2 * Math.PI * ((2 * j) % 5)) / 5) });
      const a = kose(i % 5);
      const b = kose((i + 1) % 5);
      return { x: a.x + u * (b.x - a.x), y: a.y + u * (b.y - a.y) };
    } },
  { id: 'sekiz', ad: 'Sekiz (∞)', nokta: (t) => ({ x: 1.8 * Math.sin(t), y: 0.9 * Math.sin(2 * t) }) },
  { id: 'kare', ad: 'Kare', nokta: (t) => {
      const f = (t / (2 * Math.PI)) * 4;
      const i = Math.floor(f) % 4;
      const u = f - Math.floor(f);
      const k: Nokta[] = [{ x: 1.2, y: 1.2 }, { x: -1.2, y: 1.2 }, { x: -1.2, y: -1.2 }, { x: 1.2, y: -1.2 }];
      const a = k[i];
      const b = k[(i + 1) % 4];
      return { x: a.x + u * (b.x - a.x), y: a.y + u * (b.y - a.y) };
    } },
];
export const sekilNoktalari = (id: string, adet = 600): Nokta[] => {
  const s = SEKILLER.find((x) => x.id === id) ?? SEKILLER[0];
  return Array.from({ length: adet }, (_, i) => s.nokta((2 * Math.PI * i) / adet));
};
