// OTOMATİK ŞEMA (v0.38.0): tahtadaki devreden devre şeması çizer. Düğümleri kaynaktan uzaklığa göre sütunlara dizer,
// parçaları düğümler arasına yerleştirir. Her sembol data-p ile parçanın kimliğini taşır; üstüne gelince tahtadaki eşi yanar.
import { mos, bjt, ucBacakli } from './yari-iletken.ts';
import { RAF_BACAK } from './raf-durum.ts';
import { adP, degerYaz, type Kurulum, type Masa, type Parca } from './devre.ts';

const SC = '#cfe3d8', VURGU = '#7fe0b4';
const kacis = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

interface Kenar { id: string; tur: string; a: number; b: number; etiket: string; deger: string; orta?: number; p?: boolean; /** parçanın hangi kolu; akımı kolAkimlari() verir */ kol?: string }
/** Üstünde akım yürüyecek yol. anahtar: "parça:kol"; yon −1: yol, akımın tanım yönünün tersine çizildi */
export interface Yol { anahtar: string; d: string; yon: 1 | -1 }

/** Bacaklardan giren akımlardan şemadaki kolların akımı (a ucundan b ucuna) */
export function kolAkimlari(p: Parca, I: number[]): Record<string, number> {
  switch (p.tur) { case 'Q': case 'M': return { '': I[2], taban: I[1] }; case 'SW': return { '1': I[0], '2': -I[2] }; case 'ROL': return { bobin: I[0], NO: -I[3], NC: -I[4] }; case 'NE': return {}; default: return { '': I[0] }; }
}

function deger(p: Parca): string {
  switch (p.tur) {
    case 'R': case 'POT': return degerYaz(p.deger, 'Ω');
    case 'C': case 'CE': return degerYaz(p.deger, 'F');
    case 'L': return degerYaz(p.deger, 'H');
    case 'PIL': return `${p.deger.toString().replace('.', ',')} V`;
    case 'D': return p.renk ?? '1N4148';
    case 'Q': return bjt(p).ad;
    case 'M': return mos(p).ad;
    case 'Z': return '5,1 V';
    case 'MOT': return 'motor';
    case 'BZ': return p.renk === 'pasif' ? 'pasif' : 'aktif';
    case 'ROL': return 'röle';
    case 'LED': return p.renk ? ({ kirmizi: 'kırmızı', 'yesil-gap': 'yeşil', 'yesil-ingan': 'yeşil', sari: 'sarı', mavi: 'mavi', beyaz: 'beyaz', turuncu: 'turuncu' } as Record<string, string>)[p.renk] ?? '' : 'kırmızı';
    default: return '';
  }
}

