// MASADA YERLEŞİM (v0.83.0): hangi parça hangi deliğe girer, yeni ad, döndürme. Saf; 3B masa kullanır, testli.
import { SATIR_U, SIRALAR, ayir, gecerli, seritId } from './kart.ts';
import { ucBacakli } from './yari-iletken.ts';
import { cokBacakli } from './raf-durum.ts';
import type { Masa, Parca, ParcaTur, Uc } from './devre.ts';

export const AD: Record<ParcaTur, string> = { R: 'Direnç', C: 'Seramik kondansatör', CE: 'Elektrolitik kondansatör', L: 'Bobin', LED: 'LED', D: 'Diyot', BTN: 'Düğme', POT: 'Potansiyometre', PIL: '9 V pil', Q: 'Transistör', M: 'MOSFET', LDR: 'LDR', NTC: 'NTC', SW: 'Sürgülü anahtar', Z: 'Zener diyot', MOT: 'Motor', BZ: 'Buzzer', ROL: 'Röle', NE: '555' };
export const RAF: ParcaTur[] = ['R', 'LED', 'BTN', 'SW', 'Q', 'M', 'POT', 'LDR', 'NTC', 'D', 'Z', 'C', 'CE', 'L', 'MOT', 'ROL', 'BZ', 'NE', 'PIL'];
export const VARSAYILAN: Record<ParcaTur, { deger: number; renk?: string }> = { R: { deger: 470 }, C: { deger: 10e-9, renk: '103' }, CE: { deger: 100e-6 }, L: { deger: 10e-3 }, LED: { deger: 1, renk: 'kirmizi' }, D: { deger: 1, renk: '1N4148' }, BTN: { deger: 1 }, POT: { deger: 10e3 }, PIL: { deger: 9 }, Q: { deger: 1, renk: '2N3904' }, M: { deger: 1, renk: '2N7000' }, LDR: { deger: 1 }, NTC: { deger: 1 }, SW: { deger: 1 }, Z: { deger: 1 }, MOT: { deger: 1 }, BZ: { deger: 1, renk: 'aktif' }, ROL: { deger: 1 }, NE: { deger: 1 } };
const ARALIK: Record<ParcaTur, number> = { R: 4, C: 2, CE: 2, L: 4, LED: 2, D: 4, BTN: 0, POT: 4, PIL: 6, Q: 2, M: 2, LDR: 2, NTC: 2, SW: 2, Z: 4, MOT: 2, BZ: 3, ROL: 6, NE: 3 };
const ON: Record<ParcaTur, string> = { R: 'R', C: 'C', CE: 'C', L: 'L', LED: 'D', D: 'D', BTN: 'S', POT: 'P', PIL: 'B', Q: 'Q', M: 'Q', LDR: 'LDR', NTC: 'NTC', SW: 'A', Z: 'D', MOT: 'MOT', BZ: 'BZ', ROL: 'K', NE: 'U' };
const no = (s: string) => Number(s.replace(/\D+/g, '')) || 0;

