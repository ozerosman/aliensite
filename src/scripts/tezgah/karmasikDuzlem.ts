// Karmaşık düzlem aracının ve seriler aracının saf hesap tarafı: DOM yok, tuval yok.
//
//   kFonksiyonDerle   w = f(z) kutusu: parametreleri bulur, derler
//   goruntu           z düzlemindeki bir yolun f altındaki görüntüsü (uyarlamalı örnekleme)
//   sekilYollari      sol düzlemde çizilen hazır şekiller (ızgara, birim çember, kare, küçük kareler)
//   alanRengi         renkli alan: renk = arg f, parlaklık = |f|
//   sifirBul          bir bölgedeki sıfırlar (sargı sayısı + Newton)
//   sifirlarKutuplar  f'nin sıfırları ve kutupları, mertebeleriyle
//   tekilNoktalar     f'nin bütün tekil noktaları (kutup, dal noktası, esaslı), ifadeden aday + sınama
//   dalKesikleri      esas dalların kesik çizgileri (log, √, kuvvet, ters trigonometrik)
import { ayristir, adlar, type Dugum } from '../mat/agac.ts';
import { MatHata } from '../mat/hata.ts';
import { latexYaz } from '../mat/katex.ts';
import {
  k,
  kDerleAgac,
  kFonksiyonMu,
  KSABITLER,
  analitikMi,
  mutlak,
  arg,
  bol,
  cikar,
  topla,
  carp,
  cos,
  sin,
  cosh,
  kTurev,
  type K,
} from '../mat/karmasik.ts';

export type KF = (z: K) => K;
export type Parametreler = Record<string, number>;