/** Parça simgesi: (cx, cy) merkezli, 'h' yatay ya da 'v' dikey; uzunluk 44. Uçlara kadar tel çizilmez, çağıran çizer. */
function sembol(tur: string, cx: number, cy: number, yon: 'h' | 'v', renk: string, parlak: boolean): string {
  const g = (ic: string) => `<g transform="translate(${cx},${cy}) rotate(${yon === 'v' ? 90 : 0})" fill="none" stroke="${renk}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"${parlak ? ' filter="url(#lb-isik)"' : ''}>${ic}</g>`;
  switch (tur) {
    // kolektör −22'de, emiter +22'de; taban +y tarafında (dikey çizimde solda)
    case 'Q': case 'Qp': return g(`<circle r="17"/><path d="M-22,0 H-14 L-6,6 M-10,6 H10 M6,6 L14,0 H22 M0,6 V22" /><path d="${tur === 'Q' ? 'M13,1 L6.5,1.6 M13,1 L10,6' : 'M6,6 L8,0.5 M6,6 L12.5,5'}" stroke-width="1.8"/>`);
    case 'M': case 'Mp': return g(`<circle r="17"/><path d="M-22,0 H-9 V4 M22,0 H9 V4 M-12,4 H-5 M-3,4 H3 M5,4 H12 M-10,8 H10 M0,8 V22"/><path d="${tur === 'M' ? 'M0,4.5 L-3,-1.5 M0,4.5 L3,-1.5' : 'M0,-2 L-3,4 M0,-2 L3,4'} M0,4 V-6 H9 V0" stroke-width="1.5"/>`);
    case 'R': case 'LDR': case 'NTC': return g('<polyline points="-22,0 -16,0 -12,-8 -4,8 4,-8 12,8 16,0 22,0"/>');
    case 'POT': return g('<polyline points="-22,0 -16,0 -12,-8 -4,8 4,-8 12,8 16,0 22,0"/><path d="M-8,-18 L8,-3 M8,-3 l-6,0 M8,-3 l0,-6"/>');
    case 'C': return g('<path d="M-22,0 H-4 M4,0 H22 M-4,-12 V12 M4,-12 V12"/>');
    case 'CE': return g('<path d="M-22,0 H-4 M4,0 H22 M-4,-12 V12"/><path d="M4,-12 Q9,0 4,12"/><path d="M-12,-9 h-5 m2.5,-2.5 v5" stroke-width="1.6"/>');
    case 'L': return g('<path d="M-22,0 H-16.5 a5.5,6 0 0 1 11,0 a5.5,6 0 0 1 11,0 a5.5,6 0 0 1 11,0 H22"/>');
    case 'D': return g('<path d="M-22,0 H-7 M7,0 H22 M-7,-10 L7,0 L-7,10 Z M7,-10 V10"/>');
    case 'Z': return g('<path d="M-22,0 H-7 M7,0 H22 M-7,-10 L7,0 L-7,10 Z M3,-13 L7,-10 V10 L11,13"/>');
    case 'MOT': return `<g transform="translate(${cx},${cy}) rotate(${yon === 'v' ? 90 : 0})" fill="none" stroke="${renk}" stroke-width="2.2"><path d="M-22,0 H-14 M14,0 H22"/><circle r="14"/></g><text x="${cx}" y="${cy + 5}" font-size="14" font-weight="700" fill="${renk}" text-anchor="middle">M</text>`;
    case 'BZ': return g('<path d="M-22,0 H-10 M10,0 H22 M-10,-12 V12 M10,-12 V12 M-10,-12 A12,12 0 0 1 10,-12 M-10,12 H10"/>');
    case 'BOB': return g('<path d="M-22,0 H-14 M14,0 H22"/><rect x="-14" y="-8" width="28" height="16"/><path d="M-6,8 L6,-8"/>');
    case 'KON': return g('<path d="M-22,0 H-10 M10,0 H22"/><circle cx="-10" cy="0" r="2"/><circle cx="10" cy="0" r="2"/><path d="M-10,0 L8,-11"/>');
    case 'KONK': return g('<path d="M-22,0 H-10 M10,0 H22 M-10,0 H10"/><circle cx="-10" cy="0" r="2"/><circle cx="10" cy="0" r="2"/>');
    case 'LED': return g('<path d="M-22,0 H-7 M7,0 H22 M-7,-10 L7,0 L-7,10 Z M7,-10 V10"/><path d="M-1,-14 l6,-6 m-3,-0.5 l3,-0.5 l-0.5,3 M5,-10 l6,-6 m-3,-0.5 l3,-0.5 l-0.5,3"/>');
    case 'BTN': return g('<path d="M-22,0 H-10 M10,0 H22"/><circle cx="-10" cy="0" r="2"/><circle cx="10" cy="0" r="2"/><path d="M-10,0 L8,-11 M0,-16 V-9 M-6,-16 H6"/>');
    case 'PIL': return g('<path d="M-22,0 H-6 M6,0 H22 M-6,-12 V12 M6,-6 V6" stroke-width="2.6"/><path d="M-16,-9 h-6 m3,-3 v6" stroke-width="1.6"/>');
    case 'SRC': return `<g transform="translate(${cx},${cy})" fill="none" stroke="${renk}" stroke-width="2.2"${parlak ? ' filter="url(#lb-isik)"' : ''}><circle r="19"/><polyline points="-9,4 -9,-5 0,-5 0,4 9,4 9,-5" stroke="${VURGU}" stroke-width="1.8" stroke-linejoin="round"/></g>`;
    case 'DC': return `<g transform="translate(${cx},${cy})" fill="none" stroke="${renk}" stroke-width="2.2"${parlak ? ' filter="url(#lb-isik)"' : ''}><circle r="19"/><path d="M-7,3 H7 M-7,-5 H7 M0,-9 V-1" stroke="${VURGU}" stroke-width="1.8"/></g>`;
    default: return g('<rect x="-14" y="-7" width="28" height="14"/>');
  }
}

