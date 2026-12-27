// ALTIN KALEM: konu sahnelerinin ortak çizgisi. Koyu dolgu, ince parlak çizgi, kendi kendini çizen yollar. Canvas 2B.
export type N = [number, number];
export class Kalem {
  constructor(public c: CanvasRenderingContext2D, public renk: string, public isik: string, public zemin: string) {}
  /** Yolu çizer; u (0-1) çizilen kısmı. dolgu verilirse arkası kapanır. */
  yol(n: N[] | Path2D, o: { u?: number; kal?: number; parla?: number; opak?: number; kapali?: boolean; dolgu?: string | null; renk?: string } = {}) {
    const { c } = this, { u = 1, kal = 1.6, parla = 10, opak = 1, kapali = false, dolgu = null, renk = this.renk } = o; if (u <= 0 || opak <= 0) return; let p: Path2D, boy = 0;
    if (n instanceof Path2D) p = n; else { p = new Path2D(); n.forEach(([x, y], i) => { if (i) { p.lineTo(x, y); boy += Math.hypot(x - n[i - 1][0], y - n[i - 1][1]); } else p.moveTo(x, y); }); if (kapali) { p.closePath(); boy += Math.hypot(n[0][0] - n[n.length - 1][0], n[0][1] - n[n.length - 1][1]); } }
    c.save(); c.globalAlpha *= opak; if (dolgu) { c.globalAlpha *= Math.min(1, u * 1.4); c.fillStyle = dolgu; c.fill(p); c.globalAlpha /= Math.min(1, u * 1.4) || 1; }
    if (boy && u < 1) c.setLineDash([boy * u, boy]); else if (u < 1) c.globalAlpha *= u;
    c.strokeStyle = renk; c.lineCap = c.lineJoin = 'round'; if (parla) { c.lineWidth = kal * 3.4; c.globalAlpha *= 0.13; c.stroke(p); c.lineWidth = kal * 1.9; c.globalAlpha *= 1.7; c.stroke(p); c.globalAlpha /= 0.13 * 1.7; } c.lineWidth = kal; c.stroke(p); c.restore();
  }
  hale(x: number, y: number, r: number, guc = 1, renk = this.isik) { const { c } = this, g = c.createRadialGradient(x, y, 0, x, y, r), a = (v: number) => Math.round(Math.min(1, v * guc) * 255).toString(16).padStart(2, '0'); g.addColorStop(0, renk + a(0.5)); g.addColorStop(0.25, renk + a(0.18)); g.addColorStop(1, renk + '00'); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
  nokta(x: number, y: number, r: number, renk = this.isik, opak = 1) { const { c } = this; c.save(); c.globalAlpha *= opak; c.fillStyle = renk; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.restore(); }
}
/** Tekrarlanabilir rastgele */
export const tohum = (s: number) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
export const yumusak = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
/** Noktalardan geçen yumuşak yol */
export function egri(n: N[], parca = 14): N[] { const c: N[] = []; for (let i = 0; i < n.length - 1; i++) { const [a, b, d, e] = [n[Math.max(0, i - 1)], n[i], n[i + 1], n[Math.min(n.length - 1, i + 2)]]; for (let k = 0; k < parca; k++) { const t = k / parca, f = (q: 0 | 1) => 0.5 * (2 * b[q] + (d[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * d[q] - e[q]) * t * t + (3 * b[q] - a[q] - 3 * d[q] + e[q]) * t * t * t); c.push([f(0), f(1)]); } } c.push(n[n.length - 1]); return c; }
