// Rüzgâr: ortalama + hamle, yükseklikle artan (üs yasası), zamanın belirleyici bir fonksiyonu. Aynı tohum = aynı rüzgâr.
// Hamle, birkaç sinüsün toplamı (periyotlar 0,5–8 s); rastgelelik yalnız fazlarda. Yön yalnız x ekseni (tek düzlem).
import { rastgele } from './rastgele.ts';

export type RuzgarFn = (z: number, t: number) => number;

export function ruzgarKur(ort: number, hamle: number, yon: 1 | -1, tohum: number): RuzgarFn {
  const r = rastgele(tohum * 977 + 13);
  const f = [0.13, 0.31, 0.77, 1.9];
  const a = [1, 0.7, 0.45, 0.25];
  const toplam = a.reduce((s, v) => s + v, 0);
  const faz = f.map(() => 2 * Math.PI * r());
  return (z, t) => {
    const p = Math.pow(Math.max(z, 2) / 10, 0.14);
    let g = 0;
    for (let i = 0; i < f.length; i++) g += a[i] * Math.sin(2 * Math.PI * f[i] * t + faz[i]);
    return yon * p * (ort + (hamle * g) / toplam * 1.8);
  };
}