export interface KGorunum {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

// ---------------------------------------------------------------------------------------------
//  Derleme
// ---------------------------------------------------------------------------------------------

const YUNAN = new Set(['alpha', 'beta', 'gamma', 'delta', 'epsilon', 'lambda', 'mu', 'omega', 'phi', 'theta', 'rho', 'sigma', 'tau']);
/** Parametre olabilecek ad: tek harf, altlı tek harf (a1, c_0) ya da Yunan harfi adı. */
export const parametreAdiMi = (ad: string) => /^\p{L}(\d+|_[\p{L}\p{N}]+)?$/u.test(ad) || YUNAN.has(ad);

export interface KDerli {
  kaynak: string;
  agac: Dugum;
  latex: string;
  /** z (ya da verilen değişken) dışındaki adlar: kaydırıcı olur */
  parametreler: string[];
  analitik: boolean;
  bagla(p: Parametreler): KF;
}

/**
 * Karmaşık fonksiyon kutusunu derler. Değişken `z` (seriler aracında `n` de olabilir).
 * Tek harfli diğer adlar parametre; `i` ve `e` sabit. Hata MatHata olarak fırlar.
 */
export function kFonksiyonDerle(kaynak: string, degisken = 'z'): KDerli {
  if (!kaynak.trim()) throw new MatHata('Kutu boş.', 0, 1, kaynak);
  const agac = ayristir(kaynak, kFonksiyonMu);
  const parametreler: string[] = [];
  for (const ad of adlar(agac)) {
    if (ad === degisken || Object.hasOwn(KSABITLER, ad)) continue;
    if (!parametreAdiMi(ad)) {
      const yer = adYeri(agac, ad) ?? agac;
      throw new MatHata(
        `'${ad}' tanınmayan bir ad. Çarpım demek istediysen araya * koy (${[...ad].join('*')}); parametreler tek harf olur (a, b, c).`,
        yer.bas,
        yer.son,
        kaynak,
      );
    }
    parametreler.push(ad);
  }
  const d = kDerleAgac(agac, [degisken, ...parametreler], kaynak);
  // Bir kez deneyelim: değer verilmemiş ad kalmasın
  d.hesapla(Object.fromEntries([[degisken, k(0.37, 0.21)], ...parametreler.map((p) => [p, k(1)])]));
  return {
    kaynak,
    agac,
    latex: latexYaz(agac),
    parametreler,
    analitik: analitikMi(agac),
    bagla(p) {
      const g: Record<string, K> = { [degisken]: k(0) };
      for (const a of parametreler) g[a] = k(p[a] ?? 1);
      return (z) => {
        g[degisken] = z;
        return d.hesapla(g);
      };
    },
  };
}

function adYeri(d: Dugum, ad: string): Dugum | null {
  switch (d.tur) {
    case 'ad':
      return d.ad === ad ? d : null;
    case 'tekli':
    case 'faktoriyel':
      return adYeri(d.arg, ad);
    case 'ikili':
      return adYeri(d.sol, ad) ?? adYeri(d.sag, ad);
    case 'cagri':
      for (const a of d.argumanlar) {
        const b = adYeri(a, ad);
        if (b) return b;
      }
      return null;
    default:
      return null;
  }
}

const sonlu = (w: K) => Number.isFinite(w.re) && Number.isFinite(w.im);

// ---------------------------------------------------------------------------------------------
//  Yolların görüntüsü
// ---------------------------------------------------------------------------------------------

export type Yol = (t: number) => K;

/**
 * z = yol(t), t ∈ [t0, t1] eğrisinin w = f(z) altındaki görüntüsünü çizgi parçaları olarak verir:
 * [[re, im, re, im, …], …]. `olcek`: w düzleminde bir birimin kaç piksel olduğu.
 * Bir aralığın ortasının görüntüsü uçları birleştiren doğrudan yarım pikselden fazla saparsa aralık
 * ikiye bölünür. Tanımsız yerde (kutup) ya da en küçük aralıkta bile kapanmayan sıçramada (dal kesiği)
 * çizgi kopar; kutbun iki yanı ekranı boydan boya geçen bir çizgiyle birleşmez.
 */
export function goruntu(f: KF, yol: Yol, t0: number, t1: number, olcek: number, butce = 6000, N = 48): number[][] {
  const parcalar: number[][] = [];
  let cizgi: number[] | null = null;
  const kir = () => {
    if (cizgi && cizgi.length >= 4) parcalar.push(cizgi);
    cizgi = null;
  };
  const nokta = (w: K) => (cizgi ??= []).push(w.re, w.im);
  const EN_DERIN = 12;
  const SICRAMA = 24 / olcek; // en küçük aralıkta bundan büyük fark: kopma
  const bol_ = (a: number, fa: K, b: number, fb: K, d: number) => {
    const m = (a + b) / 2;
    const fm = f(yol(m));
    butce--;
    const ok = sonlu(fa) && sonlu(fb) && sonlu(fm);
    if (ok) {
      const sap = Math.hypot(fm.re - (fa.re + fb.re) / 2, fm.im - (fa.im + fb.im) / 2) * olcek;
      if (sap < 0.5 && d >= 1) return nokta(fb);
    }
    if (d < EN_DERIN && butce > 0) {
      bol_(a, fa, m, fm, d + 1);
      bol_(m, fm, b, fb, d + 1);
      return;
    }
    if (!sonlu(fb)) return kir();
    if (!ok || Math.hypot(fb.re - fa.re, fb.im - fa.im) > SICRAMA) kir();
    nokta(fb);
  };
  let ta = t0;
  let fa = f(yol(ta));
  if (sonlu(fa)) nokta(fa);
  for (let i = 1; i <= N; i++) {
    const tb = t0 + ((t1 - t0) * i) / N;
    const fb = f(yol(tb));
    bol_(ta, fa, tb, fb, 0);
    ta = tb;
    fa = fb;
  }
  kir();
  return parcalar;
}

export type Aile = 'yatay' | 'dikey' | 'cember' | 'isin' | 'birim' | 'kare' | 'kucuk' | 'cizim';
export interface SekilYolu {
  aile: Aile;
  yol: Yol;
  t0: number;
  t1: number;
}
export type Izgara = 'kartezyen' | 'kutupsal';

/** Sol düzlemdeki hazır şekiller. */
export function sekilYollari(
  secim: { izgara: Izgara | null; birim: boolean; kare: boolean; kucuk: boolean },
  g: KGorunum,
  yogunluk = 10,
): SekilYolu[] {
  const yollar: SekilYolu[] = [];
  const W = g.x1 - g.x0;
  const H = g.y1 - g.y0;
  if (secim.izgara === 'kartezyen') {
    const adim = guzel(Math.max(W, H) / yogunluk);
    for (let y = Math.ceil(g.y0 / adim) * adim; y <= g.y1 + 1e-9; y += adim) {
      const yy = Math.abs(y) < 1e-12 ? 0 : y;
      yollar.push({ aile: 'yatay', yol: (t) => ({ re: t, im: yy }), t0: g.x0, t1: g.x1 });
    }
    for (let x = Math.ceil(g.x0 / adim) * adim; x <= g.x1 + 1e-9; x += adim) {
      const xx = Math.abs(x) < 1e-12 ? 0 : x;
      yollar.push({ aile: 'dikey', yol: (t) => ({ re: xx, im: t }), t0: g.y0, t1: g.y1 });
    }
  } else if (secim.izgara === 'kutupsal') {
    // Görünen bölgenin köşelerine kadar çemberler, 24 ışın
    const rMax = Math.max(...[g.x0, g.x1].flatMap((x) => [g.y0, g.y1].map((y) => Math.hypot(x, y))));
    const adim = guzel(rMax / (yogunluk * 0.7));
    for (let r = adim; r <= rMax + 1e-9; r += adim) yollar.push({ aile: 'cember', yol: (t) => ({ re: r * Math.cos(t), im: r * Math.sin(t) }), t0: -Math.PI, t1: Math.PI });
    for (let j = 0; j < 24; j++) {
      const a = (j * Math.PI) / 12;
      // Işınlar orijinden biraz ötede başlıyor: f(0) tanımsız olabilir (1/z, log z)
      yollar.push({ aile: 'isin', yol: (t) => ({ re: t * Math.cos(a), im: t * Math.sin(a) }), t0: rMax * 1e-4, t1: rMax });
    }
  }
  if (secim.birim) yollar.push({ aile: 'birim', yol: (t) => ({ re: Math.cos(t), im: Math.sin(t) }), t0: -Math.PI, t1: Math.PI });
  if (secim.kare) yollar.push({ aile: 'kare', yol: kareYolu(0.5, 0.5, 1), t0: 0, t1: 4 });
  if (secim.kucuk) for (const y of kucukKareler(g)) yollar.push(y);
  return yollar;
}

/** Merkezi (cx, cy), kenarı s olan karenin kenarları, t ∈ [0, 4] (her kenar bir birim). */
export function kareYolu(cx: number, cy: number, s: number): Yol {
  const h = s / 2;
  const kose: [number, number][] = [
    [cx - h, cy - h],
    [cx + h, cy - h],
    [cx + h, cy + h],
    [cx - h, cy + h],
    [cx - h, cy - h],
  ];
  return (t) => {
    const i = Math.min(3, Math.max(0, Math.floor(t)));
    const u = t - i;
    return { re: kose[i][0] + (kose[i + 1][0] - kose[i][0]) * u, im: kose[i][1] + (kose[i + 1][1] - kose[i][1]) * u };
  };
}

/** Görünen bölgeye 7 × 7 dağılmış küçük kareler (açı korunuyor mu diye bakmak için). */
export function kucukKareler(g: KGorunum, n = 7): SekilYolu[] {
  const W = g.x1 - g.x0;
  const H = g.y1 - g.y0;
  const s = Math.min(W, H) / (n * 3.2);
  const y: SekilYolu[] = [];
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++)
      y.push({ aile: 'kucuk', yol: kareYolu(g.x0 + (W * (i + 0.5)) / n, g.y0 + (H * (j + 0.5)) / n, s), t0: 0, t1: 4 });
  return y;
}

