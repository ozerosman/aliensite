// PARÇANIN SAĞLIĞI (v0.87.0). Saf hesap: her bacağın gerilimi ve akımı, harcanan güç, sınıra ne kadar yaklaşıldığı.
// Sınırlar: transistör, MOSFET, diyot, Zener, röle kontağı ve 555 datasheet'ten; "kabul" yazanlar o tür parçada sık görülen değer.
import { bjt, bacakHarf, mos } from './yari-iletken.ts';
import { RAF_BACAK } from './raf-durum.ts';
import { AKIM_SINIR } from '../led-fizik.ts';
import { bacakAkimlari } from './tel-akimi.ts';
import type { Iz, Kurulum, Parca } from './devre.ts';

export type Hal = 'iyi' | 'sinirda' | 'asti';
export interface Bacak { ad: string; delik: string; /** en küçük ve en büyük gerilim (V, devrenin eksisine göre) */ v: [number, number] | null; /** parçanın içine giren ortalama akım (A) */ i: number; /** en büyük akım büyüklüğü */ iTepe: number; hal: Hal }
export interface Sinir { ad: string; deger: number; sinir: number; birim: 'V' | 'A' | 'W'; hal: Hal; kabul?: boolean; bacak?: number[] }
export interface Saglik { bacaklar: Bacak[]; sinirlar: Sinir[]; guc: number; hal: Hal }

const ADLAR: Partial<Record<Parca['tur'], string[]>> = { LED: ['anot (+)', 'katot (−)'], D: ['anot', 'katot (çizgi)'], Z: ['anot', 'katot (çizgi)'], CE: ['artı', 'eksi'], PIL: ['artı', 'eksi'], BZ: ['artı', 'eksi'], MOT: ['artı', 'eksi'], POT: ['uç 1', 'orta', 'uç 2'], SW: ['uç 1', 'ortak', 'uç 2'] };
export const bacakAdlari = (p: Parca): string[] => (p.tur === 'Q' || p.tur === 'M' ? bacakHarf(p.tur) : RAF_BACAK[p.tur] ?? ADLAR[p.tur] ?? p.bacak.map((_, i) => String(i + 1)));
const halOf = (o: number): Hal => (o >= 1.001 ? 'asti' : o >= 0.8 ? 'sinirda' : 'iyi'), kotu = (a: Hal, b: Hal): Hal => (a === 'asti' || b === 'asti' ? 'asti' : a === 'sinirda' || b === 'sinirda' ? 'sinirda' : 'iyi');