/** Şemanın iç SVG'si ve boyutları (genişlik, yükseklik). hl: vurgulanan parça kimliği. */
export function semaCiz(m: Masa, K: Kurulum, hl: string | null): { svg: string; w: number; h: number; yollar: Yol[]; toprak: { x: number; anahtar: string; yon: 1 | -1; y?: number }[] } {
  const yollar: Yol[] = [], toprak: { x: number; anahtar: string; yon: 1 | -1 }[] = [];
  const kenar: Kenar[] = [], cipler: { id: string; ad: string; b: number[] }[] = [];
  const dn = (b: string) => K.dugum(b) ?? -1;
  for (const p of m.parcalar) {
    const b = p.bacak.map(dn);
    if (b.some((x) => x < 0)) continue;
    const ad = adP(p);
    if (p.tur === 'Q' || p.tur === 'M') { if (b[2] !== b[0]) kenar.push({ id: p.id, tur: p.tur, a: b[2], b: b[0], etiket: ad, deger: deger(p), orta: b[1], p: p.renk === '2N3906' || p.renk === 'BS250P' }); continue; }
    if (p.tur === 'SW') { kenar.push({ id: p.id, tur: 'BTN', a: b[0], b: b[1], etiket: ad, deger: '1', kol: '1' }, { id: p.id, tur: 'BTN', a: b[1], b: b[2], etiket: ad, deger: '2', kol: '2' }); continue; }
    if (p.tur === 'ROL') { if (b[0] !== b[1]) kenar.push({ id: p.id, tur: 'BOB', a: b[0], b: b[1], etiket: ad, deger: 'bobin', kol: 'bobin' }); if (b[2] !== b[3]) kenar.push({ id: p.id, tur: 'KON', a: b[2], b: b[3], etiket: ad, deger: 'NO', kol: 'NO' }); if (b[2] !== b[4]) kenar.push({ id: p.id, tur: 'KONK', a: b[2], b: b[4], etiket: ad, deger: 'NC', kol: 'NC' }); continue; }
    if (p.tur === 'NE') { cipler.push({ id: p.id, ad, b }); continue; }
    if (p.tur === 'POT') { kenar.push({ id: p.id, tur: 'POT', a: b[0], b: b[2], etiket: ad, deger: deger(p), orta: b[1] }); continue; }
    if (b[0] === b[1]) continue;
    kenar.push({ id: p.id, tur: p.tur, a: b[0], b: b[1], etiket: ad, deger: deger(p) });
  }
  const genP = K.dugum('gen+'), genN = K.dugum('gen-');
  if (m.uretec.acik && K.uretecEl >= 0 && genP !== undefined && genN !== undefined) kenar.unshift({ id: '#gen', tur: 'SRC', a: genP, b: genN, etiket: 'Üreteç', deger: m.uretec.sekil === 'kare' ? 'kare' : m.uretec.sekil === 'sin' ? 'sinüs' : 'üçgen' });
  const psP = K.dugum('ps+'), psN = K.dugum('ps-');
  if (m.kaynak.acik && K.kaynakEl >= 0 && psP !== undefined && psN !== undefined) kenar.unshift({ id: '#ps', tur: 'DC', a: psP, b: psN, etiket: 'Kaynak', deger: `${m.kaynak.v.toString().replace('.', ',')} V` });
  if (!kenar.length) return { svg: '', w: 0, h: 0, yollar, toprak };

  // düğümler ve derinlik (kaynağın artı ucundan BFS, toprak hariç)
  const dugumler = new Set<number>();
  for (const e of kenar) { dugumler.add(e.a); dugumler.add(e.b); if (ucBacakli(e.tur) && e.tur !== 'POT') dugumler.add(e.orta!); }
  const kom = new Map<number, number[]>();
  const bagla = (a: number, b: number) => { if (a === 0 || b === 0 || a === b) return; (kom.get(a) ?? kom.set(a, []).get(a)!).push(b); (kom.get(b) ?? kom.set(b, []).get(b)!).push(a); };
  for (const e of kenar) { if (e.tur === 'Q' || e.tur === 'M') { bagla(e.orta!, e.a); bagla(e.orta!, e.b); } if (e.a === 0 || e.b === 0) continue; (kom.get(e.a) ?? kom.set(e.a, []).get(e.a)!).push(e.b); (kom.get(e.b) ?? kom.set(e.b, []).get(e.b)!).push(e.a); }
  const kokler = kenar.filter((e) => e.tur === 'SRC' || e.tur === 'DC' || e.tur === 'PIL').map((e) => (e.b === 0 ? e.a : e.b === 0 ? e.b : e.a));
  const derin = new Map<number, number>();
  const kuy: number[] = [];
  for (const k of kokler.length ? kokler : [[...dugumler].find((x) => x !== 0) ?? 0]) if (k !== 0 && !derin.has(k)) { derin.set(k, 0); kuy.push(k); }
  while (kuy.length) { const x = kuy.shift()!; for (const y of kom.get(x) ?? []) if (!derin.has(y)) { derin.set(y, derin.get(x)! + 1); kuy.push(y); } }
  for (const d of dugumler) if (d !== 0 && !derin.has(d)) derin.set(d, (Math.max(0, ...derin.values())) + 1);
  // transistör: C üstte, E altında aynı sütunda, taban bir sütun solda ve bir satır aşağıda
  const trler = kenar.filter((e) => e.tur === 'Q' || e.tur === 'M'), tabanlar = new Set(trler.map((e) => e.orta!));
  for (let tur = 0; tur < 3; tur++) for (const e of trler) { const k = Math.max((derin.get(e.orta!) ?? -1) + 1, derin.get(e.a) ?? 0); for (const d of [e.a, e.b]) if (d !== 0 && d !== e.orta && (derin.get(d) ?? 0) > 0) derin.set(d, k); }
  const sutunlar: number[][] = [];
  for (const [d, k] of derin) (sutunlar[k] ??= []).push(d);
  const kaynaklar = kenar.filter((e) => e.tur === 'SRC' || e.tur === 'DC'), DX = 165, X0 = 150 * Math.max(1, kaynaklar.length), Y0 = 62, KOL = 128, SERIT = 88, SATIR = trler.length ? 120 : 104;
  const satir = new Map<number, number>(), kolon = new Map<number, number>(), alt = new Set(trler.map((e) => (e.p ? e.a : e.b))); let maxRow = 1;
  sutunlar.forEach((s, k) => { let i = 0; for (const d of [...s ?? []].sort((a, b) => Number(alt.has(a)) - Number(alt.has(b)) || Number(tabanlar.has(a)) - Number(tabanlar.has(b)))) { if (tabanlar.has(d)) i = Math.max(i, 1); satir.set(d, i); kolon.set(d, k); maxRow = Math.max(maxRow, ++i); } });
  // Her parçaya kendi yolu: sütunda yan yana dikey şeritler, satırın üstünde üst üste yatay şeritler. Hiçbir parça başka bir düğümün içinden geçmez.
  const dikey = new Map<Kenar, number>(), yatay = new Map<Kenar, number>(), dolu: [number, number][][][] = [], serit = new Map<number, [number, number][][]>();
  const trMi = (e: Kenar) => e.tur === 'Q' || e.tur === 'M', uc = (e: Kenar) => [e.a, e.b].filter((d) => d !== 0), altta = (d: number) => [...satir].some(([q, r]) => kolon.get(q) === kolon.get(d) && r > satir.get(d)!);
  const dikMi = (e: Kenar) => { const u = uc(e); return u.length === 1 || (u.length === 2 && kolon.get(u[0]) === kolon.get(u[1])); };
  for (const e of kenar.filter((x) => x.tur !== 'SRC' && x.tur !== 'DC' && x.a !== x.b && dikMi(x)).sort((x, y) => Number(trMi(y)) - Number(trMi(x)) || Math.max(...uc(y).map((d) => satir.get(d)!)) - Math.max(...uc(x).map((d) => satir.get(d)!)))) {
    const u = uc(e), k = kolon.get(u[0])!, r = u.map((d) => satir.get(d)!), b: [number, number] = [Math.min(...r), u.length === 1 ? maxRow : Math.max(...r)], K = (dolu[k] ??= []), ara = u.length === 2 ? b[1] - b[0] > 1 : altta(u[0]);
    let n = ara || (u.length === 2 && !trMi(e)) ? 1 : 0; while ((K[n] ?? []).some(([x, y]) => b[0] < y && b[1] > x)) n++; for (let q = 0; q <= n; q++) K[q] ??= []; K[n].push(b); dikey.set(e, n);
  }
  for (const e of kenar.filter((x) => x.tur !== 'SRC' && x.tur !== 'DC' && x.a !== 0 && x.b !== 0 && !dikMi(x)).sort((x, y) => Math.abs(kolon.get(x.a)! - kolon.get(x.b)!) - Math.abs(kolon.get(y.a)! - kolon.get(y.b)!))) {
    const ra = satir.get(e.a)!, rb = satir.get(e.b)!, r = Math.max(ra, rb), l = Math.min(kolon.get(e.a)!, kolon.get(e.b)!), t = Math.max(kolon.get(e.a)!, kolon.get(e.b)!), S = serit.get(r) ?? serit.set(r, [[]]).get(r)!, bos = (q: [number, number][]) => q.every(([x, y]) => t <= x || l >= y);
    const engel = [...satir].some(([d, q]) => q === r && kolon.get(d)! > l && kolon.get(d)! < t); let n = ra === rb && !engel && bos(S[0]) ? 0 : 1; if (n) while (S[n] && !bos(S[n])) n++; (S[n] ??= []).push([l, t]); yatay.set(e, n);
  }
  const ySat: number[] = []; for (let r = 0, y = Y0; r < maxRow; r++) { const n = (serit.get(r)?.length ?? 1) - 1; y += r ? (n ? 100 + (n - 1) * SERIT + 96 : SATIR) : n ? 100 + (n - 1) * SERIT : 0; ySat.push(y); }
  const xKol: number[] = []; sutunlar.forEach((_, k) => { xKol[k] = k ? xKol[k - 1] + DX + KOL * Math.max(0, (dolu[k - 1]?.length ?? 1) - 1) : X0; });
  const yer = new Map<number, [number, number]>(); for (const [d, r] of satir) yer.set(d, [xKol[kolon.get(d)!], ySat[r]]);
  const YB = ySat[maxRow - 1] + 96;   // toprak hattı
  const W = xKol[xKol.length - 1] + KOL * Math.max(0, (dolu[xKol.length - 1]?.length ?? 1) - 1) + 150, H = YB + 46;

  const o: string[] = [];
  const cizgi = (x1: number, y1: number, x2: number, y2: number, r = SC) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${r}" stroke-width="2" stroke-linecap="round"/>`;
  o.push(cizgi(30, YB, W - 30, YB));
  // toprak simgesi
  const gx = W - 52;
  o.push(cizgi(gx, YB, gx, YB + 10) + cizgi(gx - 13, YB + 10, gx + 13, YB + 10) + cizgi(gx - 8, YB + 17, gx + 8, YB + 17) + cizgi(gx - 3, YB + 24, gx + 3, YB + 24));
  const DUGUM_YAZI = '#9fc4b4';
  /** Yolu sembolün içinden geçirip akım yolu olarak kaydeder */
  const akar = (e: Kenar, d: string, yon: 1 | -1, kol = e.kol ?? '') => { yollar.push({ anahtar: `${e.id}:${kol}`, d: d.trim().replace(/ M/g, ' L'), yon }); };
  /** Bir düğümden aynı yana çıkan şeritlerin sayısı: tellerin inişleri üst üste binmesin */
  const cikan = new Map<string, number>();
  const oku = (e: Kenar, x: number, y: number, an: string) => o.push(`<text data-oku="${kacis(e.id)}:${e.kol ?? ''}" x="${x}" y="${y}" font-size="11.5" font-weight="600" fill="#ffd35c" text-anchor="${an}"></text>`);
  /** Taban/kapı telini simgenin (cx, cy) ucuna getirir */
  const taban = (e: Kenar, cx: number, cy: number, dik: boolean, veri: string, son: string) => {
    const t = e.orta === 0 ? null : yer.get(e.orta!), x = dik ? cx - 22 : cx, y = dik ? cy : cy + 22; let d: string;
    if (!t) d = dik ? `M${x},${y} H${x - 14} V${YB}` : `M${x},${y} V${YB}`;
    else if (dik) { const yan = t[0] < x - 6 ? Math.min(t[0] + 16, x - 8) : x - 14; d = `M${t[0]},${t[1]} L${yan},${t[1] + (t[1] < y ? 16 : -16)} V${y} H${x}`; }
    else d = `M${t[0]},${t[1]} L${t[0] + (t[0] < x ? 14 : -14)},${t[1] + 14} V${y + 18} H${x} V${y}`;
    o.push(`<path d="${d}" fill="none" stroke="${SC}" stroke-width="2" stroke-linejoin="round" ${veri}/>`); const ic = `L${cx},${cy} ${son}`, X = dik ? x - 14 : x; akar(e, t ? `${d} ${ic}` : `M${X},${YB} ${dik ? `V${y} H${x}` : `V${y}`} ${ic}`, 1, 'taban'); if (!t) toprak.push({ x: X, anahtar: `${e.id}:taban`, yon: -1 }); if (e.b === 0) toprak.push({ x: cx, anahtar: `${e.id}:taban`, yon: 1 }); // taban akımı emiterden çıkar
  };
  for (const e of kenar) {
    const par = hl === e.id;
    const renk = par ? VURGU : SC;
    const veri = `data-p="${kacis(e.id)}"`;
    const ya = yer.get(e.a), yb = yer.get(e.b);
    let ix: number, iy: number, yon: 'h' | 'v', yol = '';
    if (e.tur === 'SRC' || e.tur === 'DC') {
      // kaynak sol kenarda, artı düğüm ile toprak arasında
      const p = e.a === 0 ? yb : ya; if (!p) continue;
      const k = kaynaklar.filter((x) => { const q = yer.get(x.a === 0 ? x.b : x.a); return x !== e && q && (q[1] > p[1] || (q[1] === p[1] && kaynaklar.indexOf(x) < kaynaklar.indexOf(e))); }).length; // alttaki kaynak yakında, üstteki solda
      ix = p[0] - 52 - k * 150; iy = (p[1] + YB) / 2; yon = 'v';
      yol = `M${p[0]},${p[1]} H${ix} V${iy - 22} M${ix},${iy + 22} V${YB} H${p[0] - 10}`;
      o.push(`<path d="${yol}" fill="none" stroke="${SC}" stroke-width="2"/>`);
      akar(e, `M${p[0]},${p[1]} H${ix} V${YB}`, e.a === 0 ? -1 : 1); toprak.push({ x: ix, anahtar: `${e.id}:`, yon: e.a === 0 ? -1 : 1 }); oku(e, ix - 28, iy + 36, 'end');
      o.push(`<g ${veri}>${sembol(e.tur, ix, iy, 'v', renk, par)}</g>`);
      o.push(`<text x="${ix - 28}" y="${iy + 4}" font-size="12.5" fill="#c9ddd2" text-anchor="end">${kacis(e.etiket)}</text>`);
      o.push(`<text x="${ix - 28}" y="${iy + 20}" font-size="11.5" fill="#93b3a2" text-anchor="end">${kacis(e.deger)}</text>`);
      continue;
    }
    if (e.a === 0 || e.b === 0) {
      const p = e.a === 0 ? yb : ya; if (!p) continue;
      const k = dikey.get(e) ?? 0;
      ix = p[0] + k * KOL; iy = trMi(e) ? (p[1] + YB) / 2 : Math.max((p[1] + YB) / 2, YB - 54); yon = 'v';
      o.push(`<path d="M${p[0]},${p[1]} ${k ? `L${p[0] + 12},${p[1] + 12} H${ix} ` : ''}V${iy - 22} M${ix},${iy + 22} V${YB}" fill="none" stroke="${SC}" stroke-width="2" ${veri}/>`);
      akar(e, `M${p[0]},${p[1]} ${k ? `L${p[0] + 12},${p[1] + 12} H${ix} ` : ''}V${YB}`, e.a === 0 ? -1 : 1); toprak.push({ x: ix, anahtar: `${e.id}:${e.kol ?? ''}`, yon: e.a === 0 ? -1 : 1 }); oku(e, ix + 24, iy + 30, 'start');
      const tr = e.tur === 'Q' || e.tur === 'M'; if (tr) taban(e, ix, iy, true, veri, e.b === 0 ? `V${YB}` : `V${p[1]} H${p[0]}`);
      o.push(tr && e.a === 0 ? `<g ${veri} transform="matrix(1 0 0 -1 0 ${2 * iy})">${sembol(e.tur + (e.p ? 'p' : ''), ix, iy, 'v', renk, par)}</g>` : `<g ${veri}>${sembol(e.tur + (tr && e.p ? 'p' : ''), ix, iy, 'v', renk, par)}</g>`);
      o.push(`<text x="${ix + 24}" y="${iy - 2}" font-size="12.5" fill="${par ? VURGU : '#eaf2ea'}" font-weight="700">${kacis(e.etiket)}</text>`);
      o.push(`<text x="${ix + 24}" y="${iy + 14}" font-size="11.5" fill="#93b3a2">${kacis(e.deger)}</text>`);
      continue;
    }
    if (!ya || !yb) continue;
    if (ya[0] === yb[0]) { // aynı sütun: dikey, kendi şeridinde
      ix = ya[0] + KOL * (dikey.get(e) ?? 0); iy = (ya[1] + yb[1]) / 2; yon = 'v'; const ust = ya[1] < yb[1] ? 1 : -1, g = ix === ya[0] ? '' : `L${ya[0] + 12},${ya[1] + 12 * ust} H${ix} `, c = ix === ya[0] ? '' : `V${yb[1] - 12 * ust} H${yb[0] + 12} L`;
      o.push(`<path d="M${ya[0]},${ya[1]} ${g}V${iy - 22 * ust} M${ix},${iy + 22 * ust} ${c ? c + `${yb[0]},${yb[1]}` : `V${yb[1]}`}" fill="none" stroke="${SC}" stroke-width="2"/>`); akar(e, `M${ya[0]},${ya[1]} ${g}${c ? c + `${yb[0]},${yb[1]}` : `V${yb[1]}`}`, 1);
    } else {
      const [s, t] = ya[0] < yb[0] ? [ya, yb] : [yb, ya], n = yatay.get(e) ?? 0, yl = Math.max(ya[1], yb[1]) - (n ? 34 + SERIT * n - 22 : 0), kac = (q: [number, number], y: string) => { const a = q.join() + y, k = (cikan.get(a) ?? 0) + 1; cikan.set(a, k); return 11 + 16 * k; }, x1 = s[0] + (n ? kac(s, 'sag') : 0), x2 = t[0] - (n ? kac(t, 'sol') : 0), kay = (q: [number, number]) => q[1] + (q[1] < yl ? 15 : -15); ix = (x1 + x2) / 2; iy = yl; yon = 'h';
      const bas = n ? `L${x1},${kay(s)} V${yl} ` : '', son = n ? `V${kay(t)} L${t[0]},${t[1]}` : '';
      o.push(`<path d="M${s[0]},${s[1]} ${bas}H${ix - 22} M${ix + 22},${yl} H${x2} ${son}" fill="none" stroke="${SC}" stroke-width="2"/>`); akar(e, `M${s[0]},${s[1]} ${bas}H${x2} ${son}`, ya[0] < yb[0] ? 1 : -1);
    }
    oku(e, yon === 'v' ? ix + 26 : ix, yon === 'v' ? iy + 29 : iy + (yatay.get(e) === 0 && iy > ySat[0] ? 40 : 27), yon === 'v' ? 'start' : 'middle');
    const tr = e.tur === 'Q' || e.tur === 'M', ters = yon === 'h' ? ya[0] > yb[0] : ya[1] > yb[1];
    if (tr) taban(e, ix, iy, yon === 'v', veri, yon === 'v' ? `V${yb[1]} H${yb[0]}` : `H${yb[0]} V${yb[1]}`);
    o.push(`<g ${veri}${ters && e.tur !== 'R' ? ` transform="${yon === 'h' ? `matrix(-1 0 0 1 ${2 * ix} 0)` : `matrix(1 0 0 -1 0 ${2 * iy})`}"` : ''}>${sembol(e.tur + (tr && e.p ? 'p' : ''), ix, iy, yon, renk, par)}</g>`);
    const tx = yon === 'v' ? ix + 26 : ix, ty = yon === 'v' ? iy - 2 : iy - (e.tur === 'LED' || e.tur === 'BTN' ? 42 : 31);
    const an = yon === 'v' ? 'start' : 'middle';
    o.push(`<text x="${tx}" y="${ty}" font-size="12.5" fill="${par ? VURGU : '#eaf2ea'}" font-weight="700" text-anchor="${an}">${kacis(e.etiket)}</text>`);
    o.push(`<text x="${tx}" y="${ty + 15}" font-size="11.5" fill="#93b3a2" text-anchor="${an}">${kacis(e.deger)}</text>`);
  }
  // düğüm noktaları ve adları
  const renkAd = (d: number) => (d === (genP ?? -9) ? '#ff6b5e' : K.prob.ch2 === d && d !== 0 ? '#ffc83d' : d === 0 ? '#7d8791' : '#6fb3ff');
  for (const [d, [x, y]] of yer) {
    const ad: string[] = [];
    if (d === genP) ad.push('Vin'); if (d === K.prob.ch1) ad.push('CH1'); if (d === K.prob.ch2) ad.push('CH2');
    o.push(`<circle cx="${x}" cy="${y}" r="9" fill="${renkAd(d)}" fill-opacity="0.38"/><circle cx="${x}" cy="${y}" r="3.8" fill="#eaf2ea"/>`);
    o.push(`<text data-dugum="${d}" x="${y > ySat[0] ? x - 13 : x}" y="${y > ySat[0] ? y + 17 : y - 14}" data-yer="${x},${y}" font-size="11" fill="${DUGUM_YAZI}" text-anchor="${y > ySat[0] ? 'end' : 'middle'}"></text>`);
    if (ad.length) o.push(`<text x="${x}" y="${y - 28}" font-size="11.5" font-weight="700" fill="${ad.includes('CH2') ? '#3b8fe0' : ad.includes('CH1') ? '#3fbf6a' : '#c9ddd2'}" text-anchor="middle">${ad.join(' · ')}</text>`);
  }
  // 555: ayrı kutu; bacakları aynı harfi taşıyan düğümlere bağlı
  let sag = W; if (cipler.length) {
    const harf = new Map<number, string>(), al = (d: number) => { if (d === 0) return 'eksi'; if (!yer.has(d)) return ''; if (!harf.has(d)) harf.set(d, String.fromCharCode(65 + harf.size)); return harf.get(d)!; };
    cipler.forEach((c) => { const par = hl === c.id, r = par ? VURGU : SC, x = sag + 62, yy = 40; sag += 236; o.push(`<g data-p="${kacis(c.id)}"><rect x="${x}" y="${yy}" width="104" height="164" rx="6" fill="#16211d" stroke="${r}" stroke-width="2.2"/><text x="${x + 52}" y="${yy - 10}" font-size="13" font-weight="700" fill="${par ? VURGU : '#eaf2ea'}" text-anchor="middle">${kacis(c.ad)} · 555</text>`);
      c.b.forEach((d, i) => { const sol = i < 4, k = sol ? i : 7 - i, py = yy + 24 + k * 39, px = sol ? x : x + 104, q = sol ? -1 : 1, t = al(d); o.push(`${cizgi(px, py, px + q * 16, py, r)}<text x="${px - q * 7}" y="${py + 4}" font-size="11" fill="#c9ddd2" text-anchor="${sol ? 'start' : 'end'}">${RAF_BACAK.NE[i]}</text>${t ? `<text x="${px + q * 21}" y="${py + 4.5}" font-size="13" font-weight="700" fill="#ffd35c" text-anchor="${sol ? 'end' : 'start'}">${t}</text>` : ''}`); }); o.push('</g>'); });
    for (const [d, t] of harf) { const [x, y] = yer.get(d)!; o.push(`<circle cx="${x + 15}" cy="${y + 15}" r="9.5" fill="#0f1614" stroke="#ffd35c" stroke-width="1.4"/><text x="${x + 15}" y="${y + 19.5}" font-size="12.5" font-weight="700" fill="#ffd35c" text-anchor="middle">${t}</text>`); }
  }
  o.push(`<circle cx="${W - 120}" cy="${YB}" r="4" fill="#7d8791"/>`);
  return { yollar, toprak: toprak.map((t) => ({ ...t, y: YB })), svg: o.join(''), w: sag, h: Math.max(H + 4, cipler.length ? 216 : 0) };
}