/** Fareyle çizilen noktaları (z düzleminde) bir yola çevirir: t ∈ [0, n − 1], noktalar arası doğru. */
export function cizimYolu(noktalar: K[]): SekilYolu {
  const n = noktalar.length;
  return {
    aile: 'cizim',
    yol: (t) => {
      const i = Math.min(n - 2, Math.max(0, Math.floor(t)));
      const u = t - i;
      const a = noktalar[i];
      const b = noktalar[i + 1];
      return { re: a.re + (b.re - a.re) * u, im: a.im + (b.im - a.im) * u };
    },
    t0: 0,
    t1: n - 1,
  };
}

/** 1, 2, 5 × 10ⁿ */
function guzel(x: number): number {
  const u = 10 ** Math.floor(Math.log10(x));
  const o = x / u;
  return (o > 5 ? 10 : o > 2 ? 5 : o > 1 ? 2 : 1) * u;
}

/** Bir parça listesinin (w düzleminde) %2–%98 sınır kutusu: sağ düzlemi sığdırmak için. */
export function sinirKutusu(parcalar: number[][], pay = 0.08): KGorunum | null {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const p of parcalar)
    for (let i = 0; i < p.length; i += 2) {
      xs.push(p[i]);
      ys.push(p[i + 1]);
    }
  if (xs.length < 4) return null;
  xs.sort((a, b) => a - b);
  ys.sort((a, b) => a - b);
  const q = (a: number[], f: number) => a[Math.min(a.length - 1, Math.max(0, Math.round(f * (a.length - 1))))];
  let [x0, x1, y0, y1] = [q(xs, 0.02), q(xs, 0.98), q(ys, 0.02), q(ys, 0.98)];
  if (x1 - x0 < 1e-9) [x0, x1] = [x0 - 1, x1 + 1];
  if (y1 - y0 < 1e-9) [y0, y1] = [y0 - 1, y1 + 1];
  const px = (x1 - x0) * pay;
  const py = (y1 - y0) * pay;
  return { x0: x0 - px, x1: x1 + px, y0: y0 - py, y1: y1 + py };
}

/**
 * Sağ düzlemin başlangıç görünümü: sol bölgeye düzgün dağılmış noktaların görüntüsünün %5–%95
 * aralığı (birkaç nokta kutba yakın düşüp sonsuza gitse de kutu makul kalsın diye uçlar atılıyor).
 */
export function goruntuKutusu(f: KF, b: KGorunum, n = 29): KGorunum | null {
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const w = f({ re: b.x0 + ((b.x1 - b.x0) * (i + 0.5)) / n, im: b.y0 + ((b.y1 - b.y0) * (j + 0.5)) / n });
      if (sonlu(w)) {
        xs.push(w.re);
        ys.push(w.im);
      }
    }
  if (xs.length < 8) return null;
  xs.sort((a, c) => a - c);
  ys.sort((a, c) => a - c);
  const q = (a: number[], t: number) => a[Math.round(t * (a.length - 1))];
  let [x0, x1, y0, y1] = [q(xs, 0.05), q(xs, 0.95), q(ys, 0.05), q(ys, 0.95)];
  const m = Math.max(x1 - x0, y1 - y0, 1e-9);
  if (x1 - x0 < m * 0.2) [x0, x1] = [(x0 + x1) / 2 - m * 0.1, (x0 + x1) / 2 + m * 0.1];
  if (y1 - y0 < m * 0.2) [y0, y1] = [(y0 + y1) / 2 - m * 0.1, (y0 + y1) / 2 + m * 0.1];
  const px = (x1 - x0) * 0.15;
  const py = (y1 - y0) * 0.15;
  return { x0: x0 - px, x1: x1 + px, y0: y0 - py, y1: y1 + py };
}

