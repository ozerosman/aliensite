// ATLAS, hesap (v0.51.1): f(x,y) = tepeler toplamı, eşyükselti eğrileri (yürüyen kareler) ve en dik çıkış yolu. Test: tests/atlas.test.ts
/** [x, y, genişlik, yükseklik, sürüklenme fazı] */
const TEPE: [number, number, number, number, number][] = [[-1.25, 0.35, 0.62, 1, 0.2], [1.3, -0.3, 0.7, 0.92, 1.7], [0.1, 1.0, 0.5, 0.55, 3.1], [-0.25, -0.85, 0.55, -0.75, 4.4], [2.1, 0.8, 0.5, -0.5, 5.2], [-2.2, -0.7, 0.55, 0.5, 2.5]];
const yer = (t: number) => TEPE.map(([x, y, s, a, p]) => [x + 0.28 * Math.sin(t + p), y + 0.2 * Math.cos(1.3 * t + p), s, a]);
export function f(x: number, y: number, t: number): number { let z = 0; for (const [a, b, s, h] of yer(t)) z += h * Math.exp(-((x - a) ** 2 + (y - b) ** 2) / (2 * s * s)); return z; }
export function grad(x: number, y: number, t: number): [number, number] { let u = 0, v = 0; for (const [a, b, s, h] of yer(t)) { const e = (h * Math.exp(-((x - a) ** 2 + (y - b) ** 2) / (2 * s * s))) / (s * s); u -= (x - a) * e; v -= (y - b) * e; } return [u, v]; }

/** Izgaradaki değerlerden f = c eğrisinin parçaları: [x1,y1,x2,y2,…] ızgara birimiyle */
export function esyukselti(z: Float32Array, nx: number, ny: number, c: number): number[] {
  const o: number[] = [];
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = z[j * nx + i] - c, b = z[j * nx + i + 1] - c, d = z[(j + 1) * nx + i + 1] - c, e = z[(j + 1) * nx + i] - c, p: number[] = [];
    if (a > 0 !== b > 0) p.push(i + a / (a - b), j);
    if (b > 0 !== d > 0) p.push(i + 1, j + b / (b - d));
    if (e > 0 !== d > 0) p.push(i + e / (e - d), j + 1);
    if (a > 0 !== e > 0) p.push(i, j + a / (a - e));
    if (p.length === 4) o.push(...p); else if (p.length === 8) o.push(...((a + b + d + e > 0) === a > 0 ? [p[0], p[1], p[2], p[3], p[4], p[5], p[6], p[7]] : [p[0], p[1], p[6], p[7], p[2], p[3], p[4], p[5]]));
  }
  return o;
}
/** Verilen noktadan gradyan yönünde tepeye */
export function cikis(x: number, y: number, t: number, adim = 0.02, enCok = 260): [number, number][] {
  const y0: [number, number][] = [[x, y]];
  for (let k = 0; k < enCok; k++) { const g = grad(x, y, t), n = Math.hypot(...g); if (n < 0.03) break; const m = grad(x + (g[0] / n) * adim * 0.5, y + (g[1] / n) * adim * 0.5, t), q = Math.hypot(...m) || 1; if (g[0] * m[0] + g[1] * m[1] < 0) break; x += (m[0] / q) * adim; y += (m[1] / q) * adim; y0.push([x, y]); }
  return y0;
}
