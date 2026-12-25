// GÖRÜNTÜ YÜKÜ (v0.24.0), saf hesap. Topraklanmış iletken küre ile dışındaki nokta yük.
// Uzunluk birimi kürenin yarıçapı (R = 1), yük birimi dıştaki yük (q = 1). Yükler x ekseninde: q, x = a'da; görüntü qg, x = b'de.
// Testler: tests/goruntu.test.ts
export interface Goruntu { q: number; b: number }
/** Yüzeyi V = 0 yapan görüntü: q′ = −qR/a, b = R²/a */
export const dogruGoruntu = (a: number): Goruntu => ({ q: -1 / a, b: 1 / a });
/** (x, ρ) noktasında potansiyel, kq/R biriminde. */
export const potansiyel = (a: number, g: Goruntu, x: number, ro: number) => 1 / Math.max(1e-9, Math.hypot(x - a, ro)) + g.q / Math.max(1e-9, Math.hypot(x - g.b, ro));
export function alan(a: number, g: Goruntu, x: number, ro: number): [number, number] {
  const d1 = Math.max(1e-9, Math.hypot(x - a, ro)) ** 3, d2 = Math.max(1e-9, Math.hypot(x - g.b, ro)) ** 3;
  return [(x - a) / d1 + (g.q * (x - g.b)) / d2, ro / d1 + (g.q * ro) / d2];
}
/** Kürede toplanan yüzey yükü yoğunluğu, q/R² biriminde; c = cos θ, θ yükün olduğu yönden ölçülür. */
export const sigma = (a: number, c: number) => (1 - a * a) / (4 * Math.PI * (1 + a * a - 2 * a * c) ** 1.5);
/** Kürenin yükü çekme kuvveti, kq²/R² biriminde (eksi: çekim). */
export const kuvvet = (a: number) => { const g = dogruGoruntu(a); return g.q / (a - g.b) ** 2; };
/** Yüzeydeki en büyük |V|, yalnız q'nun yüzeyde bıraktığı ortalama potansiyele (kq/a) oranla. 0: yüzey tam topraklı. */
export function yuzeyHatasi(a: number, g: Goruntu, n = 180): number {
  let en = 0;
  for (let i = 0; i <= n; i++) { const t = (Math.PI * i) / n; en = Math.max(en, Math.abs(potansiyel(a, g, Math.cos(t), Math.sin(t)))); }
  return en * a;
}
/** İki zıt yükün V = 0 yüzeyi: |q′| < q iken hep bir küre (Apollonios). Merkezi x ekseninde. */
export function sifirKure(a: number, g: Goruntu): { x: number; r: number } | null {
  const m = -g.q; // |r − b| = m |r − a|
  if (m <= 0 || m >= 1) return null;
  return { x: (g.b - m * m * a) / (1 - m * m), r: (m * Math.abs(a - g.b)) / (1 - m * m) };
}
/** q'dan çıkıp alan boyunca giden çizgi. dur: kürenin içine girince (gerçek iletken) biter. Eşit akı için başlangıç açılarının kosinüsü eşit aralıklı seçilir. */
export function cizgiIzle(a: number, g: Goruntu, cosB: number, dur: boolean, uz = 16): { n: [number, number][]; kurede: boolean } {
  const s = Math.sqrt(1 - cosB * cosB), r0 = Math.min(0.03, (a - 1) * 0.2);
  let x = a + r0 * cosB, ro = r0 * s;
  const n: [number, number][] = [[x, ro]];
  const yon = (u: number, v: number): [number, number] => { const e = alan(a, g, u, v), l = Math.hypot(...e) || 1; return [e[0] / l, e[1] / l]; };
  let kurede = false;
  for (let i = 0; i < 1500; i++) {
    const h = Math.max(0.004, Math.min(0.35, 0.09 * Math.min(Math.hypot(x - a, ro), g.q ? Math.hypot(x - g.b, ro) : 9)));
    const k1 = yon(x, ro), k2 = yon(x + (h / 2) * k1[0], ro + (h / 2) * k1[1]), k3 = yon(x + (h / 2) * k2[0], ro + (h / 2) * k2[1]), k4 = yon(x + h * k3[0], ro + h * k3[1]);
    const x1 = x + (h / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]), r1 = Math.abs(ro + (h / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]));
    const d0 = Math.hypot(x, ro), d1 = Math.hypot(x1, r1);
    if (d0 >= 1 && d1 < 1) { kurede = true; const u = (d0 - 1) / (d0 - d1); n.push([x + u * (x1 - x), ro + u * (r1 - ro)]); if (dur) return { n, kurede }; }
    x = x1; ro = r1; n.push([x, ro]);
    if (d1 > uz || (g.q && Math.hypot(x - g.b, ro) < 0.025)) break;
  }
  return { n, kurede };
}