// ---------------------------------------------------------------------------------------------
//  Renkli alan
// ---------------------------------------------------------------------------------------------

/**
 * w = f(z)'nin rengi: ton (hue) arg w'den (0 kırmızı, 2π/3 yeşil, 4π/3 mavi; arg = π camgöbeği),
 * parlaklık |w|'den: 0'da siyah, ∞'da beyaz, |w| = 1'de orta. Üstüne |w|'nin 2'nin kuvvetlerinde
 * ince halkalar (büyüklüğün nasıl değiştiği görünsün diye). Dönüş [r, g, b], 0–255.
 */
export function alanRengi(w: K, halka = true): [number, number, number] {
  const m = mutlak(w);
  if (!Number.isFinite(m)) return Number.isNaN(m) ? [60, 60, 60] : [255, 255, 255];
  const h = ((arg(w) / (2 * Math.PI)) % 1 + 1) % 1;
  // Parlaklık: (2/π) atan(|w|^0.5) → 0..1 ; uçları biraz kısıyoruz ki renk görünsün
  let l = 0.06 + 0.88 * ((2 / Math.PI) * Math.atan(Math.sqrt(m)));
  if (halka && m > 0) {
    const t = Math.log2(m);
    const kesir = t - Math.floor(t);
    l *= 0.86 + 0.14 * kesir;
  }
  return hsl(h, 0.9, l);
}

/** HSL → RGB (0–255) */
export function hsl(h: number, s: number, l: number): [number, number, number] {
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const c = (t: number) => {
    t = ((t % 1) + 1) % 1;
    const v = t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p;
    return Math.round(v * 255);
  };
  return [c(h + 1 / 3), c(h), c(h - 1 / 3)];
}

/** Tuvalin piksellerini renkli alanla doldurur (RGBA dizisi). `adim`: kaç pikselde bir hesap. */
export function alanBoya(f: KF, g: KGorunum, W: number, H: number, veri: Uint8ClampedArray, adim = 1, halka = true) {
  for (let j = 0; j < H; j += adim) {
    const y = g.y1 - ((j + adim / 2) / H) * (g.y1 - g.y0);
    for (let i = 0; i < W; i += adim) {
      const x = g.x0 + ((i + adim / 2) / W) * (g.x1 - g.x0);
      const [r, gg, b] = alanRengi(f({ re: x, im: y }), halka);
      for (let jj = j; jj < Math.min(H, j + adim); jj++)
        for (let ii = i; ii < Math.min(W, i + adim); ii++) {
          const o = (jj * W + ii) * 4;
          veri[o] = r;
          veri[o + 1] = gg;
          veri[o + 2] = b;
          veri[o + 3] = 255;
        }
    }
  }
}

// ---------------------------------------------------------------------------------------------
//  Sıfırlar ve kutuplar
// ---------------------------------------------------------------------------------------------

export interface Nokta {
  z: K;
  /** Sıfırda/kutupta mertebe (sargı sayısı) */
  mertebe: number;
}

/** -π..π'ye sar */
const sar = (a: number) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

/**
 * g'nin bölgedeki sıfırları. Bölge N × M hücreye bölünür; her hücrenin kenarı boyunca arg g'nin
 * toplam değişimi / 2π (sargı sayısı, argüman ilkesi) hücredeki sıfır sayısı eksi kutup sayısı.
 * Pozitif hücrenin ortasından Newton yöntemiyle sıfıra inilir; inemezse (sahte sargı, dal kesiği)
 * aday bırakılır. Mertebe = sargı sayısı.
 */
