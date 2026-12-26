// OTOMATİK ŞEMA (v0.38.0): tahtadaki devreden devre şeması çizer. Düğümleri kaynaktan uzaklığa göre sütunlara dizer,
// parçaları düğümler arasına yerleştirir. Her sembol data-p ile parçanın kimliğini taşır; üstüne gelince tahtadaki eşi yanar.
import { adP, degerYaz, type Kurulum, type Masa, type Parca } from './devre.ts';

const SC = '#cfe3d8', VURGU = '#7fe0b4';
const kacis = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

interface Kenar { id: string; tur: string; a: number; b: number; etiket: string; deger: string; orta?: number }

function deger(p: Parca): string {
  switch (p.tur) {
    case 'R': case 'POT': return degerYaz(p.deger, 'Ω');
    case 'C': case 'CE': return degerYaz(p.deger, 'F');
    case 'L': return degerYaz(p.deger, 'H');
    case 'PIL': return `${p.deger.toString().replace('.', ',')} V`;
    case 'D': return p.renk ?? '1N4148';
    case 'LED': return p.renk ? ({ kirmizi: 'kırmızı', 'yesil-gap': 'yeşil', 'yesil-ingan': 'yeşil', sari: 'sarı', mavi: 'mavi', beyaz: 'beyaz', turuncu: 'turuncu' } as Record<string, string>)[p.renk] ?? '' : 'kırmızı';
    default: return '';
  }
}

/** Parça simgesi: (cx, cy) merkezli, 'h' yatay ya da 'v' dikey; uzunluk 44. Uçlara kadar tel çizilmez, çağıran çizer. */
function sembol(tur: string, cx: number, cy: number, yon: 'h' | 'v', renk: string, parlak: boolean): string {
  const g = (ic: string) => `<g transform="translate(${cx},${cy}) rotate(${yon === 'v' ? 90 : 0})" fill="none" stroke="${renk}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"${parlak ? ' filter="url(#lb-isik)"' : ''}>${ic}</g>`;
  switch (tur) {
    case 'R': return g('<polyline points="-22,0 -16,0 -12,-8 -4,8 4,-8 12,8 16,0 22,0"/>');
    case 'POT': return g('<polyline points="-22,0 -16,0 -12,-8 -4,8 4,-8 12,8 16,0 22,0"/><path d="M-8,-18 L8,-3 M8,-3 l-6,0 M8,-3 l0,-6"/>');
    case 'C': return g('<path d="M-22,0 H-4 M4,0 H22 M-4,-12 V12 M4,-12 V12"/>');
    case 'CE': return g('<path d="M-22,0 H-4 M4,0 H22 M-4,-12 V12"/><path d="M4,-12 Q9,0 4,12"/><path d="M-12,-9 h-5 m2.5,-2.5 v5" stroke-width="1.6"/>');
    case 'L': return g('<path d="M-22,0 H-16.5 a5.5,6 0 0 1 11,0 a5.5,6 0 0 1 11,0 a5.5,6 0 0 1 11,0 H22"/>');
    case 'D': return g('<path d="M-22,0 H-7 M7,0 H22 M-7,-10 L7,0 L-7,10 Z M7,-10 V10"/>');
    case 'LED': return g('<path d="M-22,0 H-7 M7,0 H22 M-7,-10 L7,0 L-7,10 Z M7,-10 V10"/><path d="M-1,-14 l6,-6 m-3,-0.5 l3,-0.5 l-0.5,3 M5,-10 l6,-6 m-3,-0.5 l3,-0.5 l-0.5,3"/>');
    case 'BTN': return g('<path d="M-22,0 H-10 M10,0 H22"/><circle cx="-10" cy="0" r="2"/><circle cx="10" cy="0" r="2"/><path d="M-10,0 L8,-11 M0,-16 V-9 M-6,-16 H6"/>');
    case 'PIL': return g('<path d="M-22,0 H-6 M6,0 H22 M-6,-12 V12 M6,-6 V6" stroke-width="2.6"/><path d="M-16,-9 h-6 m3,-3 v6" stroke-width="1.6"/>');
    case 'SRC': return `<g transform="translate(${cx},${cy})" fill="none" stroke="${renk}" stroke-width="2.2"${parlak ? ' filter="url(#lb-isik)"' : ''}><circle r="19"/><polyline points="-9,4 -9,-5 0,-5 0,4 9,4 9,-5" stroke="${VURGU}" stroke-width="1.8" stroke-linejoin="round"/></g>`;
    case 'DC': return `<g transform="translate(${cx},${cy})" fill="none" stroke="${renk}" stroke-width="2.2"${parlak ? ' filter="url(#lb-isik)"' : ''}><circle r="19"/><path d="M-7,3 H7 M-7,-5 H7 M0,-9 V-1" stroke="${VURGU}" stroke-width="1.8"/></g>`;
    default: return g('<rect x="-14" y="-7" width="28" height="14"/>');
  }
}

