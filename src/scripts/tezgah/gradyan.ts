// GRADYAN ARAZİSİ, saf hesap (v0.21.0): DOM yok. Testler: tests/gradyan.test.ts
export type F2 = (x: number, y: number) => number;
export type G2 = (x: number, y: number) => [number, number];

export interface GOrnek {
  id: string;
  ad: string;
  f: string;
  /** x0, x1, y0, y1 */
  gor: [number, number, number, number];
  nokta: [number, number];
  /** Gradyan inişi adımı */
  h: number;
  p?: Record<string, number>;
}
export const GORNEKLER: GOrnek[] = [
  { id: 'tepe', ad: 'Tek tepe', f: '3*exp(-(x^2 + y^2)/2)', gor: [-3, 3, -3, 3], nokta: [1.1, 0.7], h: 0.2 },
  { id: 'vadi', ad: 'Uzun vadi', f: '(x^2 + a*y^2)/4', gor: [-3, 3, -3, 3], nokta: [2.4, 1.3], h: 0.3, p: { a: 6 } },
  { id: 'eyer', ad: 'Eyer', f: '(x^2 - y^2)/2', gor: [-2.5, 2.5, -2.5, 2.5], nokta: [1.8, 0.05], h: 0.2 },
  { id: 'iki-cukur', ad: 'İki çukur', f: 'x^4/2 - 1.5*x^2 + x/2 + y^2', gor: [-2.1, 2.1, -2.1, 2.1], nokta: [1.7, 1.2], h: 0.08 },
  { id: 'muz', ad: 'Muz vadisi (Rosenbrock)', f: '(1 - x)^2/2 + b*(y - x^2)^2', gor: [-2, 2, -1, 3], nokta: [-1.4, 1.6], h: 0.04, p: { b: 2 } },
  { id: 'cukurlar', ad: 'Çok çukurlu', f: '(x^2 + y^2)/6 - cos(2*x)*cos(2*y)/1.5', gor: [-3.2, 3.2, -3.2, 3.2], nokta: [2.4, 1.9], h: 0.15 },
];
export const gOrnekBul = (id: string) => GORNEKLER.find((o) => o.id === id);

/** İkinci türev matrisi, gradyanın merkezi farkından; [fxx, fxy, fyy] */
export function hessian(g: G2, x: number, y: number): [number, number, number] {
  const e = 1e-4 * Math.max(1, Math.abs(x), Math.abs(y));
  const [a, b] = [g(x + e, y), g(x - e, y)], [c, d] = [g(x, y + e), g(x, y - e)];
  return [(a[0] - b[0]) / (2 * e), (a[1] - b[1] + c[0] - d[0]) / (4 * e), (c[1] - d[1]) / (2 * e)];
}
/** Simetrik 2×2'nin özdeğerleri: [küçük, büyük] */
export function ozdeger([a, b, c]: [number, number, number]): [number, number] {
  const m = (a + c) / 2, r = Math.hypot((a - c) / 2, b);
  return [m - r, m + r];
}
/** Bu noktadaki en dik eğrilik için adım sınırı 2/λ_max; çukur değilse null. */
export function adimSiniri(g: G2, x: number, y: number): number | null {
  const l = ozdeger(hessian(g, x, y))[1];
  return l > 1e-9 ? 2 / l : null;
}
/** r → r − h ∇f */
export function inisAdimi(g: G2, x: number, y: number, h: number): [number, number] {
  const [a, b] = g(x, y);
  return [x - h * a, y - h * b];
}

export interface Hal { x: number; y: number; vx: number; vy: number }
/**
 * m = 1 kütleli parçacık, U(x, y) potansiyelinde, γ sürtünmesiyle: r̈ = −∇U − γ ṙ.
 * Yarım itme, yarım kayma, sürtünme (tam çözüm), yarım kayma, yarım itme: γ = 0'da hız-Verlet ile aynı düzen.
 */
export function fizikAdimi(g: G2, s: Hal, gama: number, dt: number): Hal {
  let [ax, ay] = g(s.x, s.y);
  let vx = s.vx - (dt / 2) * ax, vy = s.vy - (dt / 2) * ay;
  let x = s.x + (dt / 2) * vx, y = s.y + (dt / 2) * vy;
  const k = Math.exp(-gama * dt);
  vx *= k; vy *= k;
  x += (dt / 2) * vx; y += (dt / 2) * vy;
  [ax, ay] = g(x, y);
  return { x, y, vx: vx - (dt / 2) * ax, vy: vy - (dt / 2) * ay };
}
export const enerji = (f: F2, s: Hal) => f(s.x, s.y) + (s.vx ** 2 + s.vy ** 2) / 2;

/** Çizilecek yükseklik aralığı: üst uç kırpılır ki dik kenarlar şekli ezmesin. */
export function aralikBul(z: Float64Array): { alt: number; ust: number; kesik: boolean } {
  const s = Array.from(z).filter(Number.isFinite).sort((a, b) => a - b);
  if (!s.length) return { alt: 0, ust: 1, kesik: false };
  const q = (u: number) => s[Math.min(s.length - 1, Math.floor(u * s.length))];
  const alt = s[0], son = s[s.length - 1], orta = q(0.5), y = q(0.9);
  const ust = son - alt > 3 * (y - alt) && y > alt ? y : son;
  const altK = orta - alt > 20 * (ust - orta) && ust > orta ? q(0.05) : alt;
  return { alt: altK, ust: ust > altK ? ust : altK + 1, kesik: ust < son || altK > alt };
}