export function sifirBul(g: KF, b: KGorunum, N = 60, M = 0): Nokta[] {
  M ||= Math.max(8, Math.round((N * (b.y1 - b.y0)) / (b.x1 - b.x0)));
  // Izgara düğümleri tam sayılara (orijin gibi) denk gelmesin diye küçük bir kaydırma
  const kx = (b.x1 - b.x0) * 0.00731;
  const ky = (b.y1 - b.y0) * 0.00419;
  const x0 = b.x0 - kx;
  const y0 = b.y0 - ky;
  const dx = (b.x1 - b.x0 + 2 * kx) / N;
  const dy = (b.y1 - b.y0 + 2 * ky) / M;
  const z = (i: number, j: number): K => ({ re: x0 + i * dx, im: y0 + j * dy });
  const deger: K[] = [];
  for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) deger.push(g(z(i, j)));
  const v = (i: number, j: number) => deger[j * (N + 1) + i];
  /**
   * Bir kenar boyunca arg g'nin değişimi. Komşu iki değer arasında açı π/3'ten fazla dönüyorsa kenar
   * ikiye bölünür (sıfıra çok yakın geçen kenarda açı hızlı döner; sarmadan kaçırmamak için).
   */
  const kenar = (za: K, wa: K, zb: K, wb: K, d: number): number => {
    const fark = sar(arg(wb) - arg(wa));
    // Değer çok değişmiyorsa (göreli) açı da çok dönmemiştir; değişiyorsa sarılmış fark yanıltabilir
    // (çift sıfırın yanından geçen kenarda açı 1.9π döner, sarılınca −0.1π görünür).
    const goreli = mutlak(cikar(wb, wa)) / Math.min(mutlak(wa), mutlak(wb));
    if ((!(Math.abs(fark) > Math.PI / 4) && !(goreli > 0.4)) || d >= 14) return fark;
    const zm = { re: (za.re + zb.re) / 2, im: (za.im + zb.im) / 2 };
    const wm = g(zm);
    if (!sonlu(wm)) return NaN;
    return kenar(za, wa, zm, wm, d + 1) + kenar(zm, wm, zb, wb, d + 1);
  };
  // Yatay ve dikey kenarların değişimi (her kenar iki hücrede ortak; bir kez hesaplanır)
  const yatay: number[] = [];
  const dikey: number[] = [];
  for (let j = 0; j <= M; j++) for (let i = 0; i < N; i++) yatay.push(kenar(z(i, j), v(i, j), z(i + 1, j), v(i + 1, j), 0));
  for (let j = 0; j < M; j++) for (let i = 0; i <= N; i++) dikey.push(kenar(z(i, j), v(i, j), z(i, j + 1), v(i, j + 1), 0));
  const bulunan: Nokta[] = [];
  const olcek = Math.max(b.x1 - b.x0, b.y1 - b.y0);
  for (let cj = 0; cj < M; cj++)
    for (let ci = 0; ci < N; ci++) {
      // Saat yönünün tersine: alt kenar →, sağ kenar ↑, üst kenar ←, sol kenar ↓
      const s = yatay[cj * N + ci] + dikey[cj * (N + 1) + ci + 1] - yatay[(cj + 1) * N + ci] - dikey[cj * (N + 1) + ci];
      if (!Number.isFinite(s)) continue;
      const w = s / (2 * Math.PI);
      const n = Math.round(w);
      if (n < 1 || Math.abs(w - n) > 0.25) continue;
      const orta = { re: x0 + (ci + 0.5) * dx, im: y0 + (cj + 0.5) * dy };
      const kok = newton(g, orta);
      if (!kok) continue;
      if (Math.abs(kok.re - orta.re) > 2 * dx || Math.abs(kok.im - orta.im) > 2 * dy) continue;
      if (bulunan.some((q) => mutlak(cikar(q.z, kok)) < 1e-6 * Math.max(1, olcek))) continue;
      bulunan.push({ z: temizle(kok), mertebe: n });
    }
  return bulunan;
}

/** Çok küçük gerçek ya da sanal kısmı 0 yap (1e-17i gibi kalıntılar ekranda kötü görünüyor). */
const temizle = (z: K): K => ({
  re: Math.abs(z.re) < 1e-11 * Math.max(1, Math.abs(z.im)) ? 0 : z.re,
  im: Math.abs(z.im) < 1e-11 * Math.max(1, Math.abs(z.re)) ? 0 : z.im,
});

/** Newton: z ← z − g(z)/g'(z). Katlı sıfırda yavaş ama iniyor. */
function newton(g: KF, z: K): K | null {
  for (let i = 0; i < 80; i++) {
    const v = g(z);
    if (!sonlu(v)) return null;
    if (mutlak(v) === 0) return z;
    const d = kTurev(g, z);
    if (!sonlu(d) || mutlak(d) === 0) return null;
    const adim = bol(v, d);
    z = cikar(z, adim);
    if (mutlak(adim) < 1e-14 * Math.max(1, mutlak(z))) break;
  }
  const v = g(z);
  // Katlı sıfırda |g| çok hızlı küçülür; kabul ölçütü g'nin yakındaki büyüklüğüne göre
  const yakin = mutlak(g({ re: z.re + 1e-3, im: z.im }));
  return sonlu(v) && mutlak(v) <= 1e-9 * Math.max(1e-12, yakin) + 1e-300 ? z : mutlak(v) < 1e-13 ? z : null;
}

export function sifirlarKutuplar(f: KF, b: KGorunum, N = 56): { sifirlar: Nokta[]; kutuplar: Nokta[] } {
  const sifirlar = sifirBul(f, b, N);
  const kutuplar = sifirBul((z) => bol(k(1), f(z)), b, N);
  return { sifirlar, kutuplar };
}

// ---------------------------------------------------------------------------------------------
//  Tekil noktalar
// ---------------------------------------------------------------------------------------------

export type TekilTur = 'kutup' | 'dal' | 'esasli';
export interface Tekil {
  z: K;
  tur: TekilTur;
  /** kutupta mertebe */
  mertebe?: number;
}