/** Tahtanın bütün satırları, yukarıdan aşağıya; raylar dahil */
export const SATIRLAR = ['T+', 'T-', ...SIRALAR, 'B+', 'B-'];
export const satirNo = (k: string) => SATIRLAR.indexOf(k);
/** Sütun ve satırdan delik; öyle bir delik yoksa null */
export const delik = (c: number, r: number): string | null => { const d = `${c}${SATIRLAR[r]}`; return SATIRLAR[r] && ayir(d) ? d : null; };
export const yeniId = (m: Masa, tur: ParcaTur) => ON[tur] + (Math.max(0, ...m.parcalar.filter((p) => ON[p.tur] === ON[tur]).map((p) => no(p.id))) + 1);
export const yeniTelId = (m: Masa) => 'w' + (Math.max(0, ...m.teller.map((t) => no(t.id))) + 1);
/** Dolu delikler; haric: sayılmayacak parça ya da tel */
export function dolu(m: Masa, haric = ''): Set<string> {
  const o = new Set<string>();
  for (const p of m.parcalar) if (p.id !== haric) for (const b of p.bacak) o.add(b);
  for (const t of m.teller) if (t.id !== haric) for (const u of [t.a, t.b]) if ('d' in u) o.add(u.d);
  return o;
}
export const jakBos = (m: Masa, j: string, haric = '') => !m.teller.some((t) => t.id !== haric && [t.a, t.b].some((u) => 'j' in u && u.j === j));
/** Bacaklar tahtada (raylar dahil), boş deliklerde ve ayrı şeritlerde mi */
export function yerGecerli(m: Masa, bacak: string[], haric = ''): boolean {
  const d = dolu(m, haric), s = new Set<string>();
  for (const b of bacak) { if (!gecerli(b, m.boy) || d.has(b) || s.has(seritId(b))) return false; s.add(seritId(b)); }
  return true;
}
/** Raftan gelen parçanın d deliğine göre bacakları; sığmıyorsa null */
export function rafBacak(m: Masa, tur: ParcaTur, d: string, haric = ''): string[] | null {
  const a = ayir(d); if (!a) return null;
  if (cokBacakli(tur)) { const b = kalip(tur, a.c); return b && yerGecerli(m, b, haric) ? b : null; }
  if (a.k.length === 2 && tur !== 'BTN') return raya(m, tur, d, haric);
  const r = satirNo(a.k), n = ARALIK[tur], c0 = a.c - Math.round(n / 2);
  const b = tur === 'BTN' ? [delik(a.c, satirNo('e')), delik(a.c, satirNo('f'))] : tur === 'Q' || ucBacakli(tur) ? [delik(c0, r), delik(c0 + n / 2, r), delik(c0 + n, r)] : [delik(c0, r), delik(c0 + n, r)];
  return b.every((q): q is string => !!q) && yerGecerli(m, b, haric) ? b : null;
}
/** Raya bırakılan iki bacaklı parça: bir bacağı rayda, öbürü aynı sütunda ana alanda (iki bacak aynı raya girse kısa devre olurdu). Artı raya ilk bacak (anot, +), eksi raya son bacak girer. */
export function raya(m: Masa, tur: ParcaTur, d: string, haric = ''): string[] | null {
  const a = ayir(d)!; if (ucBacakli(tur) || a.k.length !== 2) return null;
  const n = Math.max(2.4, ARALIK[tur]), l = [...(a.k[0] === 'T' ? SIRALAR.slice(0, 5) : SIRALAR.slice(5))].sort((x, y) => Math.abs(Math.abs(SATIR_U[x] - SATIR_U[a.k]) - n) - Math.abs(Math.abs(SATIR_U[y] - SATIR_U[a.k]) - n));
  for (const k of l) { const b = a.k[1] === '+' ? [d, `${a.c}${k}`] : [`${a.c}${k}`, d]; if (yerGecerli(m, b, haric)) return b; }
  return null;
}
/** Oluğun iki yanına oturan parçalar: 555 (1–4 altta f sırasında, 5–8 üstte e sırasında, 1 sol altta) ve röle (bobin solda, COM yanında, NO ile NC sağda). c: orta sütun */
export function kalip(tur: ParcaTur, c: number): string[] | null {
  const y = tur === 'NE' ? [-1, 0, 1, 2].map((i) => `${c + i}f`).concat([2, 1, 0, -1].map((i) => `${c + i}e`)) : [`${c - 3}d`, `${c - 3}g`, `${c - 1}g`, `${c + 3}g`, `${c + 3}d`];
  return y.every((d) => ayir(d)) ? y : null;
}
/** Oluğu aşan parça yalnız sağa sola kayar */
export const olukta = (tur: ParcaTur) => tur === 'BTN' || cokBacakli(tur);
export function kaydir(m: Masa, p: Parca, ilk: string[], dc: number, dr: number): string[] | null {
  const b = ilk.map((x) => { const q = ayir(x)!; return delik(q.c + dc, satirNo(q.k) + (olukta(p.tur) ? 0 : dr)); });
  return b.every((q): q is string => !!q) && yerGecerli(m, b, p.id) ? b : null;
}
/** İki bacaklı parçayı ilk bacağı etrafında çeyrek tur döndürür; sığmazsa aralığı kısaltır */
export function dondur(m: Masa, p: Parca): string[] | null {
  const a = ayir(p.bacak[0])!, b = ayir(p.bacak[1])!; let dc = b.c - a.c, dr = satirNo(b.k) - satirNo(a.k);
  for (let t = 0; t < 3; t++) { [dc, dr] = [-dr, dc]; const L = Math.max(Math.abs(dc), Math.abs(dr)); for (let k = Math.max(L, 3); k >= 2; k--) { const y = delik(a.c + Math.round((dc * k) / L), satirNo(a.k) + Math.round((dr * k) / L)); if (y && yerGecerli(m, [p.bacak[0], y], p.id)) return [p.bacak[0], y]; } }
  return null;
}
export const ucBos = (m: Masa, u: Uc, haric = '') => ('d' in u ? !dolu(m, haric).has(u.d) : jakBos(m, u.j, haric));
