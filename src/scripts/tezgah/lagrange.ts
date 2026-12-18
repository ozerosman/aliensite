// Lagrange çarpanları aracının saf hesap tarafı: DOM yok, tuval yok; testler doğrudan bunu çağırır.
//
// f(x, y)'nin g(x, y) = c eğrisi üstündeki uç değerleri. Uç noktada f'nin seviye eğrisi kısıta
// teğet, yani ∇f ∥ ∇g: ∇f = λ∇g. Burada:
//   1. kısıt eğrisi ızgarada yürünerek bulunur (yuruyus.ts → konturlar), parçalar zincirlenir,
//      her nokta Newton ile g = c üstüne oturtulur;
//   2. eğri boyunca Φ = f_x g_y − f_y g_x (gradyanların çapraz çarpımı) işaret değiştirince
//      ikiye bölmeyle kök bulunur: kritik nokta;
//   3. λ = (∇f·∇g)/|∇g|² (paralelse tam λ).
import { ayristir, adlar, derleAgac, latexYaz, turevAl, TurevYok, FONKSIYONLAR, SABITLER, MatHata, type Dugum } from '../mat/index.ts';
import { parametreAdiMi } from './fonksiyon.ts';
import { konturlar } from './yuruyus.ts';

export type Parametreler = Record<string, number>;
export type F2 = (x: number, y: number) => number;

export interface Alan2 {
  kaynak: string;
  agac: Dugum;
  latex: string;
  parametreler: string[];
  /** Değer ve gradyan (sembolik türev, olmazsa merkezi fark). */
  bagla(p: Parametreler): { f: F2; grad: (x: number, y: number) => [number, number]; sembolik: boolean };
}

/** f(x, y) ya da g(x, y) kutusu: değişkenler x ve y, diğer tek harfler parametre. */
export function alanDerle(kaynak: string, ad = 'f'): Alan2 {
  if (!kaynak.trim()) throw new MatHata('Kutu boş.', 0, 1, kaynak);
  const agac = ayristir(kaynak, (a) => Object.hasOwn(FONKSIYONLAR, a));
  const parametreler: string[] = [];
  for (const a of adlar(agac)) {
    if (a === 'x' || a === 'y' || Object.hasOwn(SABITLER, a)) continue;
    if (!parametreAdiMi(a)) throw new MatHata(`'${a}' tanınmayan bir ad; değişkenler x ve y, parametreler tek harf (a, b, c).`, 0, kaynak.length, kaynak);
    if (a === 'c') throw new MatHata("'c' kısıtın sağ tarafı (kaydırıcı); parametre adı olarak başka bir harf kullan.", 0, kaynak.length, kaynak);
    parametreler.push(a);
  }
  const izinli = ['x', 'y', ...parametreler];
  const d = derleAgac(agac, { degiskenler: izinli }, kaynak);
  const deneme = d.hesapla(Object.fromEntries(izinli.map((a) => [a, 0.5])));
  if (typeof deneme !== 'number') throw new MatHata(`${ad}(x, y) bir sayı olmalı.`, 0, kaynak.length, kaynak);
  let tx: ReturnType<typeof derleAgac> | null = null;
  let ty: ReturnType<typeof derleAgac> | null = null;
  try {
    tx = derleAgac(turevAl(agac, 'x'), { degiskenler: izinli });
    ty = derleAgac(turevAl(agac, 'y'), { degiskenler: izinli });
  } catch (e) {
    if (!(e instanceof TurevYok)) throw e;
  }
  return {
    kaynak,
    agac,
    latex: latexYaz(agac),
    parametreler,
    bagla(p) {
      const g: Record<string, number> = { x: 0, y: 0 };
      for (const a of parametreler) g[a] = p[a] ?? 1;
      const f: F2 = (x, y) => {
        g.x = x;
        g.y = y;
        const v = d.hesapla(g);
        return typeof v === 'number' ? v : NaN;
      };
      if (tx && ty) {
        const gx = tx;
        const gy = ty;
        return {
          f,
          sembolik: true,
          grad: (x, y) => {
            g.x = x;
            g.y = y;
            const a = gx.hesapla(g);
            const b = gy.hesapla(g);
            return [typeof a === 'number' ? a : NaN, typeof b === 'number' ? b : NaN];
          },
        };
      }
      return {
        f,
        sembolik: false,
        grad: (x, y) => {
          const h = 1e-6 * Math.max(1, Math.abs(x), Math.abs(y));
          return [(f(x + h, y) - f(x - h, y)) / (2 * h), (f(x, y + h) - f(x, y - h)) / (2 * h)];
        },
      };
    },
  };
}