/** Ağacın alt ifadelerinden, sıfırları tekil nokta adayı olan fonksiyonlar. */
function adayKaynaklari(agac: Dugum, derle: (d: Dugum) => KF): KF[] {
  const g: KF[] = [];
  const bir = k(1);
  const yuru = (d: Dugum) => {
    switch (d.tur) {
      case 'tekli':
      case 'faktoriyel':
        yuru(d.arg);
        return;
      case 'ikili': {
        yuru(d.sol);
        yuru(d.sag);
        if (d.islec === '/') g.push(derle(d.sag));
        if (d.islec === '^') {
          const sabitUs = !adlar(d.sag).has('z');
          const us = sabitUs ? derle(d.sag)(k(0)) : null;
          if (!(us && us.im === 0 && Number.isInteger(us.re) && us.re >= 0)) g.push(derle(d.sol));
        }
        return;
      }
      case 'cagri': {
        d.argumanlar.forEach(yuru);
        const [u, b] = d.argumanlar.map(derle);
        switch (d.ad) {
          case 'ln':
          case 'log':
          case 'sqrt':
            g.push(u);
            if (b) g.push(b, (z) => cikar(b(z), bir));
            break;
          case 'tan':
          case 'sec':
            g.push((z) => cos(u(z)));
            break;
          case 'cot':
          case 'csc':
            g.push((z) => sin(u(z)));
            break;
          case 'tanh':
            g.push((z) => cosh(u(z)));
            break;
          case 'asin':
          case 'acos':
          case 'atanh':
          case 'acosh':
            g.push((z) => cikar(bir, carp(u(z), u(z))));
            break;
          case 'atan':
          case 'asinh':
            g.push((z) => topla(bir, carp(u(z), u(z))));
            break;
        }
        return;
      }
      default:
        return;
    }
  };
  yuru(agac);
  return g;
}

/**
 * p'nin çevresinde f'ye bakıp türünü söyler: iki küçük çemberde (r₁ = 10⁻³, r₂ = 10⁻⁵, |p|'ye göre)
 * en büyük |f|. |f| r⁻ᵐ gibi büyüyorsa m. mertebeden kutup. Taşıyorsa esaslı tekil nokta. Büyümüyorsa
 * çember üstünde komşu değerler arasında sıçrama var mı: varsa dal noktası (dönünce aynı değere
 * gelinmiyor). Hiçbiri değilse düzgün nokta (sin z / z'nin 0'ı gibi kaldırılabilir): null.
 */
export function tekilTuru(f: KF, p: K): Tekil | null {
  const s = Math.max(1, mutlak(p));
  const r1 = 1e-3 * s;
  const r2 = 1e-5 * s;
  const cember = (r: number) => Array.from({ length: 96 }, (_, j) => f({ re: p.re + r * Math.cos(((j + 0.5) * Math.PI) / 48), im: p.im + r * Math.sin(((j + 0.5) * Math.PI) / 48) }));
  const c1 = cember(r1);
  const c2 = cember(r2);
  if (!c1.every(sonlu) || !c2.every(sonlu)) return { z: p, tur: 'esasli' };
  const M1 = Math.max(...c1.map(mutlak));
  const M2 = Math.max(...c2.map(mutlak));
  const m = Math.log(M2 / M1) / Math.log(r1 / r2);
  if (m > 0.5) {
    const n = Math.round(m);
    if (Math.abs(m - n) < 0.15 && n <= 12) return { z: p, tur: 'kutup', mertebe: n };
    return { z: p, tur: 'esasli' };
  }
  // Komşu farklar: en büyüğü ortancanın çok üstündeyse sıçrama var
  const farklar = c2.map((w, j) => mutlak(cikar(c2[(j + 1) % c2.length], w))).sort((a, b) => a - b);
  const ortanca = farklar[farklar.length >> 1];
  const enBuyuk = farklar[farklar.length - 1];
  if (enBuyuk > 6 * ortanca && enBuyuk > 1e-12 * Math.max(1, M2)) return { z: p, tur: 'dal' };
  // log gibi: ortalama |f| r'ye göre logaritmik büyüyor ama sıçrama komşu farklara göre... (yukarıda yakalandı)
  return null;
}

/**
 * f'nin bölgedeki tekil noktaları. Adaylar ifadeden: paydanın sıfırları, log/√/kuvvetin
 * argümanının sıfırları, tan'ın cos(u) = 0 yerleri, asin'in u = ±1'i… Her aday tekilTuru ile
 * sınanır (sin z / z'nin 0'ı aday ama tekil değil).
 */
export function tekilNoktalar(agac: Dugum, p: Parametreler, b: KGorunum, N = 48): Tekil[] {
  const params = [...adlar(agac)].filter((a) => a !== 'z' && !Object.hasOwn(KSABITLER, a));
  const deg: Record<string, K> = Object.fromEntries(params.map((a) => [a, k(p[a] ?? 1)]));
  const derle = (d: Dugum): KF => {
    const c = kDerleAgac(d, ['z', ...params]);
    const g = { ...deg, z: k(0) };
    return (z) => {
      g.z = z;
      return c.hesapla(g);
    };
  };
  const f = derle(agac);
  const sonuc: Tekil[] = [];
  const olcek = Math.max(b.x1 - b.x0, b.y1 - b.y0);
  for (const g of adayKaynaklari(agac, derle))
    for (const a of sifirBul(g, b, N)) {
      if (sonuc.some((t) => mutlak(cikar(t.z, a.z)) < 1e-6 * Math.max(1, olcek))) continue;
      const t = tekilTuru(f, a.z);
      if (t) sonuc.push(t);
    }
  return sonuc;
}

