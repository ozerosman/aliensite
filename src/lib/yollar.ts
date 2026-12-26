// Fikir yolları (v0.43.1): veriyi sayfalarla eşler ve haritadaki yıldızların yerini hesaplar (derlemede, her seferinde aynı).
import { yollar, type Yol } from '../data/yollar';

export interface Yildiz { id: string; bolum: string; x: number; y: number; kac: number; gen: number }
export const EN = 1400, BOY = 660;

/** Bölümlerin haritadaki yeri (0..1). Listede olmayan bölüm ortaya düşer. */
const YER: Record<string, [number, number]> = { 'matematik-tezgahi': [0.19, 0.27], fizik: [0.45, 0.33], astronomi: [0.79, 0.24], elektronik: [0.2, 0.78], projeler: [0.08, 0.9], kadim: [0.5, 0.88], kuran: [0.8, 0.72] };

export function yolSayfalari(liste: Yol[] = yollar): string[] { return [...new Set(liste.flatMap((y) => y.duraklar.map((d) => d.sayfa)))]; }
export const sayfaninYollari = (id: string, liste: Yol[] = yollar) => liste.filter((y) => y.duraklar.some((d) => d.sayfa === id));

/** Yıldızları yerleştirir: aynı yoldakiler birbirini çeker, etiketler çakışmayacak kadar iter, bölümler kendi köşesinde kalır. */
export function yerlestir(sayfalar: { id: string; bolum: string; ad: string }[], liste: Yol[] = yollar): Yildiz[] {
  const n = sayfalar.map((s, i) => {
    const [x, y] = YER[s.bolum] ?? [0.5, 0.5], a = i * 2.39996;
    return { id: s.id, bolum: s.bolum, x: x * EN + 90 * Math.cos(a), y: y * BOY + 70 * Math.sin(a), kac: liste.filter((l) => l.duraklar.some((d) => d.sayfa === s.id)).length, gen: Math.max(60, s.ad.length * 7.4) };
  });
  const ix = new Map(n.map((v, i) => [v.id, i])), kenar = liste.flatMap((l) => l.duraklar.slice(1).map((d, i) => [ix.get(l.duraklar[i].sayfa)!, ix.get(d.sayfa)!]));
  for (let t = 0; t < 900; t++) {
    const s = 1 - t / 1100;
    for (const [a, b] of kenar) { const p = n[a], q = n[b], dx = q.x - p.x, dy = q.y - p.y, u = Math.hypot(dx, dy) || 1, f = ((u - 150) / u) * 0.012 * s; p.x += dx * f; p.y += dy * f; q.x -= dx * f; q.y -= dy * f; }
    for (const v of n) { const [x, y] = YER[v.bolum] ?? [0.5, 0.5]; v.x += (x * EN - v.x) * 0.012 * s; v.y += (y * BOY - v.y) * 0.012 * s; }
    for (let i = 0; i < n.length; i++) for (let j = i + 1; j < n.length; j++) {
      const p = n[i], q = n[j], gx = (p.gen + q.gen) / 2 + 16, gy = 44, dx = q.x - p.x || 0.01, dy = q.y - p.y || 0.01, ox = gx - Math.abs(dx), oy = gy - Math.abs(dy);
      if (ox > 0 && oy > 0) { if (ox / gx < oy / gy) { const k = (Math.sign(dx) * ox) / 2; p.x -= k; q.x += k; } else { const k = (Math.sign(dy) * oy) / 2; p.y -= k; q.y += k; } }
    }
    for (const v of n) { v.x = Math.max(v.gen / 2 + 8, Math.min(EN - v.gen / 2 - 8, v.x)); v.y = Math.max(26, Math.min(BOY - 36, v.y)); }
  }
  // Haritayı dolduracak şekilde aç (oran bozulmadan sıra ve komşuluk korunur; açmak çakıştırmaz)
  const ys = n.map((v) => v.y), a = Math.min(...ys), b = Math.max(...ys), k = Math.max(1, (BOY - 52) / (b - a || 1));
  return n.map((v) => ({ ...v, x: Math.round(v.x), y: Math.round(16 + (v.y - a) * k) }));
}