export interface Bolge {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

export interface Zincir {
  /** [x, y, x, y, …] */
  nokta: number[];
  kapali: boolean;
  /** Her noktaya kadar yay uzunluğu */
  yay: number[];
  uzunluk: number;
}

type Takim = { f: F2; grad: (x: number, y: number) => [number, number] };

/** g = c eğrisini Newton ile düzeltilmiş nokta olarak döndürür (başaramazsa verilen nokta). */
export function kisitaOturt(G: Takim, c: number, x: number, y: number, tur = 6): [number, number] {
  for (let i = 0; i < tur; i++) {
    const v = G.f(x, y) - c;
    const [gx, gy] = G.grad(x, y);
    const n2 = gx * gx + gy * gy;
    if (!(n2 > 1e-24) || !Number.isFinite(v)) break;
    x -= (v * gx) / n2;
    y -= (v * gy) / n2;
    if (Math.abs(v) < 1e-14) break;
  }
  return [x, y];
}

/** g(x, y) = c eğrisinin parçalarını bölge içinde zincirler. Izgara nx × ny. */
export function kisitZincirleri(G: Takim, c: number, b: Bolge, nx = 220, ny = 160): Zincir[] {
  const dx = (b.x1 - b.x0) / (nx - 1);
  const dy = (b.y1 - b.y0) / (ny - 1);
  const deger = new Float64Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) deger[i + nx * j] = G.f(b.x0 + i * dx, b.y0 + j * dy);
  const seg = konturlar(deger, nx, ny, c);
  const p = (u: number, v: number): [number, number] => [b.x0 + u * dx, b.y0 + v * dy];
  const anahtar = (u: number, v: number) => `${Math.round(u * 1e5)},${Math.round(v * 1e5)}`;
  const adet = seg.length / 4;
  // Uç nokta → bu uçta biten parçalar
  const uclar = new Map<string, number[]>();
  for (let s = 0; s < adet; s++) {
    for (const e of [0, 1]) {
      const k = anahtar(seg[4 * s + 2 * e], seg[4 * s + 2 * e + 1]);
      (uclar.get(k) ?? uclar.set(k, []).get(k)!).push(s);
    }
  }
  const kullanildi = new Uint8Array(adet);
  const sonuc: Zincir[] = [];
  const uc = (s: number, e: number): [number, number] => [seg[4 * s + 2 * e], seg[4 * s + 2 * e + 1]];
  /** s0 parçasını e0. ucundan başlayıp öbür ucuna, orada birleşen parçalarla devam ederek yürür. */
  const yuru = (s0: number, e0: number): [number, number][] => {
    const noktalar: [number, number][] = [uc(s0, e0)];
    let s = s0;
    let e = e0;
    for (;;) {
      const [u, v] = uc(s, 1 - e);
      noktalar.push([u, v]);
      const k = anahtar(u, v);
      const sonraki = (uclar.get(k) ?? []).find((t) => !kullanildi[t]);
      if (sonraki === undefined) return noktalar;
      kullanildi[sonraki] = 1;
      e = anahtar(...uc(sonraki, 0)) === k ? 0 : 1;
      s = sonraki;
    }
  };
  for (let s = 0; s < adet; s++) {
    if (kullanildi[s]) continue;
    kullanildi[s] = 1;
    const ileri = yuru(s, 0);
    // Öbür yön: s'nin 0. ucunda birleşen parçadan geriye doğru
    let geri: [number, number][] = [];
    const k0 = anahtar(...uc(s, 0));
    const onceki = (uclar.get(k0) ?? []).find((t) => !kullanildi[t]);
    if (onceki !== undefined) {
      kullanildi[onceki] = 1;
      geri = yuru(onceki, anahtar(...uc(onceki, 0)) === k0 ? 0 : 1);
    }
    // geri[0] ile ileri[0] aynı (ortak) nokta
    const hepsi = [...geri.slice(1).reverse(), ...ileri];
    const kapali = hepsi.length > 3 && Math.hypot(hepsi[0][0] - hepsi.at(-1)![0], hepsi[0][1] - hepsi.at(-1)![1]) < 1e-6;
    const gercek: number[] = [];
    for (const [u, v] of hepsi) {
      const [x, y] = kisitaOturt(G, c, ...p(u, v));
      gercek.push(x, y);
    }
    if (gercek.length < 6) continue;
    const yay = [0];
    for (let i = 2; i < gercek.length; i += 2) yay.push(yay.at(-1)! + Math.hypot(gercek[i] - gercek[i - 2], gercek[i + 1] - gercek[i - 1]));
    sonuc.push({ nokta: gercek, kapali, yay, uzunluk: yay.at(-1)! });
  }
  return sonuc;
}

