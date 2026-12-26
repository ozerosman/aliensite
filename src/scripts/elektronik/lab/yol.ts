// KABLO YOLU (v0.38.0): iki uç arasında yalnız yatay ve dikey parçalardan oluşan yol bulur.
// Aday yollar (tek dirsek, iki dirsek, kaçış çıkıntılı) puanlanır: kısa olsun, parçaların üstünden geçmesin,
// başka kabloyla çakışmasın. Saf fonksiyonlar; DOM yok, test edilebilir.
import type { Kutu } from './parca-ciz.ts';

export type Nk = [number, number];

const kesisir = (a: Nk, b: Nk, k: Kutu, pay = 2): boolean => {
  const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]);
  return x1 > k.x0 + pay && x0 < k.x1 - pay && y1 > k.y0 + pay && y0 < k.y1 - pay;
};

/** İki dik doğru parçası kesişiyor mu (ortak uç sayılmaz). Aynı eksendeki üst üste binme de çakışmadır. */
export function parcaCakisma(a1: Nk, a2: Nk, b1: Nk, b2: Nk): number {
  const ah = a1[1] === a2[1], bh = b1[1] === b2[1];
  if (ah && bh) {
    if (Math.abs(a1[1] - b1[1]) > 3) return 0;
    const o = Math.min(Math.max(a1[0], a2[0]), Math.max(b1[0], b2[0])) - Math.max(Math.min(a1[0], a2[0]), Math.min(b1[0], b2[0]));
    return o > 2 ? 2 + o / 40 : 0;
  }
  if (!ah && !bh) {
    if (Math.abs(a1[0] - b1[0]) > 3) return 0;
    const o = Math.min(Math.max(a1[1], a2[1]), Math.max(b1[1], b2[1])) - Math.max(Math.min(a1[1], a2[1]), Math.min(b1[1], b2[1]));
    return o > 2 ? 2 + o / 40 : 0;
  }
  const [h1, h2, v1, v2] = ah ? [a1, a2, b1, b2] : [b1, b2, a1, a2];
  const x = v1[0], y = h1[1];
  return x > Math.min(h1[0], h2[0]) + 2 && x < Math.max(h1[0], h2[0]) - 2 && y > Math.min(v1[1], v2[1]) + 2 && y < Math.max(v1[1], v2[1]) - 2 ? 1 : 0;
}

export interface YolGirdi { a: Nk; b: Nk; engeller: Kutu[]; digerleri: Nk[][]; /** a'dan çıkış yönü: kutudan ya da aletten uzağa. */ cikisA?: Nk; cikisB?: Nk }

const sadelestir = (p: Nk[]): Nk[] => {
  const o: Nk[] = [];
  for (const q of p) {
    if (o.length && o[o.length - 1][0] === q[0] && o[o.length - 1][1] === q[1]) continue;
    o.push(q);
    while (o.length >= 3) {
      const [x, y, z] = o.slice(-3);
      if ((x[0] === y[0] && y[0] === z[0]) || (x[1] === y[1] && y[1] === z[1])) o.splice(o.length - 2, 1); else break;
    }
  }
  return o;
};

export function puan(p: Nk[], g: YolGirdi): number {
  let s = 0;
  for (let i = 0; i + 1 < p.length; i++) {
    s += Math.abs(p[i + 1][0] - p[i][0]) + Math.abs(p[i + 1][1] - p[i][1]);
    // ilk ve son parça kendi parçasının bacağında olabilir: uçlara 14 birim pay verilir
    const k0: Nk = i === 0 ? [p[0][0] + Math.sign(p[1][0] - p[0][0]) * 14, p[0][1] + Math.sign(p[1][1] - p[0][1]) * 14] : p[i];
    const n = p.length;
    const k1: Nk = i + 2 === n ? [p[n - 1][0] - Math.sign(p[n - 1][0] - p[n - 2][0]) * 14, p[n - 1][1] - Math.sign(p[n - 1][1] - p[n - 2][1]) * 14] : p[i + 1];
    for (const e of g.engeller) if (kesisir(k0, k1, e)) s += 400;
    for (const d of g.digerleri) for (let j = 0; j + 1 < d.length; j++) s += 60 * parcaCakisma(p[i], p[i + 1], d[j], d[j + 1]);
  }
  s += (p.length - 2) * 14;   // az dirsek
  return s;
}

/** En iyi yolu döndürür: ilk nokta a, son nokta b. */
export function yolBul(g: YolGirdi): Nk[] {
  const { a, b } = g;
  const adaylar: Nk[][] = [];
  const ekle = (...p: Nk[]) => adaylar.push(sadelestir([a, ...p, b]));
  ekle(); ekle([b[0], a[1]]); ekle([a[0], b[1]]);
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
  for (const dx of [0, -66, 66, -132, 132, -220, 220]) ekle([mx + dx, a[1]], [mx + dx, b[1]]);
  for (const dy of [0, -44, 44, -88, 88, -154, 154]) ekle([a[0], my + dy], [b[0], my + dy]);
  // kaçış çıkıntısı: uç jakta ya da kutu kenarındaysa önce dışarı
  const yanlar = (u: Nk, cik?: Nk): Nk | null => (cik ? [u[0] + cik[0] * 30, u[1] + cik[1] * 30] : null);
  const ea = yanlar(a, g.cikisA), eb = yanlar(b, g.cikisB);
  if (ea || eb) {
    const A = ea ?? a, B = eb ?? b;
    const bas: Nk[] = ea ? [ea] : [], son: Nk[] = eb ? [eb] : [];
    adaylar.push(sadelestir([a, ...bas, [B[0], A[1]], ...son, b]));
    adaylar.push(sadelestir([a, ...bas, [A[0], B[1]], ...son, b]));
    for (const dx of [-66, 0, 66]) adaylar.push(sadelestir([a, ...bas, [(A[0] + B[0]) / 2 + dx, A[1]], [(A[0] + B[0]) / 2 + dx, B[1]], ...son, b]));
  }
  let en = adaylar[0], ep = Infinity;
  for (const p of adaylar) {
    // bütün parçalar yatay ya da dik olmalı
    if (p.some((q, i) => i && q[0] !== p[i - 1][0] && q[1] !== p[i - 1][1])) continue;
    const s = puan(p, g);
    if (s < ep) { ep = s; en = p; }
  }
  return en;
}

/** Köşeleri yuvarlatılmış SVG yolu. r: köşe yarıçapı. */
export function yolMetni(p: Nk[], r = 9): string {
  if (p.length < 2) return '';
  let d = `M${p[0][0].toFixed(1)},${p[0][1].toFixed(1)}`;
  for (let i = 1; i < p.length - 1; i++) {
    const [x0, y0] = p[i - 1], [x1, y1] = p[i], [x2, y2] = p[i + 1];
    const l1 = Math.hypot(x1 - x0, y1 - y0), l2 = Math.hypot(x2 - x1, y2 - y1);
    const rr = Math.min(r, l1 / 2, l2 / 2);
    const ax = x1 - ((x1 - x0) / l1) * rr, ay = y1 - ((y1 - y0) / l1) * rr;
    const bx = x1 + ((x2 - x1) / l2) * rr, by = y1 + ((y2 - y1) / l2) * rr;
    d += ` L${ax.toFixed(1)},${ay.toFixed(1)} Q${x1.toFixed(1)},${y1.toFixed(1)} ${bx.toFixed(1)},${by.toFixed(1)}`;
  }
  const s = p[p.length - 1];
  return d + ` L${s[0].toFixed(1)},${s[1].toFixed(1)}`;
}