// ---------------------------------------------------------------------------------------------
//  Dal kesikleri
// ---------------------------------------------------------------------------------------------

/**
 * Kesik kaynakları: her biri için c(z) öyle ki kesik = { Im c = 0 ve Re c < 0 }.
 *   log u, √u, u^(tam sayı olmayan)  → c = u
 *   asin u, acos u, atanh u          → c = 1 − u²   (u gerçek, |u| ≥ 1)
 *   acosh u                          → c = u − 1    (u gerçek, u ≤ 1)
 *   atan u, asinh u                  → c = 1 + u²   (u sanal eksende, |Im u| ≥ 1)
 */
function kesikKaynaklari(agac: Dugum, derle: (d: Dugum) => KF): KF[] {
  const c: KF[] = [];
  const bir = k(1);
  const yuru = (d: Dugum) => {
    switch (d.tur) {
      case 'tekli':
      case 'faktoriyel':
        return yuru(d.arg);
      case 'ikili': {
        yuru(d.sol);
        yuru(d.sag);
        if (d.islec === '^') {
          const us = adlar(d.sag).has('z') ? null : derle(d.sag)(k(0));
          if (!(us && us.im === 0 && Number.isInteger(us.re))) c.push(derle(d.sol));
        }
        return;
      }
      case 'cagri': {
        d.argumanlar.forEach(yuru);
        const [u, b] = d.argumanlar.map(derle);
        if (['ln', 'log', 'sqrt'].includes(d.ad)) {
          c.push(u);
          if (b) c.push(b);
        } else if (['asin', 'acos', 'atanh'].includes(d.ad)) c.push((z) => cikar(bir, carp(u(z), u(z))));
        else if (d.ad === 'acosh') c.push((z) => cikar(u(z), bir));
        else if (['atan', 'asinh'].includes(d.ad)) c.push((z) => topla(bir, carp(u(z), u(z))));
        return;
      }
      default:
        return;
    }
  };
  yuru(agac);
  return c;
}

/**
 * Dal kesiklerini çizgi parçaları olarak verir: [x1, y1, x2, y2, …] (z düzleminde).
 * Her kaynak için Im c = 0 eğrisi kareler yürüyüşüyle (marching squares) bulunur; sadece Re c < 0
 * olan parçalar tutulur.
 */