export interface Kritik {
  x: number;
  y: number;
  f: number;
  /** ∇f = λ∇g'deki λ */
  lambda: number;
  tur: 'maks' | 'min' | 'eyer';
  /** gradyanlar ne kadar paralel: |∇f × ∇g| / (|∇f||∇g|) (0 = tam paralel) */
  paralellik: number;
  zincir: number;
}

/** Zincirin i. ve i+1. noktası arasında t ∈ [0, 1] ile nokta (kısıta oturtulmuş). */
function aradaki(G: Takim, c: number, z: Zincir, i: number, t: number): [number, number] {
  const n = z.nokta.length / 2;
  const a = i % n;
  const b = (i + 1) % n;
  const x = z.nokta[2 * a] + t * (z.nokta[2 * b] - z.nokta[2 * a]);
  const y = z.nokta[2 * a + 1] + t * (z.nokta[2 * b + 1] - z.nokta[2 * a + 1]);
  return kisitaOturt(G, c, x, y, 8);
}

/** Kısıt boyunca bütün kritik noktalar (verilen bölgede görünen eğri parçalarında). */
export function kritikNoktalar(F: Takim, G: Takim, c: number, zincirler: Zincir[]): Kritik[] {
  const cikis: Kritik[] = [];
  const phi = (x: number, y: number) => {
    const [fx, fy] = F.grad(x, y);
    const [gx, gy] = G.grad(x, y);
    return fx * gy - fy * gx;
  };
  zincirler.forEach((z, zi) => {
    const n = z.nokta.length / 2;
    const adet = z.kapali ? n - 1 : n - 1;
    const degerler: number[] = [];
    for (let i = 0; i < n; i++) degerler.push(phi(z.nokta[2 * i], z.nokta[2 * i + 1]));
    for (let i = 0; i < adet; i++) {
      const p0 = degerler[i];
      const p1 = degerler[i + 1];
      if (!(Number.isFinite(p0) && Number.isFinite(p1))) continue;
      if (!((p0 < 0 && p1 > 0) || (p0 > 0 && p1 < 0) || p0 === 0)) continue;
      // Gradyanı sıfır olan (tekil) yerlerde Φ da sıfır: eğri ucundaki yapay sıfırları ele
      let lo = 0;
      let hi = 1;
      let plo = p0;
      if (p0 !== 0)
        for (let k = 0; k < 50; k++) {
          const m = (lo + hi) / 2;
          const [x, y] = aradaki(G, c, z, i, m);
          const pm = phi(x, y);
          if ((pm < 0) === (plo < 0)) [lo, plo] = [m, pm];
          else hi = m;
        }
      const t = (lo + hi) / 2;
      const [x, y] = aradaki(G, c, z, i, p0 === 0 ? 0 : t);
      const [fx, fy] = F.grad(x, y);
      const [gx, gy] = G.grad(x, y);
      const gg = gx * gx + gy * gy;
      if (!(gg > 1e-18)) continue;
      const fv = F.f(x, y);
      if (!Number.isFinite(fv)) continue;
      const lambda = (fx * gx + fy * gy) / gg;
      const fn = Math.hypot(fx, fy);
      const paralel = fn > 0 ? Math.abs(fx * gy - fy * gx) / (fn * Math.sqrt(gg)) : 0;
      // Aynı noktayı iki komşu aralıkta bulmayalım
      if (cikis.some((k) => k.zincir === zi && Math.hypot(k.x - x, k.y - y) < 1e-6 * Math.max(1, Math.abs(x) + Math.abs(y)))) continue;
      // Tür: kritik noktanın iki yanında f'nin değeri (yay uzunluğunda küçük adımla)
      const h = Math.max(1e-4 * z.uzunluk, 1e-6);
      const yan = (s: number) => {
        const [qx, qy] = kisitaOturt(G, c, x + s * h * (-gy / Math.sqrt(gg)), y + s * h * (gx / Math.sqrt(gg)), 8);
        return F.f(qx, qy);
      };
      const a = yan(-1);
      const b = yan(1);
      const tur = fv > a && fv > b ? 'maks' : fv < a && fv < b ? 'min' : 'eyer';
      cikis.push({ x, y, f: fv, lambda, tur, paralellik: paralel, zincir: zi });
    }
  });
  return cikis;
}