/** Şemanın iç SVG'si ve boyutları (genişlik, yükseklik). hl: vurgulanan parça kimliği. */
export function semaCiz(m: Masa, K: Kurulum, hl: string | null): { svg: string; w: number; h: number } {
  const kenar: Kenar[] = [];
  const dn = (b: string) => K.dugum(b) ?? -1;
  for (const p of m.parcalar) {
    const b = p.bacak.map(dn);
    if (b.some((x) => x < 0)) continue;
    const ad = adP(p);
    if (p.tur === 'POT') { kenar.push({ id: p.id, tur: 'POT', a: b[0], b: b[2], etiket: ad, deger: deger(p), orta: b[1] }); continue; }
    if (b[0] === b[1]) continue;
    kenar.push({ id: p.id, tur: p.tur, a: b[0], b: b[1], etiket: ad, deger: deger(p) });
  }
  const genP = K.dugum('gen+'), genN = K.dugum('gen-');
  if (m.uretec.acik && K.uretecEl >= 0 && genP !== undefined && genN !== undefined) kenar.unshift({ id: '#gen', tur: 'SRC', a: genP, b: genN, etiket: 'Üreteç', deger: m.uretec.sekil === 'kare' ? 'kare' : m.uretec.sekil === 'sin' ? 'sinüs' : 'üçgen' });
  const psP = K.dugum('ps+'), psN = K.dugum('ps-');
  if (m.kaynak.acik && K.kaynakEl >= 0 && psP !== undefined && psN !== undefined) kenar.unshift({ id: '#ps', tur: 'DC', a: psP, b: psN, etiket: 'Kaynak', deger: `${m.kaynak.v.toString().replace('.', ',')} V` });
  if (!kenar.length) return { svg: '', w: 0, h: 0 };

  // düğümler ve derinlik (kaynağın artı ucundan BFS, toprak hariç)
  const dugumler = new Set<number>();
  for (const e of kenar) { dugumler.add(e.a); dugumler.add(e.b); }
  const kom = new Map<number, number[]>();
  for (const e of kenar) { if (e.a === 0 || e.b === 0) continue; (kom.get(e.a) ?? kom.set(e.a, []).get(e.a)!).push(e.b); (kom.get(e.b) ?? kom.set(e.b, []).get(e.b)!).push(e.a); }
  const kokler = kenar.filter((e) => e.tur === 'SRC' || e.tur === 'DC' || e.tur === 'PIL').map((e) => (e.b === 0 ? e.a : e.b === 0 ? e.b : e.a));
  const derin = new Map<number, number>();
  const kuy: number[] = [];
  for (const k of kokler.length ? kokler : [[...dugumler].find((x) => x !== 0) ?? 0]) if (k !== 0 && !derin.has(k)) { derin.set(k, 0); kuy.push(k); }
  while (kuy.length) { const x = kuy.shift()!; for (const y of kom.get(x) ?? []) if (!derin.has(y)) { derin.set(y, derin.get(x)! + 1); kuy.push(y); } }
  for (const d of dugumler) if (d !== 0 && !derin.has(d)) derin.set(d, (Math.max(0, ...derin.values())) + 1);
  const sutunlar: number[][] = [];
  for (const [d, k] of derin) (sutunlar[k] ??= []).push(d);
  const DX = 150, DY = 86, X0 = 150, Y0 = 62;
  const yer = new Map<number, [number, number]>();
  sutunlar.forEach((s, k) => s?.forEach((d, i) => yer.set(d, [X0 + k * DX, Y0 + i * DY])));
  const maxRow = Math.max(1, ...sutunlar.map((s) => s?.length ?? 0));
  const kolSay = sutunlar.length;
  const YB = Y0 + (maxRow - 1) * DY + 96;   // toprak hattı
  const W = X0 + (kolSay - 1) * DX + 90, H = YB + 46;

  const o: string[] = [];
  const cizgi = (x1: number, y1: number, x2: number, y2: number, r = SC) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${r}" stroke-width="2" stroke-linecap="round"/>`;
  o.push(cizgi(30, YB, W - 30, YB));
  // toprak simgesi
  const gx = W - 52;
  o.push(cizgi(gx, YB, gx, YB + 10) + cizgi(gx - 13, YB + 10, gx + 13, YB + 10) + cizgi(gx - 8, YB + 17, gx + 8, YB + 17) + cizgi(gx - 3, YB + 24, gx + 3, YB + 24));
  const kaynakSay = new Map<number, number>();
  for (const e of kenar) {
    const par = hl === e.id;
    const renk = par ? VURGU : SC;
    const veri = `data-p="${kacis(e.id)}"`;
    const ya = yer.get(e.a), yb = yer.get(e.b);
    let ix: number, iy: number, yon: 'h' | 'v', yol = '';
    if (e.tur === 'SRC' || e.tur === 'DC') {
      // kaynak sol kenarda, artı düğüm ile toprak arasında
      const p = e.a === 0 ? yb : ya; if (!p) continue;
      const k = (kaynakSay.get(p[0]) ?? 0); kaynakSay.set(p[0], k + 1);
      ix = p[0] - 52 - k * 0; iy = (p[1] + YB) / 2; yon = 'v';
      yol = `M${p[0]},${p[1]} H${ix} V${iy - 22} M${ix},${iy + 22} V${YB} H${p[0] - 10}`;
      o.push(`<path d="${yol}" fill="none" stroke="${SC}" stroke-width="2"/>`);
      o.push(`<g ${veri}>${sembol(e.tur, ix, iy, 'v', renk, par)}</g>`);
      o.push(`<text x="${ix - 28}" y="${iy + 4}" font-size="12.5" fill="#c9ddd2" text-anchor="end">${kacis(e.etiket)}</text>`);
      o.push(`<text x="${ix - 28}" y="${iy + 20}" font-size="11.5" fill="#93b3a2" text-anchor="end">${kacis(e.deger)}</text>`);
      continue;
    }
    if (e.a === 0 || e.b === 0) {
      const p = e.a === 0 ? yb : ya; if (!p) continue;
      ix = p[0]; iy = (p[1] + YB) / 2; yon = 'v';
      o.push(`<path d="M${p[0]},${p[1]} V${YB}" fill="none" stroke="${SC}" stroke-width="2" ${veri}/>`);
      o.push(`<g ${veri}>${sembol(e.tur, ix, iy, 'v', renk, par)}</g>`);
      o.push(`<text x="${ix + 24}" y="${iy - 2}" font-size="12.5" fill="${par ? VURGU : '#eaf2ea'}" font-weight="700">${kacis(e.etiket)}</text>`);
      o.push(`<text x="${ix + 24}" y="${iy + 14}" font-size="11.5" fill="#93b3a2">${kacis(e.deger)}</text>`);
      continue;
    }
    if (!ya || !yb) continue;
    if (ya[0] === yb[0]) { // aynı sütun: dikey
      const ox = 36; ix = ya[0] + ox; iy = (ya[1] + yb[1]) / 2; yon = 'v';
      o.push(`<path d="M${ya[0]},${ya[1]} H${ix} V${iy - 22} M${ix},${iy + 22} V${yb[1]} H${yb[0]}" fill="none" stroke="${SC}" stroke-width="2"/>`);
    } else {
      const xm = ya[0] + (yb[0] - ya[0]) / 2;
      ix = (ya[0] + xm) / 2 + (xm - ya[0]) * 0.0; iy = ya[1]; yon = 'h';
      ix = ya[0] + (yb[0] - ya[0]) / 2 - (ya[1] === yb[1] ? 0 : 0);
      const yatay = ya[1] === yb[1];
      ix = yatay ? (ya[0] + yb[0]) / 2 : (ya[0] + xm) / 2 + 12;
      o.push(`<path d="M${ya[0]},${ya[1]} H${ix - 22} M${ix + 22},${ya[1]} H${xm} V${yb[1]} H${yb[0]}" fill="none" stroke="${SC}" stroke-width="2"/>`);
    }
    o.push(`<g ${veri}>${sembol(e.tur, ix, iy, yon, renk, par)}</g>`);
    const tx = yon === 'v' ? ix + 26 : ix, ty = yon === 'v' ? iy - 2 : iy - 32;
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
    if (ad.length) o.push(`<text x="${x}" y="${y - 14}" font-size="11.5" font-weight="700" fill="${ad.includes('CH2') ? '#3b8fe0' : ad.includes('CH1') ? '#3fbf6a' : '#c9ddd2'}" text-anchor="middle">${ad.join(' · ')}</text>`);
  }
  o.push(`<circle cx="${W - 120}" cy="${YB}" r="4" fill="#7d8791"/>`);
  return { svg: o.join(''), w: W, h: H + 4 };
}