export function dalKesikleri(agac: Dugum, p: Parametreler, g: KGorunum, N = 120): number[] {
  const params = [...adlar(agac)].filter((a) => a !== 'z' && !Object.hasOwn(KSABITLER, a));
  const deg: Record<string, K> = Object.fromEntries(params.map((a) => [a, k(p[a] ?? 1)]));
  const derle = (d: Dugum): KF => {
    const c = kDerleAgac(d, ['z', ...params]);
    const gg = { ...deg, z: k(0) };
    return (z) => {
      gg.z = z;
      return c.hesapla(gg);
    };
  };
  const M = Math.max(8, Math.round((N * (g.y1 - g.y0)) / (g.x1 - g.x0)));
  const dx = (g.x1 - g.x0) / N;
  const dy = (g.y1 - g.y0) / M;
  // Kaydırma: kesik tam ızgara çizgisinin üstünde (gerçek eksen gibi) olmasın
  const ox = g.x0 + dx * 0.0137;
  const oy = g.y0 + dy * 0.0291;
  const out: number[] = [];
  for (const c of kesikKaynaklari(agac, derle)) {
    const V: K[] = [];
    for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) V.push(c({ re: ox + i * dx, im: oy + j * dy }));
    const v = (i: number, j: number) => V[j * (N + 1) + i];
    for (let j = 0; j < M; j++)
      for (let i = 0; i < N; i++) {
        const kose: [number, number, K][] = [
          [i, j, v(i, j)],
          [i + 1, j, v(i + 1, j)],
          [i + 1, j + 1, v(i + 1, j + 1)],
          [i, j + 1, v(i, j + 1)],
        ];
        if (!kose.every((q) => sonlu(q[2]))) continue;
        const kes: [number, number][] = [];
        for (let e = 0; e < 4; e++) {
          const [ia, ja, a] = kose[e];
          const [ib, jb, bb] = kose[(e + 1) % 4];
          if ((a.im > 0 && bb.im > 0) || (a.im < 0 && bb.im < 0) || (a.im === 0 && bb.im === 0)) continue;
          const t = a.im / (a.im - bb.im);
          const x = ox + (ia + (ib - ia) * t) * dx;
          const y = oy + (ja + (jb - ja) * t) * dy;
          // İşaret değişimi gerçekten bir sıfırdan mı (kutuptan, ±∞'dan geçerek değil) ve Re c < 0 mı
          const cz = c({ re: x, im: y });
          if (!sonlu(cz) || !(cz.re < 0) || Math.abs(cz.im) > Math.max(Math.abs(a.im), Math.abs(bb.im))) continue;
          kes.push([x, y]);
        }
        if (kes.length >= 2) out.push(kes[0][0], kes[0][1], kes[1][0], kes[1][1]);
        if (kes.length === 4) out.push(kes[2][0], kes[2][1], kes[3][0], kes[3][1]);
      }
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
//  Hazır örnekler
// ---------------------------------------------------------------------------------------------

export type KMod = 'sayilar' | 'donusum';
export type Islem = 'toplam' | 'fark' | 'carpim' | 'bolum' | 'eslenik' | 'ters' | 'kuvvet' | 'kok' | 'euler';
export const ISLEMLER: { id: Islem; ad: string }[] = [
  { id: 'toplam', ad: 'z₁ + z₂' },
  { id: 'fark', ad: 'z₁ − z₂' },
  { id: 'carpim', ad: 'z₁ · z₂' },
  { id: 'bolum', ad: 'z₁ / z₂' },
  { id: 'eslenik', ad: 'z̄ ' },
  { id: 'ters', ad: '1/z' },
  { id: 'kuvvet', ad: 'zⁿ' },
  { id: 'kok', ad: 'ⁿ√z' },
  { id: 'euler', ad: 'e^(iθ)' },
];

export interface KOrnek {
  id: string;
  ad: string;
  mod: KMod;
  /** sayılar modunda */
  islem?: Islem;
  z1?: [number, number];
  z2?: [number, number];
  n?: number;
  /** dönüşüm modunda */
  f?: string;
  parametreler?: Parametreler;
  izgara?: Izgara;
  alan?: boolean;
  gor?: [number, number, number, number];
}

export const KORNEKLER: KOrnek[] = [
  { id: 'carpim', ad: 'Çarpım: açılar toplanır', mod: 'sayilar', islem: 'carpim', z1: [1.2, 0.7], z2: [0.6, 1.1] },
  { id: 'toplam', ad: 'Toplam: paralelkenar', mod: 'sayilar', islem: 'toplam', z1: [1.5, 0.5], z2: [0.4, 1.3] },
  { id: 'kuvvet', ad: 'zⁿ: sarmal', mod: 'sayilar', islem: 'kuvvet', z1: [0.95, 0.35], n: 8 },
  { id: 'kok', ad: 'n. kökler', mod: 'sayilar', islem: 'kok', z1: [1, 1], n: 5 },
  { id: 'euler', ad: 'Euler: e^(iθ)', mod: 'sayilar', islem: 'euler' },
  { id: 'kare', ad: 'w = z²', mod: 'donusum', f: 'z^2', izgara: 'kartezyen' },
  { id: 'ters', ad: 'w = 1/z', mod: 'donusum', f: '1/z', izgara: 'kartezyen' },
  { id: 'exp', ad: 'w = eᶻ', mod: 'donusum', f: 'exp(z)', izgara: 'kartezyen', gor: [-2, 2, -3.5, 3.5] },
  { id: 'sin', ad: 'w = sin z', mod: 'donusum', f: 'sin(z)', izgara: 'kartezyen', gor: [-3.5, 3.5, -1.5, 1.5] },
  { id: 'mobius', ad: 'w = (z − 1)/(z + 1)', mod: 'donusum', f: '(z - 1)/(z + 1)', izgara: 'kutupsal' },
  { id: 'jukovski', ad: 'w = z + 1/z (Jukovski)', mod: 'donusum', f: 'z + 1/z', izgara: 'kutupsal' },
  { id: 'log', ad: 'w = log z', mod: 'donusum', f: 'log(z)', izgara: 'kutupsal' },
  { id: 'kok2', ad: 'w = √z', mod: 'donusum', f: 'sqrt(z)', izgara: 'kartezyen' },
  { id: 'kup', ad: 'Renkli alan: z³ − 1', mod: 'donusum', f: 'z^3 - 1', alan: true },
  { id: 'lorentz', ad: 'Renkli alan: 1/(1 + z²)', mod: 'donusum', f: '1/(1 + z^2)', alan: true },
  { id: 'karisik', ad: 'Renkli alan: (z² − 1)(z − 2 − i)²/(z² + 2 + 2i)', mod: 'donusum', f: '(z^2 - 1)*(z - 2 - i)^2/(z^2 + 2 + 2i)', alan: true, gor: [-3, 3, -3, 3] },
  { id: 'esasli', ad: 'Renkli alan: e^(1/z)', mod: 'donusum', f: 'exp(1/z)', alan: true, gor: [-1, 1, -1, 1] },
  { id: 'param', ad: 'w = z² + c (c kaydırıcı)', mod: 'donusum', f: 'z^2 + c', parametreler: { c: -0.5 }, izgara: 'kutupsal' },
];
export const kOrnekBul = (id: string) => KORNEKLER.find((o) => o.id === id);