/** Zincir üstünde en yakın nokta (ekranda sürüklerken): zincir indeksi, yay uzunluğu, nokta. */
export function enYakin(G: Takim, c: number, zincirler: Zincir[], x: number, y: number): { zincir: number; s: number; x: number; y: number } | null {
  let en: { zincir: number; s: number; x: number; y: number; d: number } | null = null;
  zincirler.forEach((z, zi) => {
    const n = z.nokta.length / 2;
    for (let i = 0; i < n - 1; i++) {
      const ax = z.nokta[2 * i];
      const ay = z.nokta[2 * i + 1];
      const bx = z.nokta[2 * i + 2];
      const by = z.nokta[2 * i + 3];
      const vx = bx - ax;
      const vy = by - ay;
      const L2 = vx * vx + vy * vy;
      const t = L2 > 0 ? Math.min(1, Math.max(0, ((x - ax) * vx + (y - ay) * vy) / L2)) : 0;
      const px = ax + t * vx;
      const py = ay + t * vy;
      const d = Math.hypot(px - x, py - y);
      if (!en || d < en.d) en = { zincir: zi, s: z.yay[i] + t * Math.sqrt(L2), x: px, y: py, d };
    }
  });
  if (!en) return null;
  const e = en as { zincir: number; s: number; x: number; y: number };
  const [qx, qy] = kisitaOturt(G, c, e.x, e.y, 8);
  return { zincir: e.zincir, s: e.s, x: qx, y: qy };
}

/** Yay uzunluğu s'deki nokta (doğrusal ara değer, kısıta oturtulmuş). */
export function yaydaNokta(G: Takim, c: number, z: Zincir, s: number): [number, number] {
  const n = z.nokta.length / 2;
  const L = z.uzunluk;
  const ss = z.kapali ? ((s % L) + L) % L : Math.min(L, Math.max(0, s));
  let i = 0;
  while (i < n - 2 && z.yay[i + 1] < ss) i++;
  const t = z.yay[i + 1] === z.yay[i] ? 0 : (ss - z.yay[i]) / (z.yay[i + 1] - z.yay[i]);
  return aradaki(G, c, z, i, t);
}