export function saglik(p: Parca, K: Kurulum, kareler: Iz['kareler']): Saglik {
  const N = kareler.length, n = p.bacak.map((d) => K.dugum(d)), el = K.parcaEl.get(p.id), bagli = N > 0 && n.every((x) => x !== undefined), I = kareler.map((k) => bacakAkimlari(p, el, k.akim)), V = bagli ? kareler.map((k) => n.map((x) => k.v[x!])) : [];
  const tepeI = (k: number) => I.reduce((t, x) => Math.max(t, Math.abs(x[k])), 0), fark = (a: number, b: number) => V.reduce((t, x) => Math.max(t, x[a] - x[b]), 0), buyuk = (a: number, b: number) => Math.max(fark(a, b), fark(b, a));
  const guc = V.length ? V.reduce((t, v, j) => t + v.reduce((s, x, k) => s + x * I[j][k], 0), 0) / N : 0, S: Sinir[] = [], ek = (ad: string, birim: Sinir['birim'], deger: number, sinir: number, bacak?: number[], kabul = false) => S.push({ ad, birim, deger, sinir, bacak, kabul, hal: halOf(deger / sinir) });
  if (V.length) switch (p.tur) {
    case 'R': ek('güç', 'W', guc, 0.25); break;
    case 'LED': ek('akım', 'A', el ? tepeI(0) : 0, AKIM_SINIR); ek('ters gerilim', 'V', fark(1, 0), 5); break;
    case 'D': { const k = p.renk === '1N4007'; ek('akım', 'A', tepeI(0), k ? 1 : 0.15); ek('ters gerilim', 'V', fark(1, 0), k ? 1000 : 100); break; }
    case 'Z': ek('akım', 'A', tepeI(0), 0.178); break;
    case 'Q': { const q = bjt(p), pn = q.kutup === 'pnp'; ek('C akımı', 'A', tepeI(2), q.ICmax, [2]); ek('C–E gerilimi', 'V', buyuk(2, 0), q.VCEO, [2, 0]); ek('B–E ters gerilimi', 'V', pn ? fark(1, 0) : fark(0, 1), pn ? 5 : 6, [1, 0]); ek('güç', 'W', guc, q.Pd); break; }
    case 'M': { const q = mos(p); ek('D akımı', 'A', tepeI(2), q.IDmax, [2]); ek('D–S gerilimi', 'V', buyuk(2, 0), q.VDSS, [2, 0]); ek('G–S gerilimi', 'V', buyuk(1, 0), q.VGSmax, [1, 0]); ek('güç', 'W', guc, q.Pd); break; }
    case 'C': ek('gerilim', 'V', buyuk(0, 1), 50, undefined, true); break;
    case 'CE': ek('gerilim', 'V', Math.max(0, fark(0, 1)), 25, undefined, true); ek('ters gerilim', 'V', fark(1, 0), 1, undefined, true); break;
    case 'L': ek('akım', 'A', tepeI(0), 0.5, undefined, true); break;
    case 'POT': ek('güç', 'W', guc, 0.5, undefined, true); break;
    case 'LDR': case 'NTC': ek('güç', 'W', guc, 0.1, undefined, true); break;
    case 'BTN': ek('akım', 'A', tepeI(0), p.renk === 'kal' ? 0.5 : 0.05, undefined, true); break;
    case 'SW': ek('akım', 'A', Math.max(tepeI(0), tepeI(1), tepeI(2)), 0.3, undefined, true); break;
    case 'PIL': ek('akım', 'A', tepeI(0), 0.5, undefined, true); break;
    case 'BZ': ek('gerilim', 'V', buyuk(0, 1), p.renk === 'pasif' ? 25 : 7, undefined, p.renk !== 'pasif'); break;
    case 'MOT': ek('gerilim', 'V', buyuk(0, 1), 3); ek('akım', 'A', tepeI(0), 2.2); break;
    case 'ROL': ek('bobin gerilimi', 'V', buyuk(0, 1), 6.5, [0, 1]); ek('kontak akımı', 'A', tepeI(2), 10, [2, 3, 4]); break;
    case 'NE': ek('besleme', 'V', fark(7, 0), 16, [7, 0]); ek('çıkış akımı', 'A', tepeI(2), 0.2, [2]); ek('boşaltma akımı', 'A', tepeI(6), 0.2, [6]); for (const [k, ad] of [[1, 'TRIG'], [3, 'RESET'], [5, 'THRES']] as const) { const u = fark(k, 7); if (u > 0.3) S.push({ ad: `${ad}, beslemenin üstünde`, birim: 'V', deger: u, sinir: 0.3, hal: 'asti', bacak: [k] }); } break;
  }
  const hal = S.reduce<Hal>((t, s) => kotu(t, s.hal), 'iyi'), ad = bacakAdlari(p);
  return { guc, hal, sinirlar: S, bacaklar: p.bacak.map((d, k) => ({ ad: ad[k], delik: d, v: n[k] === undefined || !N ? null : kareler.reduce<[number, number]>((t, q) => [Math.min(t[0], q.v[n[k]!]), Math.max(t[1], q.v[n[k]!])], [Infinity, -Infinity]), i: N ? I.reduce((t, x) => t + x[k], 0) / N : 0, iTepe: tepeI(k), hal: S.filter((s) => !s.bacak || s.bacak.includes(k)).reduce<Hal>((t, s) => kotu(t, s.hal), 'iyi') })) };
}