/** Kısıt boyunca f: yay uzunluğuna göre (s, f) noktaları. */
export function kisitBoyuncaF(F: Takim, z: Zincir): { s: number[]; f: number[] } {
  const n = z.nokta.length / 2;
  const s: number[] = [];
  const f: number[] = [];
  for (let i = 0; i < n; i++) {
    s.push(z.yay[i]);
    f.push(F.f(z.nokta[2 * i], z.nokta[2 * i + 1]));
  }
  return { s, f };
}

/**
 * Gölge fiyat: c değişince en iyi değer ne kadar değişiyor? en büyük f'nin (ve en küçüğün) c'ye göre
 * değişim hızı, merkezi farkla. λ'ya eşit olmalı.
 */
export function golgeFiyat(
  F: Takim,
  G: Takim,
  c: number,
  bolge: Bolge,
  dc: number,
): { maks?: { dfdc: number; lambda: number }; min?: { dfdc: number; lambda: number } } {
  const coz = (cc: number) => {
    const z = kisitZincirleri(G, cc, bolge, 200, 150);
    return kritikNoktalar(F, G, cc, z);
  };
  const orta = coz(c);
  const ust = coz(c + dc);
  const alt = coz(c - dc);
  const sonuc: ReturnType<typeof golgeFiyat> = {};
  const uc = (liste: Kritik[], tur: 'maks' | 'min') => {
    const aday = liste.filter((k) => k.tur === tur);
    if (!aday.length) return undefined;
    return aday.reduce((a, b) => ((tur === 'maks') === (b.f > a.f) ? b : a));
  };
  for (const tur of ['maks', 'min'] as const) {
    const o = uc(orta, tur);
    const u = uc(ust, tur);
    const a = uc(alt, tur);
    if (o && u && a) sonuc[tur] = { dfdc: (u.f - a.f) / (2 * dc), lambda: o.lambda };
  }
  return sonuc;
}

// ------------------------------------------------------------------------------- Hazır örnekler

export interface LOrnek {
  id: string;
  ad: string;
  f: string;
  g: string;
  c: number;
  parametreler?: Parametreler;
  /** [x0, x1, y0, y1] */
  gor: [number, number, number, number];
  aciklama: string;
}

export const LORNEKLER: LOrnek[] = [
  { id: 'cember', ad: 'Çember üstünde x + y', f: 'x + y', g: 'x^2 + y^2', c: 1, gor: [-2, 2, -1.5, 1.5], aciklama: 'En büyük değer √2, en küçük −√2; λ = ±1/√2.' },
  { id: 'elips', ad: 'Elips üstünde xy', f: 'x*y', g: 'x^2/4 + y^2', c: 1, gor: [-3.2, 3.2, -2.4, 2.4], aciklama: 'Dört kritik nokta: ikisi en büyük (xy = 1), ikisi en küçük (xy = −1).' },
  { id: 'dikdortgen', ad: 'Sabit çevreli dikdörtgenin en büyük alanı', f: 'x*y', g: '2*(x + y)', c: 20, gor: [-1, 11, -1, 11], aciklama: 'Kenarlar x ve y, çevre 2(x + y) = c. En büyük alan kare olunca: x = y = c/4.' },
  { id: 'dogru', ad: 'Bir noktanın doğruya en yakın uzaklığı', f: '(x - a)^2 + (y - b)^2', g: 'x + 2*y', c: 1, parametreler: { a: 3, b: 1 }, gor: [-2, 6, -2.5, 3.5], aciklama: 'f noktaya (a, b) uzaklığın karesi, kısıt bir doğru. Seviye eğrileri (a, b) merkezli çemberler.' },
  { id: 'entropi', ad: 'Entropi, sabit toplam', f: '-(x*ln(x) + y*ln(y))', g: 'x + y', c: 1, gor: [-0.15, 1.35, -0.15, 1.05], aciklama: 'İki durumun olasılıkları x ve y, toplamları 1. Entropi eşit olasılıkta (1/2, 1/2) en büyük; değeri ln 2.' },
];
export const lOrnekBul = (id: string) => LORNEKLER.find((o) => o.id === id);
