// LABORATUVAR MASASI (v0.38.0): breadboard, sinyal üreteci, iki kanallı osiloskop ve otomatik şema.
// Ekranda gördüğün her eğri çözücünün sonucundan çizilir (devre.ts → osiloskopCoz); formülden çizilen hiçbir şey yok.
// Düzen: tek SVG sahne (1600 × 796 birim), üstüne HTML ön paneller ve açılır pencereler. Hareket eden döngü yok:
// çizim yalnızca bir şey değişince yapılır, bu yüzden sayfa dışındayken ya da sekme gizliyken iş yapılmaz.
import { CIPLER, E12 } from '../led-fizik.ts';
import type { Tani } from './cozucu.ts';
import { dugme, type Dugme } from './dugme.ts';
import { adP, degerOku, degerYaz, osiloskopCoz, seramikKod, varsayilanMultimetre, type Iz, type Kurulum, type Masa, type Multimetre, type MultimetreKip, type Parca, type ParcaTur, type Tel, type Uc } from './devre.ts';
import { HAZIRLAR, hazirKur } from './hazir.ts';
import { BH, BW, BX, KOLON, OLUK_U, P, SATIR_U, SIRALAR, X1, Y0, ayir, enYakinDelik, gecerli, kolonX, seritDelikleri, seritId, tumDelikler, xy } from './kart.ts';
import { baglantiMetni, baglantidanMasa, dogrula, kaydet, kayitSil, kayitlar, metindenMasa, metne, TEL_RENKLERI } from './kayit.ts';
import { devreLedIleCoz, type LedDurum } from './led-durum.ts';
import { multimetreOlc, type MultimetreSonuc } from './multimetre.ts';
import { muhendis } from './olcu.ts';
import { etiket, kutu, parcaCiz, yerles, type Kutu } from './parca-ciz.ts';
import { semaCiz } from './sema.ts';
import { transistorDurumlari, transistorTanilari, bacakHarf, direncOku, isikLx, isikNe, isikYaz, sicaklikC, ucBacakli, type TransistorDurum } from './yari-iletken.ts';
import { yolBul, yolMetni, type Nk } from './yol.ts';

const NS = 'http://www.w3.org/2000/svg';
const W = 1600, YU = 104, VH = 796;
const YESIL1 = '#3fbf6a', MAVI2 = '#3b8fe0', TURUNCU = '#ff9f5a', SARI = '#ffe08a';
const TEL_RENK: Record<string, [string, string]> = {
  kirmizi: ['#d9443c', '#8c2520'], siyah: ['#3a4045', '#14181b'], yesil: ['#3fbf6a', '#1f7340'], mavi: ['#3b8fe0', '#1d548f'],
  sari: ['#f0c419', '#9a7d08'], beyaz: ['#ecece6', '#9a9a92'], turuncu: ['#f08a1c', '#98530a'],
};
const KUTULAR = {
  gen: { x: 40, y: 130, w: 210, h: 170 },
  ps: { x: 40, y: 660, w: 210, h: 140 },
  osk: { x: 530, y: 790, w: 330, h: 100 },
  raf: { x: 40, y: 312, w: 210, h: 336 },
  mm: { x: 874, y: 634, w: 204, h: 256 },
};
const MM_JAK: Record<'kirmizi' | 'siyah', Nk> = { kirmizi: [924, 650], siyah: [1034, 650] };
const MM_KIPLER: [MultimetreKip, string][] = [['V', 'DC V'], ['A', 'DC A'], ['ohm', 'Ω'], ['bip', 'Bip']];
const JAK: Record<string, { xy: Nk; ad: string; renk: string; cik: Nk }> = {
  'gen-': { xy: [250, 187], ad: '−', renk: '#41484e', cik: [1, 0] }, 'gen+': { xy: [250, 220], ad: '+', renk: '#e0483f', cik: [1, 0] },
  'ps-': { xy: [250, 744], ad: '−', renk: '#41484e', cik: [1, 0] }, 'ps+': { xy: [250, 700], ad: '+', renk: '#e0483f', cik: [1, 0] },
  ch1: { xy: [572, 790], ad: 'CH1', renk: YESIL1, cik: [0, -1] }, ch2: { xy: [652, 790], ad: 'CH2', renk: MAVI2, cik: [0, -1] }, gnd: { xy: [760, 790], ad: 'GND', renk: '#41484e', cik: [0, -1] },
};
const EKR = { x: 1105, y: 194, w: 440, h: 352, d: 44 };
const VDIV = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10];
const TDIV = [1e-6, 2e-6, 5e-6, 10e-6, 20e-6, 50e-6, 100e-6, 200e-6, 500e-6, 1e-3, 2e-3, 5e-3, 10e-3, 20e-3, 50e-3];
const PREFIKS: Record<ParcaTur, string> = { R: 'R', C: 'C', CE: 'C', L: 'L', LED: 'D', D: 'D', BTN: 'S', POT: 'P', PIL: 'B', Q: 'Q', M: 'Q', LDR: 'LDR', NTC: 'NTC', SW: 'A' };
const AD: Record<ParcaTur, string> = { R: 'Direnç', C: 'Seramik kondansatör', CE: 'Elektrolitik kondansatör', L: 'Bobin', LED: 'LED', D: 'Diyot', BTN: 'Düğme', POT: 'Potansiyometre', PIL: '9 V pil', Q: 'Transistör', M: 'MOSFET', LDR: 'Işığa duyarlı direnç (LDR)', NTC: 'Isıya duyarlı direnç (NTC)', SW: 'Sürgülü anahtar' };
const RAF_SIRA: ParcaTur[] = ['R', 'C', 'CE', 'L', 'LED', 'D', 'BTN', 'POT', 'PIL', 'Q', 'M', 'LDR', 'NTC'];
const VARSAYILAN: Record<ParcaTur, { deger: number; renk?: string }> = {
  R: { deger: 33e3 }, C: { deger: 10e-9, renk: '103' }, CE: { deger: 100e-6 }, L: { deger: 10e-3 }, LED: { deger: 1, renk: 'kirmizi' }, D: { deger: 1, renk: '1N4148' },
  BTN: { deger: 1 }, POT: { deger: 10e3 }, PIL: { deger: 9 },
  Q: { deger: 1, renk: '2N3904' }, M: { deger: 1, renk: '2N7000' }, LDR: { deger: 1 }, NTC: { deger: 1 }, SW: { deger: 1 },
};
const ACIKLIK: Record<ParcaTur, number> = { R: 6, C: 6, CE: 2, L: 6, LED: 2, D: 4, BTN: 0, POT: 4, PIL: 6, Q: 2, M: 2, LDR: 2, NTC: 2, SW: 2 };

const f1 = (x: number) => x.toFixed(1);
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
function s<K extends keyof SVGElementTagNameMap>(tag: K, at: Record<string, string | number> = {}, ust?: Element): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, tag);
  for (const k in at) e.setAttribute(k, String(at[k]));
  ust?.append(e);
  return e;
}
function h<K extends keyof HTMLElementTagNameMap>(tag: K, at: Record<string, string> = {}, ...cocuk: (Node | string)[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const k in at) { if (k === 'class') e.className = at[k]; else e.setAttribute(k, at[k]); }
  e.append(...cocuk);
  return e;
}
const yuzde = (x: number, y: number, w: number, hh: number) => `left:${(x / W) * 100}%;top:${((y - YU) / VH) * 100}%;width:${(w / W) * 100}%;height:${(hh / VH) * 100}%`;
const yazdir = (v: number, birim: string) => muhendis(v, birim).replace('.', ',');
/** Gereksiz sondaki sıfırları atan kısa yazım: "1,00 V" → "1 V", "1,50 V" → "1,5 V". */
const kisa = (v: number, birim: string) => yazdir(v, birim).replace(/,(\d*?)0+ /, (_x, a) => (a ? `,${a} ` : ' '));
const KISA_AD: Record<ParcaTur, string> = { R: 'Direnç', C: 'Seramik', CE: 'Elektrolitik', L: 'Bobin', LED: 'LED', D: 'Diyot', BTN: 'Düğme', POT: 'Pot', PIL: '9 V pil', Q: 'Transistör', M: 'MOSFET', LDR: 'LDR', NTC: 'NTC', SW: 'Sürgülü anahtar' };

type Sec = { k: 'p' | 't'; id: string } | null;
type Surukle =
  | { k: 'raf'; tur: ParcaTur }
  | { k: 'tasi'; id: string; ref: { c: number; r: number }; ilk: string[]; adim: boolean }
  | { k: 'bacak'; id: string; i: number; ilk: string[] }
  | { k: 'tel-uc'; id: string; u: 'a' | 'b'; ilk: Uc }
  | { k: 'tel-yeni'; a: Uc; bas: Nk }
  | { k: 'mm-prob'; uc: 'kirmizi' | 'siyah'; konum: Nk; ilk: string | null };

export function laboratuvarKur(kok: HTMLElement): () => void {
  const sahne = kok.querySelector<HTMLElement>('[data-sahne]')!;
  const ustBar = kok.querySelector<HTMLElement>('[data-ust]')!;
  const durumSatiri = kok.querySelector<HTMLElement>('[data-durum]')!;
  const tanilar = kok.querySelector<HTMLElement>('[data-tani]')!;
  const temizler: (() => void)[] = [];
  const dinle = <T extends EventTarget>(hedef: T, tur: string, fn: (e: any) => void, opt?: AddEventListenerOptions) => { hedef.addEventListener(tur, fn, opt); temizler.push(() => hedef.removeEventListener(tur, fn, opt)); };

  // ------------------------------------------------------------ durum
  let m: Masa = hazirKur(HAZIRLAR[0].id);
  const mmDurum = (): Multimetre => (m.mm ??= varsayilanMultimetre());
  let mmSonuc: MultimetreSonuc = multimetreOlc(m);
  let oncekiSurekli = false;
  let iz: Iz = osiloskopCoz(m);
  let K: Kurulum = iz.kurulum;
  let ledDurum = new Map<string, LedDurum>();
  let ledTani: Tani[] = [];
  let trDurum = new Map<string, TransistorDurum>();
  let sec: Sec = null;
  let renk = 'kirmizi';
  let vurgu: string | null = null;
  let akimAcik = false, semaAcik = true, tamDalga = false, imlecT: number | null = null;
  let acikAlet: 'gen' | 'ps' | 'osk' | null = null;
  let tdivOnce = m.osk.tdiv;
  let hayalet: Parca | null = null;
  let surukle: Surukle | null = null;
  let cozZamani = 0;
  const geriAl: string[] = [];
  const ileriAl: string[] = [];

  // ------------------------------------------------------------ SVG iskeleti
  const svg = s('svg', { viewBox: `0 ${YU} ${W} ${VH}`, class: 'lb-svg', role: 'img', 'aria-label': 'Laboratuvar masası: breadboard, sinyal üreteci, osiloskop, multimetre ve devre şeması', 'font-family': 'Inter, system-ui, sans-serif' });
  svg.innerHTML = `<defs>
<linearGradient id="lb-kart" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4eedd"/><stop offset="1" stop-color="#e9e1cb"/></linearGradient>
<linearGradient id="lb-oluk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfc6ae"/><stop offset="0.5" stop-color="#e1d9c3"/><stop offset="1" stop-color="#d4cbb3"/></linearGradient>
<linearGradient id="lb-dir" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0d9a6"/><stop offset="0.5" stop-color="#d9bb80"/><stop offset="1" stop-color="#b69556"/></linearGradient>
<radialGradient id="lb-disk" cx="0.38" cy="0.32" r="0.8"><stop offset="0" stop-color="#f6c862"/><stop offset="0.6" stop-color="#df9d2c"/><stop offset="1" stop-color="#b87a16"/></radialGradient>
<radialGradient id="lb-camsi" cx="0.38" cy="0.32" r="0.8"><stop offset="0" stop-color="#fff" stop-opacity="0.45"/><stop offset="1" stop-color="#000" stop-opacity="0.25"/></radialGradient>
<filter id="lb-g1" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="1.5" dy="3" stdDeviation="2.2" flood-color="#2b2210" flood-opacity="0.45"/></filter>
<filter id="lb-g2" x="-10%" y="-10%" width="120%" height="125%"><feDropShadow dx="0" dy="10" stdDeviation="12" flood-color="#000" flood-opacity="0.55"/></filter>
<filter id="lb-gt" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0.5" dy="2" stdDeviation="1.4" flood-color="#000" flood-opacity="0.4"/></filter>
<filter id="lb-isik" x="-40%" y="-80%" width="180%" height="260%"><feGaussianBlur stdDeviation="5"/></filter>
<clipPath id="lb-ekran"><rect x="${EKR.x}" y="${EKR.y}" width="${EKR.w}" height="${EKR.h}"/></clipPath>
</defs>`;
  const g = (sinif: string) => s('g', { class: sinif }, svg);
  const gSabit = g('lb-sabit'), gBant = g('lb-bant'), gSerit = g('lb-serit'), gParca = g('lb-parca'), gTel = g('lb-teller'), gProb = g('lb-problar'), gEkran = g('lb-ekranlar'), gSema = g('lb-sema');
  sahne.append(svg);
  const kaplama = h('div', { class: 'lb-kaplama' }); sahne.append(kaplama);

  const txt = (ust: Element, x: number, y: number, t: string, boy = 12, dolgu = '#eaf2ea', ek: Record<string, string | number> = {}) => {
    const e = s('text', { x: f1(x), y: f1(y), 'font-size': boy, fill: dolgu, ...ek }, ust); e.textContent = t; return e;
  };
  const alet = (ust: Element, k: { x: number; y: number; w: number; h: number }, ad: string, id: string, baslikYaz = true) => {
    const gr = s('g', { class: 'lb-alet', 'data-alet': id, tabindex: 0, role: 'button', 'aria-label': `${ad} ön panelini aç` }, ust);
    s('rect', { x: k.x, y: k.y, width: k.w, height: k.h, rx: 9, fill: '#0b2a22', stroke: '#25584a', 'stroke-width': 1.4, filter: 'url(#lb-gt)' }, gr);
    if (baslikYaz) txt(gr, k.x + 14, k.y + 22, ad, 12, '#7fe0b4', { 'font-weight': 700, 'letter-spacing': 1.2 });
    s('rect', { x: k.x + k.w - 28, y: k.y + 9, width: 16, height: 16, rx: 3, fill: 'none', stroke: '#5f8f7c', 'stroke-width': 1.2 }, gr);
    s('path', { d: `M${k.x + k.w - 23},${k.y + 20} L${k.x + k.w - 16},${k.y + 13} M${k.x + k.w - 21},${k.y + 13} L${k.x + k.w - 16},${k.y + 13} L${k.x + k.w - 16},${k.y + 18}`, fill: 'none', stroke: '#7fe0b4', 'stroke-width': 1.2, 'stroke-linecap': 'round' }, gr);
    return gr;
  };
  const jakCiz = (ust: Element, id: string) => {
    const j = JAK[id];
    const gr = s('g', { class: 'lb-jak', 'data-jak': id }, ust);
    s('circle', { cx: j.xy[0], cy: j.xy[1], r: 11, fill: 'transparent' }, gr);
    s('circle', { cx: j.xy[0], cy: j.xy[1], r: 9, fill: '#0b2a22', stroke: '#5f8f7c', 'stroke-width': 1.2 }, gr);
    s('circle', { cx: j.xy[0], cy: j.xy[1], r: 5.4, fill: j.renk, stroke: '#000', 'stroke-opacity': 0.35 }, gr);
    return gr;
  };

  // --- tahta (bir kez çizilir)
  s('rect', { x: BX, y: Y0, width: BW, height: BH, rx: 9, fill: 'url(#lb-kart)', stroke: '#bfb69b', 'stroke-width': 1.2, filter: 'url(#lb-g2)' }, gSabit);
  const oy = Y0 + OLUK_U * P;
  s('rect', { x: BX + 6, y: oy - 13, width: BW - 12, height: 26, rx: 4, fill: 'url(#lb-oluk)', stroke: '#c4bba1', 'stroke-width': 1 }, gSabit);
  for (const c of [1, 5, 10, 15, 20, 25, 30]) txt(gSabit, kolonX(c), oy + 3.5, String(c), 9.5, '#8a8470', { 'text-anchor': 'middle', 'font-weight': 600 });
  for (const [yr, col, isaret] of [[0.9, '#d9443c', '+'], [3.3, '#3b78d4', '−'], [18.7, '#d9443c', '+'], [21.1, '#3b78d4', '−']] as const) {
    s('line', { x1: kolonX(1) - 8, y1: Y0 + yr * P, x2: kolonX(29) + 8, y2: Y0 + yr * P, stroke: col, 'stroke-width': 1.8, 'stroke-linecap': 'round' }, gSabit);
    txt(gSabit, kolonX(1) - 20, Y0 + yr * P + 4, isaret, 13, col, { 'text-anchor': 'middle', 'font-weight': 700 });
  }
  for (const k of SIRALAR) txt(gSabit, kolonX(1) - 26, Y0 + SATIR_U[k] * P + 3.5, k, 9.5, '#8a8470', { 'text-anchor': 'middle' });
  {
    let d = '';
    for (const hole of tumDelikler()) { const [x, y] = xy(hole); d += `M${f1(x - 3.1)},${f1(y - 3.1)}h6.2v6.2h-6.2z`; }
    s('path', { d, fill: '#5e5846' }, gSabit);
  }

  // --- aletler (bir kez çizilir)
  alet(gSabit, KUTULAR.gen, 'SİNYAL ÜRETECİ', 'gen');
  const genSekil = s('polyline', { fill: 'none', stroke: '#7fe0b4', 'stroke-width': 2.2, 'stroke-linejoin': 'round' }, gSabit);
  const genYazi = [txt(gSabit, 62, 246, '', 12.5), txt(gSabit, 62, 268, '', 12.5, '#a9c7b8'), txt(gSabit, 62, 290, '', 11, '#6f917f')];
  jakCiz(gSabit, 'gen-'); jakCiz(gSabit, 'gen+');
  txt(gSabit, 236, 191, '−', 11, '#a9b4ba', { 'text-anchor': 'end' }); txt(gSabit, 236, 224, '+', 11, '#e0483f', { 'text-anchor': 'end' });
  alet(gSabit, KUTULAR.ps, 'GÜÇ KAYNAĞI', 'ps');
  const psYazi = [txt(gSabit, 62, 706, '', 22, '#eaf2ea', { 'font-weight': 700 }), txt(gSabit, 62, 732, '', 12.5, '#a9c7b8'), txt(gSabit, 62, 786, '', 11, '#6f917f')];
  jakCiz(gSabit, 'ps+'); jakCiz(gSabit, 'ps-');
  const oskKutu = alet(gSabit, KUTULAR.osk, 'OSİLOSKOP', 'osk', false);
  txt(oskKutu, 546, 880, 'OSİLOSKOP', 12, '#7fe0b4', { 'font-weight': 700, 'letter-spacing': 1.2 });
  for (const j of ['ch1', 'ch2', 'gnd']) { jakCiz(gSabit, j); txt(gSabit, JAK[j].xy[0], 818, JAK[j].ad, 11.5, j === 'ch1' ? YESIL1 : j === 'ch2' ? MAVI2 : '#a9b4ba', { 'text-anchor': 'middle', 'font-weight': 700 }); }
  const oskYazi = txt(gSabit, 546, 848, 'CH1 · CH2 probları ×10 (10 MΩ) · GND ucunu bağla', 12, '#a9c7b8');
  // ekran çerçevesi
  s('rect', { x: 1090, y: 130, width: 470, height: 472, rx: 9, fill: '#0b2a22', stroke: '#25584a', 'stroke-width': 1.4, filter: 'url(#lb-gt)' }, gSabit);
  txt(gSabit, 1106, 152, 'OSİLOSKOP · EKRAN', 12, '#7fe0b4', { 'font-weight': 700, 'letter-spacing': 1.2 });
  s('rect', { x: EKR.x, y: EKR.y, width: EKR.w, height: EKR.h, rx: 4, fill: '#03100c', stroke: '#1d4d3d' }, gSabit);
  for (let i = 0; i <= 10; i++) s('line', { x1: EKR.x + i * EKR.d, y1: EKR.y, x2: EKR.x + i * EKR.d, y2: EKR.y + EKR.h, stroke: '#1f5a47', 'stroke-opacity': i % 5 === 0 ? 0.9 : 0.45 }, gSabit);
  for (let j = 0; j <= 8; j++) s('line', { x1: EKR.x, y1: EKR.y + j * EKR.d, x2: EKR.x + EKR.w, y2: EKR.y + j * EKR.d, stroke: '#1f5a47', 'stroke-opacity': j % 4 === 0 ? 0.9 : 0.45 }, gSabit);
  for (let i = 0; i < 50; i++) s('line', { x1: EKR.x + (i * EKR.d) / 5, y1: EKR.y + 4 * EKR.d - 3, x2: EKR.x + (i * EKR.d) / 5, y2: EKR.y + 4 * EKR.d + 3, stroke: '#2f7a60' }, gSabit);
  // şema paneli çerçevesi
  const semaCerceve = s('rect', { x: 1090, y: 618, width: 470, height: 262, rx: 9, fill: '#0b2a22', stroke: '#25584a', 'stroke-width': 1.4, filter: 'url(#lb-gt)' }, gSabit);
  txt(gSabit, 1106, 641, 'DEVRE ŞEMASI', 12, '#7fe0b4', { 'font-weight': 700, 'letter-spacing': 1.2 });
  const semaIpucu = txt(gSabit, 1500, 641, 'parçanın üstüne gel → tahtada yanar', 10.5, '#6f917f', { 'text-anchor': 'end' });
  // multimetre gövdesi ve üst prob yuvaları (osk x=530..860 ile şema x=1090..1560 arasında çakışmaz)
  s('rect', { x: KUTULAR.mm.x, y: KUTULAR.mm.y, width: KUTULAR.mm.w, height: KUTULAR.mm.h, rx: 9, fill: '#0b2a22', stroke: '#25584a', 'stroke-width': 1.4, filter: 'url(#lb-gt)' }, gSabit);
  s('line', { x1: KUTULAR.mm.x + 10, y1: KUTULAR.mm.y + 32, x2: KUTULAR.mm.x + KUTULAR.mm.w - 10, y2: KUTULAR.mm.y + 32, stroke: '#1d4d3d', 'stroke-width': 1 }, gSabit);
  txt(gSabit, MM_JAK.kirmizi[0] - 18, MM_JAK.kirmizi[1] + 5, '+', 16, '#e0483f', { 'text-anchor': 'end', 'font-weight': 700 });
  txt(gSabit, MM_JAK.siyah[0] - 18, MM_JAK.siyah[1] + 5, 'COM', 14.5, '#a9b4ba', { 'text-anchor': 'end', 'font-weight': 700 });
  for (const uc of ['kirmizi', 'siyah'] as const) {
    const [jx, jy] = MM_JAK[uc];
    s('circle', { cx: jx, cy: jy, r: 9.5, fill: '#081e18', stroke: '#5f8f7c', 'stroke-width': 1.2 }, gSabit);
    s('circle', { cx: jx, cy: jy, r: 5.5, fill: uc === 'kirmizi' ? '#e0483f' : '#41484e', stroke: '#000', 'stroke-opacity': 0.35 }, gSabit);
  }

  // ------------------------------------------------------------ HTML katmanı: raf, ekran başlığı, düğmeler, multimetre
  const yer = (el: HTMLElement, x: number, y: number, w: number, hh: number) => { el.style.cssText += yuzde(x, y, w, hh); return el; };
  const raf = h('section', { class: 'lb-raf', 'aria-label': 'Parça rafı' });
  raf.append(h('header', {}, h('b', {}, 'RAF'), h('span', {}, 'sürükle → deliğe tak')));
  const karo = h('div', { class: 'lb-karolar' }); raf.append(karo);
  for (const tur of RAF_SIRA) {
    const v = VARSAYILAN[tur];
    const p: Parca = { id: 'x', tur, deger: v.deger, renk: v.renk, bacak: ucBacakli(tur) ? ['a', 'b', 'c'] : ['a', 'b'] };
    const ox = 60, oyy = tur === 'Q' || tur === 'M' ? 38 : 30, d = tur === 'PIL' ? 56 : tur === 'POT' ? 44 : 50;
    const bc: Nk[] = ucBacakli(tur) ? [[ox - 22, oyy], [ox, oyy], [ox + 22, oyy]] : ['BTN', 'CE', 'LED', 'LDR', 'NTC'].includes(tur) ? [[ox - (tur === 'LDR' ? 26 : tur === 'NTC' ? 22 : 16), oyy], [ox + (tur === 'LDR' ? 26 : tur === 'NTC' ? 22 : 16), oyy]] : [[ox - d / 2, oyy], [ox + d / 2, oyy]];
    const yy = yerles(p, bc);
    const dugmeEl = h('button', { class: 'lb-karo', type: 'button', 'data-raf': tur, 'aria-label': `${AD[tur]} al; sürükle ya da Enter ile tahtaya yerleştir` });
    dugmeEl.innerHTML = `<svg viewBox="0 0 120 60" aria-hidden="true"><defs>${svg.querySelector('defs')!.innerHTML.replace(/id="lb-/g, 'id="lbk-').replace(/url\(#lb-/g, 'url(#lbk-')}</defs>${parcaCiz(p, yy, false).replace(/url\(#lb-/g, 'url(#lbk-')}</svg><span>${esc(KISA_AD[tur])}</span>`;
    karo.append(dugmeEl);
  }
  const telSecici = h('div', { class: 'lb-tel-renk', role: 'group', 'aria-label': 'Yeni telin rengi' }, h('span', {}, 'tel'));
  for (const r of TEL_RENKLERI) telSecici.append(h('button', { type: 'button', class: 'lb-renk', 'data-renk': r, 'aria-label': `${r} tel`, 'aria-pressed': r === renk ? 'true' : 'false', style: `--c:${TEL_RENK[r][0]}` }));
  raf.append(telSecici);
  kaplama.append(yer(raf, KUTULAR.raf.x, KUTULAR.raf.y, KUTULAR.raf.w, KUTULAR.raf.h));

  // multimetre ön yüzü (LCD, kip düğmeleri, sigorta sıfırlama)
  const mmKutu = h('section', { class: 'lb-mm', 'aria-label': 'Multimetre' });
  const mmKipAd = h('span', { class: 'lb-mm-kipad' }, 'DC V');
  const mmEkran = h('div', { class: 'lb-mm-deger', 'aria-live': 'polite' }, '—');
  const mmAlt = h('div', { class: 'lb-mm-alt', 'aria-live': 'polite' }, 'Probları deliğe sürükle');
  const mmLcd = h('div', { class: 'lb-mm-lcd' }, mmEkran, mmAlt);
  const mmKipler = h('div', { class: 'lb-mm-kipler', role: 'group', 'aria-label': 'Multimetre kipi' });
  for (const [k, ad] of MM_KIPLER) mmKipler.append(h('button', { type: 'button', class: 'lb-chip lb-mm-kip', 'data-mm-kip': k, 'aria-pressed': k === 'V' ? 'true' : 'false' }, ad));
  const mmSigortaBtn = h('button', { type: 'button', class: 'lb-mini lb-mm-sigorta', 'data-mm-sigorta': '', hidden: '' }, 'Sigortayı değiştir');
  const mmCikarBtn = h('button', { type: 'button', class: 'lb-mini lb-mm-cikar', 'data-mm-cikar': '', hidden: '' }, 'Probları çıkar');
  mmKutu.append(h('header', {}, h('b', {}, 'MULTİMETRE'), mmKipAd), mmLcd, mmKipler, h('div', { class: 'lb-mm-altbar' }, mmSigortaBtn, mmCikarBtn));
  kaplama.append(yer(mmKutu, KUTULAR.mm.x + 2, KUTULAR.mm.y + 34, KUTULAR.mm.w - 4, KUTULAR.mm.h - 36));

  const ekranBas = h('div', { class: 'lb-ekranbas' });
  const modDugme = (ad: string, mod: 'yt' | 'xy') => { const b = h('button', { type: 'button', class: 'lb-chip', 'data-mod': mod }, ad); return b; };
  const modYt = modDugme('Y–t', 'yt'), modXy = modDugme('X–Y', 'xy');
  const chipler = h('div', { class: 'lb-chipler' });
  const tamBtn = h('button', { type: 'button', class: 'lb-chip lb-tam', 'data-tamdalga': '' }, 'bütün dalgayı gör');
  ekranBas.append(h('div', { class: 'lb-mod' }, modYt, modXy), chipler, tamBtn);
  kaplama.append(yer(ekranBas, 1098, 134, 456, 30));
  const olcu = h('div', { class: 'lb-olcu', 'aria-live': 'polite' });
  kaplama.append(yer(olcu, 1100, 552, 456, 50));
  const pop = h('div', { class: 'lb-pop', hidden: '' }); kaplama.append(pop);
  const panel = h('div', { class: 'lb-onpanel', hidden: '' }); kaplama.append(panel);
  const semaBtn = h('button', { type: 'button', class: 'lb-mini', 'aria-label': 'Şemayı daralt ya da aç', 'aria-expanded': 'true' }, '▾');
  kaplama.append(yer(semaBtn, 1520, 622, 32, 26));

  // ------------------------------------------------------------ yardımcılar
  const nokta = (e: PointerEvent): Nk => { const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; const q = p.matrixTransform(svg.getScreenCTM()!.inverse()); return [q.x, q.y]; };
  const ucXY = (u: Uc): Nk => ('d' in u ? xy(u.d) : JAK[u.j].xy);
  const kullanim = (haric?: string): Map<string, string> => {
    const o = new Map<string, string>();
    for (const p of m.parcalar) if (p.id !== haric) p.bacak.forEach((b) => o.set(b, 'p:' + p.id));
    for (const t of m.teller) for (const u of [t.a, t.b]) if ('d' in u && t.id !== haric) o.set(u.d, 't:' + t.id);
    return o;
  };
  const jakKullanim = (haric?: string) => { const o = new Map<string, string>(); for (const t of m.teller) if (t.id !== haric) for (const u of [t.a, t.b]) if ('j' in u) o.set(u.j, t.id); return o; };
  const anaDelik = (d: string) => { const a = ayir(d); return !!a && a.k.length === 1; };
  /** Parça bacakları yerleştirilebilir mi: hepsi ana alanda, boş ve farklı şeritlerde. */
  const yerGecerli = (bacak: string[], haric?: string): boolean => {
    const kul = kullanim(haric);
    const seritler = new Set<string>();
    for (const b of bacak) { if (!gecerli(b) || !anaDelik(b) || kul.has(b)) return false; const sid = seritId(b); if (seritler.has(sid)) return false; seritler.add(sid); }
    return new Set(bacak).size === bacak.length;
  };
  const gorunenId = (tur: ParcaTur) => {
    const on = PREFIKS[tur]; let en = 0;
    for (const p of m.parcalar) if (PREFIKS[p.tur] === on) en = Math.max(en, Number(p.id.replace(/\D+/g, '')) || 0);
    return on + (en + 1);
  };
  const telId = () => { let en = 0; for (const t of m.teller) en = Math.max(en, Number(t.id.replace(/\D+/g, '')) || 0); return 'w' + (en + 1); };
  const satirNo = (k: string) => SIRALAR.indexOf(k as (typeof SIRALAR)[number]);
  const delikTut = (c: number, r: number): string | null => (c >= 1 && c <= KOLON && r >= 0 && r < SIRALAR.length ? `${c}${SIRALAR[r]}` : null);
  /** İşaretçinin altındaki ana-alan deliği (ray hariç); tahta dışındaysa null. */
  const anaDelikBul = (x: number, y: number, esik = 0.62 * P): string | null => {
    const c = Math.round((x - X1) / P) + 1;
    let en: string | null = null, ed = Infinity;
    for (let cc = c - 1; cc <= c + 1; cc++) for (const k of SIRALAR) { const d = `${cc}${k}`; if (!gecerli(d)) continue; const [px, py] = xy(d); const u = Math.hypot(px - x, py - y); if (u < ed) { ed = u; en = d; } }
    return en && ed <= esik ? en : null;
  };
  const delikDahil = (x: number, y: number) => enYakinDelik(x, y, 0.62 * P);
  const durum = (t: string) => { durumSatiri.textContent = t; };
  const kaydirGeri = () => { geriAl.push(metne(m)); if (geriAl.length > 40) geriAl.shift(); ileriAl.length = 0; };

  const parcaBacak = (p: Parca) => p.bacak.map(xy) as Nk[];
  const parcaKutu = (p: Parca): Kutu => kutu(p, yerles(p, parcaBacak(p)));
  const kayitTamam = (): Masa => m;
  let sesCtx: AudioContext | null = null;
  function bipCal() {
    try {
      const AC = globalThis.AudioContext || (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      sesCtx ??= new AC();
      if (sesCtx.state === 'suspended') void sesCtx.resume();
      const osc = sesCtx.createOscillator(), g0 = sesCtx.createGain();
      osc.type = 'sine'; osc.frequency.value = 2200;
      g0.gain.setValueAtTime(0.04, sesCtx.currentTime);
      g0.gain.exponentialRampToValueAtTime(0.0001, sesCtx.currentTime + 0.16);
      osc.connect(g0).connect(sesCtx.destination);
      osc.start(); osc.stop(sesCtx.currentTime + 0.17);
    } catch { /* ses izni yoksa sessiz geç */ }
  }
  temizler.push(() => { if (sesCtx) { void sesCtx.close(); sesCtx = null; } });

  // ------------------------------------------------------------ çözüm ve çizim
  function coz() {
    const t0 = performance.now();
    const mm = mmDurum();
    mmSonuc = multimetreOlc(m);
    if (mmSonuc.sigortaAtik && !mm.sigortaAtik) {
      mm.sigortaAtik = true;
    }
    const led = devreLedIleCoz(m);
    iz = led.iz; K = iz.kurulum;
    ledDurum = led.durumlar;
    trDurum = transistorDurumlari(m, iz);
    const say = new Map<string, number>(); // kapısı bir yere bağlı mı: aynı şeritte başka bir bacak ya da tel ucu
    for (const d of [...m.parcalar.flatMap((p) => p.bacak), ...m.teller.flatMap((t) => [t.a, t.b].flatMap((u) => ('d' in u ? [u.d] : [])))]) say.set(seritId(d), (say.get(seritId(d)) ?? 0) + 1);
    ledTani = [...led.tani, ...transistorTanilari(m, trDurum, (d) => (say.get(seritId(d)) ?? 0) > 1)];
    if (led.yeniYanan.length) {
      mmSonuc = multimetreOlc(m);
    }
    const simdiSurekli = mmSonuc.kip === 'bip' && mmSonuc.surekli;
    if (simdiSurekli && !oncekiSurekli) bipCal();
    oncekiSurekli = simdiSurekli;
    cozZamani = performance.now() - t0;
    tdivOnce = tamDalga ? tdivOnce : m.osk.tdiv;
    ciz();
  }
  let bekleyen = 0;
  function cozSoyle() { if (bekleyen) return; bekleyen = requestAnimationFrame(() => { bekleyen = 0; coz(); }); }
  temizler.push(() => { if (bekleyen) cancelAnimationFrame(bekleyen); });
  function ciz() { cizBantlar(); cizParcalar(); cizTeller(); cizProblar(); cizMultimetre(); cizEkran(); cizSema(); cizAletler(); cizTani(); cizPop(); cizUst(); }

  function cizBantlar() {
    gBant.replaceChildren();
    const vin = K.dugum('gen+'); const out = K.prob.ch2;
    for (const [d, bilgi] of K.ag) {
      const renkB = d === 0 ? '#7d8791' : d === vin ? '#ff6b5e' : d === out ? '#ffc83d' : null;
      if (!renkB) continue;
      for (const sid of bilgi.seritler) {
        if (sid[0] === 'u' || sid[0] === 'l') {
          const c = Number(sid.slice(1)); const [a, b] = sid[0] === 'u' ? ['a', 'e'] : ['f', 'j'];
          s('rect', { x: kolonX(c) - 10, y: Y0 + SATIR_U[a] * P - 11, width: 20, height: (SATIR_U[b] - SATIR_U[a]) * P + 22, rx: 6, fill: renkB, 'fill-opacity': 0.3 }, gBant);
        } else if (sid[0] === 'r') {
          const k = sid.slice(1);
          s('rect', { x: kolonX(1) - 12, y: Y0 + SATIR_U[k] * P - 10, width: kolonX(29) - kolonX(1) + 24, height: 20, rx: 6, fill: renkB, 'fill-opacity': 0.3 }, gBant);
        }
      }
    }
  }

  function cizParcalar() {
    gParca.replaceChildren();
    const hepsi = hayalet ? [...m.parcalar, hayalet] : m.parcalar;
    const akimKare = akimAcik ? kareBul() : null;
    for (const p of hepsi) {
      const yy = yerles(p, parcaBacak(p));
      const gr = s('g', { class: 'lb-p' + (hayalet === p ? ' lb-hayalet' : '') + (sec?.k === 'p' && sec.id === p.id ? ' lb-secili' : ''), 'data-parca': p.id }, gParca);
      const parlak = p.tur === 'LED' && hayalet !== p ? (ledDurum.get(p.id)?.parlaklik ?? 0) : 0;
      gr.innerHTML = parcaCiz(p, yy, vurgu === p.id || (sec?.k === 'p' && sec.id === p.id), parlak) + etiket(p, yy);
      gr.querySelectorAll('.lab-bacak').forEach((c, i) => { c.setAttribute('data-bacak', String(i)); (c as SVGElement).style.cursor = 'grab'; });
      if (akimKare && hayalet !== p) akimOku(gr, p, yy, akimKare);
    }
  }

  function kareBul() {
    if (!iz.kareler.length) return null;
    const t = imlecT ?? iz.sure * 0.3;
    let en = iz.kareler[0];
    for (const k of iz.kareler) if (Math.abs(k.t - t) < Math.abs(en.t - t)) en = k;
    return en;
  }
  const AKIM = '#b3261e'; // krem tahtada okunan kırmızı
  function akimOku(gr: SVGElement, p: Parca, yy: ReturnType<typeof yerles>, kare: NonNullable<ReturnType<typeof kareBul>>) {
    if (p.tur === 'Q' || p.tur === 'M') { // gövdenin üstünde ana akım, tabanın yanında taban akımı
      const e = K.parcaEl.get(p.id); if (!e) return;
      const yz = (i: number, y: number) => { if (Math.abs(i) < 1e-8) return; const q = s('text', { x: f1(yy.cx), y: f1(y), 'font-size': 12.5, fill: AKIM, 'text-anchor': 'middle', 'font-weight': 700, stroke: '#f4eedd', 'stroke-width': 4, 'paint-order': 'stroke' }, gr); q.textContent = i === kare.akim[e[0]] ? `${bacakHarf(p.tur)[2]}: ${yazdir(Math.abs(i), 'A')}` : `B: ${yazdir(Math.abs(i), 'A')}`; };
      yz(kare.akim[e[0]], yy.cy - 40); if (p.tur === 'Q') yz(kare.akim[e[1]], yy.cy - 54); return;
    }
    const el = K.parcaEl.get(p.id)?.[0]; if (el === undefined) return;
    const i = kare.akim[el]; if (!Number.isFinite(i)) return;
    let en = 1e-9; for (const a of kare.akim) en = Math.max(en, Math.abs(a));
    const oran = Math.min(1, Math.abs(i) / en);
    if (Math.abs(i) < 1e-9) return;
    const yon = i >= 0 ? 1 : -1;
    const deg = (yy.a * 180) / Math.PI;
    const ok = s('g', { class: 'lb-akim', transform: `translate(${f1(yy.cx)},${f1(yy.cy - 22)}) rotate(${f1(deg + (yon > 0 ? 0 : 180))})` }, gr);
    s('path', { d: 'M-16,0 H12 M5,-6 L13,0 L5,6', fill: 'none', stroke: AKIM, 'stroke-width': 2 + 2.4 * oran, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: 0.45 + 0.55 * oran }, ok);
    const yaz = s('text', { x: f1(yy.cx), y: f1(yy.cy - 33), 'font-size': 12.5, fill: AKIM, 'text-anchor': 'middle', 'font-weight': 700, stroke: '#f4eedd', 'stroke-width': 4, 'paint-order': 'stroke' }, gr);
    yaz.textContent = yazdir(Math.abs(i), 'A');
  }

  let telYollari = new Map<string, Nk[]>();
  function cizTeller() {
    gTel.replaceChildren();
    const engel: Kutu[] = [...m.parcalar.map(parcaKutu), ...Object.values(KUTULAR).map((k) => ({ x0: k.x, y0: k.y, x1: k.x + k.w, y1: k.y + k.h }))];
    const digerleri: Nk[][] = [];
    telYollari = new Map();
    const hepsi: (Tel & { gecici?: boolean })[] = [...m.teller];
    for (const t of hepsi) {
      const a = ucXY(t.a), b = ucXY(t.b);
      const yol = yolBul({ a, b, engeller: engel, digerleri, cikisA: 'j' in t.a ? JAK[t.a.j].cik : undefined, cikisB: 'j' in t.b ? JAK[t.b.j].cik : undefined });
      digerleri.push(yol); telYollari.set(t.id, yol);
      telGovde(t, yol, gTel);
    }
    if (surukle?.k === 'tel-yeni') {
      const gc = s('g', { class: 'lb-tel lb-gecici' }, gTel);
      const yol = yolBul({ a: ucXY(surukle.a), b: surukle.bas, engeller: engel, digerleri });
      const [r0, r1] = TEL_RENK[renk];
      s('path', { d: yolMetni(yol), fill: 'none', stroke: r1, 'stroke-width': P / 4 + 1.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, gc);
      s('path', { d: yolMetni(yol), fill: 'none', stroke: r0, 'stroke-width': P / 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: 0.8 }, gc);
    }
  }
  function telGovde(t: Tel, yol: Nk[], ust: Element) {
    const [r0, r1] = TEL_RENK[t.renk] ?? TEL_RENK.siyah;
    const gr = s('g', { class: 'lb-tel' + (sec?.k === 't' && sec.id === t.id ? ' lb-secili' : ''), 'data-tel': t.id }, ust);
    const d = yolMetni(yol);
    s('path', { d, fill: 'none', stroke: 'transparent', 'stroke-width': 16, class: 'lb-vurus' }, gr);
    s('path', { d, fill: 'none', stroke: r1, 'stroke-width': P / 4 + 1.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', filter: 'url(#lb-gt)' }, gr);
    s('path', { d, fill: 'none', stroke: r0, 'stroke-width': P / 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, gr);
    s('path', { d, fill: 'none', stroke: '#fff', 'stroke-opacity': 0.22, 'stroke-width': 1.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', transform: 'translate(-1,-1.2)' }, gr);
    for (const u of ['a', 'b'] as const) {
      const [x, y] = ucXY(t[u]);
      s('circle', { cx: x, cy: y, r: 4.6, fill: r1, stroke: '#0008', 'stroke-width': 0.6 }, gr);
      s('circle', { cx: x, cy: y, r: 9, fill: 'transparent', class: 'lb-uc', 'data-u': u }, gr);
    }
  }

  function cizProblar() {
    gProb.replaceChildren();
    const mm = mmDurum();
    for (const uc of ['siyah', 'kirmizi'] as const) {
      const [jx, jy] = MM_JAK[uc];
      const renk0 = uc === 'kirmizi' ? '#e0483f' : '#3a4045';
      const renk1 = uc === 'kirmizi' ? '#8c2520' : '#14181b';
      const renkPar = uc === 'kirmizi' ? '#ff7c73' : '#7a848c';
      const sur = surukle?.k === 'mm-prob' && surukle.uc === uc ? surukle : null;
      const delik = sur ? delikDahil(sur.konum[0], sur.konum[1]) : mm[uc];
      const aktif = !!(sur || delik);
      const [tx, ty]: Nk = delik ? xy(delik) : sur ? sur.konum : [jx, jy];
      const gr = s('g', {
        class: 'lb-mprob' + (aktif ? ' lb-mprob-takili' : ''),
        'data-mprob': uc,
        role: 'button',
        'aria-label': `${uc === 'kirmizi' ? 'Kırmızı (+)' : 'Siyah (COM)'} prob${delik ? ` (${delik})` : ' (yuvasında)'}: breadboard deliğine sürükle`,
      }, gProb);

      if (!aktif) {
        // Yuvasında park hâlinde prob ucu: tutup sürüklenmeye hazır
        s('circle', { cx: jx, cy: jy, r: 15, fill: 'transparent' }, gr);
        s('circle', { cx: jx, cy: jy, r: 7.5, fill: renk0, stroke: renkPar, 'stroke-width': 1.4, filter: 'url(#lb-gt)' }, gr);
        s('circle', { cx: jx, cy: jy, r: 2.6, fill: '#dfe5e8' }, gr);
        continue;
      }

      // Prob gövdesi: kırmızı sola-yukarı, siyah sağa-yukarı açılı ki komşu deliklerde birbirini örtmesin
      const dx = uc === 'kirmizi' ? -0.52 : 0.52;
      const dy = -0.854;
      const nx = tx + dx * 13, ny = ty + dy * 13;
      const gx = tx + dx * 45, gy = ty + dy * 45;
      // Esnek kablo: multimetre jakından prob sapının kuyruğuna yumuşak eğri
      const c1x = jx + (uc === 'kirmizi' ? -28 : 28), c1y = jy - 52;
      const c2x = gx + (gx - tx) * 0.8, c2y = Math.min(gy + 46, jy - 16);
      const dYol = `M${f1(jx)},${f1(jy)} C${f1(c1x)},${f1(c1y)} ${f1(c2x)},${f1(c2y)} ${f1(gx)},${f1(gy)}`;
      s('path', { d: dYol, fill: 'none', stroke: renk1, 'stroke-width': 5.2, 'stroke-linecap': 'round', opacity: 0.9 }, gr);
      s('path', { d: dYol, fill: 'none', stroke: renk0, 'stroke-width': 3.4, 'stroke-linecap': 'round', opacity: 0.95 }, gr);
      // Metal iğne ucu ve deliğe temas noktası
      s('circle', { cx: f1(tx), cy: f1(ty), r: 3.4, fill: '#e8eef0', stroke: '#23282b', 'stroke-width': 0.9 }, gr);
      s('line', { x1: f1(tx), y1: f1(ty), x2: f1(nx), y2: f1(ny), stroke: '#cfd8dc', 'stroke-width': 2.4, 'stroke-linecap': 'round' }, gr);
      // Yalıtımlı prob sapı
      s('line', { x1: f1(nx), y1: f1(ny), x2: f1(gx), y2: f1(gy), stroke: renk1, 'stroke-width': 8.6, 'stroke-linecap': 'round', filter: 'url(#lb-gt)' }, gr);
      s('line', { x1: f1(nx), y1: f1(ny), x2: f1(gx), y2: f1(gy), stroke: renk0, 'stroke-width': 6.4, 'stroke-linecap': 'round' }, gr);
      s('line', { x1: f1(nx + dx * 4), y1: f1(ny + dy * 4), x2: f1(nx + dx * 26), y2: f1(ny + dy * 26), stroke: renkPar, 'stroke-width': 1.4, 'stroke-linecap': 'round', opacity: 0.7 }, gr);
      // Rahat yakalama alanı
      s('circle', { cx: f1(tx), cy: f1(ty), r: 15, fill: 'transparent' }, gr);
      s('line', { x1: f1(tx), y1: f1(ty), x2: f1(gx), y2: f1(gy), stroke: 'transparent', 'stroke-width': 20 }, gr);
    }
  }

  function cizMultimetre() {
    const mm = mmDurum();
    const kipEtiket = MM_KIPLER.find(([k]) => k === mm.kip)?.[1] ?? 'DC V';
    mmKipAd.textContent = kipEtiket;
    mmEkran.textContent = mmSonuc.ekran;
    mmAlt.textContent = mmSonuc.alt;
    mmLcd.classList.toggle('lb-mm-sig', mmSonuc.sigortaAtik && mm.kip === 'A');
    mmLcd.classList.toggle('lb-mm-bip', mmSonuc.kip === 'bip' && mmSonuc.surekli);
    mmLcd.classList.toggle('lb-mm-uyari', mmSonuc.enerjili || mmSonuc.kaynakCC);
    mmKipler.querySelectorAll<HTMLButtonElement>('[data-mm-kip]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.mmKip === mm.kip));
    });
    mmSigortaBtn.hidden = !mm.sigortaAtik;
    mmCikarBtn.hidden = mm.sigortaAtik || (!mm.kirmizi && !mm.siyah);
  }

  function cizEkran() {
    gEkran.replaceChildren();
    const o = m.osk;
    const kl = s('g', { 'clip-path': 'url(#lb-ekran)' }, gEkran);
    const bit = EKR.y + EKR.h, D = EKR.d;
    const nokta = (t: number, v: number, kn: 'ch1' | 'ch2') => `${f1(EKR.x + (t / iz.sure) * EKR.w)},${f1(bit - (o[kn].konum + v / o[kn].vdiv) * D)}`;
    const yol = (a: Float64Array, kn: 'ch1' | 'ch2', renkC: string, kal = 2.2) => {
      if (!iz.t.length) return;
      const adim = Math.max(1, Math.floor(iz.t.length / 900));
      const pts: string[] = [];
      for (let i = 0; i < iz.t.length; i += adim) pts.push(nokta(iz.t[i], a[i], kn));
      s('polyline', { points: pts.join(' '), fill: 'none', stroke: renkC, 'stroke-width': kal, 'stroke-linejoin': 'round', class: 'lb-iz' }, kl);
    };
    // sıfır işaretleri
    for (const [kn, c] of [['ch1', YESIL1], ['ch2', MAVI2]] as const) if (o[kn].acik) {
      const y = bit - o[kn].konum * D;
      s('path', { d: `M${EKR.x + 1},${f1(y)} l9,-5 v10 z`, fill: c, opacity: 0.85 }, gEkran);
    }
    if (o.mod === 'yt') {
      if (o.math && o.ch1.acik && o.ch2.acik) yol(iz.math, 'ch1', TURUNCU);
      if (o.ch2.acik) yol(iz.ch2, 'ch2', MAVI2);
      if (o.ch1.acik) yol(iz.ch1, 'ch1', YESIL1);
      // tetik işareti
      const ty = bit - (o[o.tetikKaynak].konum + o.tetikSeviye / o[o.tetikKaynak].vdiv) * D;
      s('path', { d: `M${EKR.x + EKR.w - 1},${f1(ty)} l-9,-5 v10 z`, fill: SARI, opacity: 0.8 }, gEkran);
      // τ imleçleri: yalnız gerçekten tek üstel eğri ölçüldüyse
      const ta = iz.olc.tau;
      if (ta && o.ch2.acik && o.ch1.acik) {
        const X = (t: number) => EKR.x + (t / iz.sure) * EKR.w;
        const Yv = (v: number) => bit - (o.ch2.konum + v / o.ch2.vdiv) * D;
        const c1x = X(ta.tKenar), c2x = X(ta.tKenar + ta.tau);
        if (c2x < EKR.x + EKR.w) {
          for (const x of [c1x, c2x]) s('line', { x1: f1(x), y1: EKR.y, x2: f1(x), y2: bit, stroke: SARI, 'stroke-width': 1.2, 'stroke-dasharray': '5 4' }, gEkran);
          s('line', { x1: EKR.x, y1: f1(Yv(ta.vTau)), x2: EKR.x + EKR.w, y2: f1(Yv(ta.vTau)), stroke: SARI, 'stroke-width': 1.2, 'stroke-dasharray': '5 4' }, gEkran);
          s('circle', { cx: f1(c2x), cy: f1(Yv(ta.vTau)), r: 4.2, fill: SARI }, gEkran);
          const bx = Math.min(c2x + 10, EKR.x + EKR.w - 130), by = Math.min(Yv(ta.vTau) + 14, bit - 46);
          s('rect', { x: f1(bx), y: f1(by), width: 122, height: 38, rx: 5, fill: '#03100c', 'fill-opacity': 0.9, stroke: SARI, 'stroke-opacity': 0.7 }, gEkran);
          txt(gEkran, bx + 8, by + 16, `τ = ${yazdir(ta.tau, 's')}`, 13, SARI, { 'font-weight': 700 });
          txt(gEkran, bx + 8, by + 31, `VC = ${yazdir(ta.vTau, 'V')} (%63,2)`, 10.5, '#d9c27a');
        }
      }
      // zaman imleci (akım yolu için)
      if (akimAcik && imlecT !== null) { const x = EKR.x + (imlecT / iz.sure) * EKR.w; s('line', { x1: f1(x), y1: EKR.y, x2: f1(x), y2: bit, stroke: '#ffffff', 'stroke-opacity': 0.55, 'stroke-width': 1 }, gEkran); }
      txt(gEkran, EKR.x + 8, bit - 8, iz.tetikSure === null ? 'tetik: yok · serbest' : `tetik: ${o.tetikKaynak.toUpperCase()} ${o.kenar === 'yuk' ? '↑' : '↓'} ${yazdir(o.tetikSeviye, 'V')}`, 10.5, '#6f917f');
    } else {
      // X–Y: x = CH1, y = CH2; ekranın ortası sıfır
      const cx0 = EKR.x + EKR.w / 2, cy0 = EKR.y + EKR.h / 2;
      const pts: string[] = [];
      const adim = Math.max(1, Math.floor(iz.t.length / 900));
      for (let i = 0; i < iz.t.length; i += adim) pts.push(`${f1(cx0 + (iz.ch1[i] / o.ch1.vdiv) * D)},${f1(cy0 - (iz.ch2[i] / o.ch2.vdiv) * D)}`);
      if (pts.length) s('polyline', { points: pts.join(' '), fill: 'none', stroke: '#9be8bd', 'stroke-width': 2, 'stroke-linejoin': 'round' }, kl);
      txt(gEkran, EKR.x + 8, bit - 8, 'X–Y: yatay CH1, düşey CH2 · sıfır ekranın ortasında', 10.5, '#6f917f');
    }
    if (!iz.t.length) txt(gEkran, EKR.x + EKR.w / 2, EKR.y + EKR.h / 2, 'Çizilecek sinyal yok', 14, '#6f917f', { 'text-anchor': 'middle' });
    // zaman imleci için çizim dışı alan: pointer olayları sahne olayında
  }

  function cizSema() {
    gSema.replaceChildren();
    semaCerceve.setAttribute('height', semaAcik ? '262' : '34');
    semaIpucu.setAttribute('visibility', semaAcik ? 'visible' : 'hidden');
    semaBtn.textContent = semaAcik ? '▾' : '▸'; semaBtn.setAttribute('aria-expanded', String(semaAcik));
    if (!semaAcik) return;
    const r = semaCiz(m, K, vurgu);
    if (!r.w) { txt(gSema, 1325, 760, 'Devre kurulunca şema burada çıkar.', 12.5, '#6f917f', { 'text-anchor': 'middle' }); return; }
    const kap = s('svg', { x: 1098, y: 650, width: 454, height: 222, viewBox: `0 0 ${r.w} ${r.h}`, preserveAspectRatio: 'xMidYMid meet', 'font-family': 'Inter, system-ui, sans-serif' }, gSema);
    kap.innerHTML = `<defs><filter id="lb-isik" x="-40%" y="-80%" width="180%" height="260%"><feGaussianBlur stdDeviation="4"/></filter></defs>` + r.svg;
  }

  function cizAletler() {
    const u = m.uretec;
    const a = EKR.x; void a;
    const y0 = u.acik ? 1 : 0;
    const pts = u.sekil === 'kare' ? '62,196 62,176 88,176 88,214 114,214 114,176 140,176 140,214 166,214' : u.sekil === 'sin' ? Array.from({ length: 28 }, (_, i) => `${62 + i * 4},${(195 - 19 * Math.sin((i / 27) * 4 * Math.PI)).toFixed(1)}`).join(' ') : '62,214 88,176 114,214 140,176 166,214';
    genSekil.setAttribute('points', pts); genSekil.setAttribute('opacity', String(0.35 + 0.65 * y0));
    genYazi[0].textContent = `${u.sekil === 'kare' ? 'kare dalga' : u.sekil === 'sin' ? 'sinüs' : 'üçgen dalga'} · ${kisa(u.f, 'Hz')}${u.acik ? '' : ' · kapalı'}`;
    genYazi[1].textContent = `${kisa(u.ofset - u.vpp / 2, 'V')} – ${kisa(u.ofset + u.vpp / 2, 'V')} arası`;
    genYazi[2].textContent = `ofset ${kisa(u.ofset, 'V')} · genlik ${kisa(u.vpp, 'V')}pp`;
    const k = m.kaynak;
    psYazi[0].textContent = `${k.v.toFixed(1).replace('.', ',')} V`; psYazi[1].textContent = k.acik ? `akım sınırı ${yazdir(k.ilim, 'A')}` : 'kapalı';
    psYazi[2].textContent = 'sabit gerilim · sınırda sabit akım';
    oskYazi.textContent = m.osk.ch1.acik || m.osk.ch2.acik ? `CH1 → ${jakDelik('ch1')} · CH2 → ${jakDelik('ch2')} · GND → ${jakDelik('gnd')}` : 'iki kanal da kapalı';
    // ön panel açıkken kutuyu vurgula
    svg.querySelectorAll('.lb-alet').forEach((e) => e.classList.toggle('lb-acik', e.getAttribute('data-alet') === acikAlet));
  }
  const jakDelik = (j: string) => { const t = m.teller.find((x) => ('j' in x.a && x.a.j === j) || ('j' in x.b && x.b.j === j)); if (!t) return 'bağlı değil'; const o = 'j' in t.a && t.a.j === j ? t.b : t.a; return 'd' in o ? o.d : JAK[o.j].ad; };

  function cizTani() {
    tanilar.replaceChildren();
    // Açık bacak zaten söylendiyse aynı parçanın düğüm uyarısını yineleme
    const acik = iz.tani.some((t) => t.metin.includes('açık uç'));
    const tum = [...ledTani, ...mmSonuc.tani, ...iz.tani.filter((t) => !(acik && t.metin.startsWith('Düğüm ')))];
    const l = tum.slice(0, 8);
    if (!l.length) { tanilar.append(h('li', { class: 'lb-iyi' }, m.parcalar.length ? 'Devre kapalı ve sağlam görünüyor; ekran çözücünün sonucunu gösteriyor.' : 'Tahta boş: raftan bir parça sürükle ya da yukarıdan bir hazır devre seç.')); }
    for (const t of l) tanilar.append(h('li', { class: 'lb-' + t.tur }, t.metin));
    const olc = iz.olc, o = m.osk;
    olcu.replaceChildren();
    const satir = (c: string, ad: string, txtv: string) => h('span', {}, h('b', { style: `color:${c}` }, ad), ' ', txtv);
    const f1v = olc.f1 !== null ? yazdir(olc.f1, 'Hz') : '—';
    if (o.mod === 'xy') { olcu.append(satir('#9be8bd', 'X–Y', 'yatay CH1, düşey CH2')); return; }
    if (o.ch1.acik) olcu.append(satir(YESIL1, 'CH1', `f = ${f1v} · Vpp = ${yazdir(olc.vpp1, 'V')}`));
    if (o.ch2.acik) olcu.append(satir(MAVI2, 'CH2', olc.tau ? `τ = ${yazdir(olc.tau.tau, 's')} · Vpp = ${yazdir(olc.vpp2, 'V')}` : `Vpp = ${yazdir(olc.vpp2, 'V')}`));
    if (o.math && o.ch1.acik && o.ch2.acik) olcu.append(satir(TURUNCU, 'MATH', `CH1 − CH2 · tepe = ${yazdir(olc.vppMath, 'V')}`));
    if (olc.faz !== null) olcu.append(satir('#d7e3dc', 'faz', `CH2, CH1'e göre ${olc.faz.toFixed(1).replace('.', ',')}°`));
    const rc = rcDegeri(); if (rc !== null && olc.tau) olcu.append(satir('#93b3a2', 'R·C', yazdir(rc, 's')));
  }
  const rcDegeri = (): number | null => { const r = m.parcalar.filter((p) => p.tur === 'R'), c = m.parcalar.filter((p) => p.tur === 'C' || p.tur === 'CE'); return r.length === 1 && c.length === 1 ? r[0].deger * c[0].deger : null; };

  function cizUst() {
    const o = m.osk;
    chipler.replaceChildren();
    const chip = (c: string, t: string, ac: boolean) => chipler.append(h('button', { type: 'button', class: 'lb-chip lb-ch', 'data-ac-alet': 'osk', style: `--c:${c}`, 'aria-pressed': String(ac) }, t));
    chip(YESIL1, `CH1 ${kisa(o.ch1.vdiv, 'V')}/böl · ${o.ch1.ac ? 'AC' : 'DC'}${o.ch1.acik ? '' : ' · kapalı'}`, o.ch1.acik);
    chip(MAVI2, `CH2 ${kisa(o.ch2.vdiv, 'V')}/böl · ${o.ch2.ac ? 'AC' : 'DC'}${o.ch2.acik ? '' : ' · kapalı'}`, o.ch2.acik);
    chip('#ffffff', `${kisa(o.tdiv, 's')}/böl`, true);
    modYt.setAttribute('aria-pressed', String(o.mod === 'yt')); modXy.setAttribute('aria-pressed', String(o.mod === 'xy'));
    tamBtn.setAttribute('aria-pressed', String(tamDalga));
    tamBtn.textContent = tamDalga ? 'ayrıntıya dön' : 'bütün dalgayı gör';
    hazirSec.value = hazirTani();
    ustBar.querySelector('[data-akim]')?.setAttribute('aria-pressed', String(akimAcik));
    ustBar.querySelector('[data-sema]')?.setAttribute('aria-pressed', String(semaAcik));
    (ustBar.querySelector('[data-geri]') as HTMLButtonElement).disabled = !geriAl.length;
    (ustBar.querySelector('[data-ileri]') as HTMLButtonElement).disabled = !ileriAl.length;
  }
  const hazirTani = () => { for (const hz of HAZIRLAR) { const q = hazirKur(hz.id); if (JSON.stringify(q.parcalar) === JSON.stringify(m.parcalar).replace(/,"basili":(true|false)/g, '') && JSON.stringify(q.teller) === JSON.stringify(m.teller)) return hz.id; } return ''; };

  // ------------------------------------------------------------ seçili parça / tel penceresi
  function cizPop() {
    if (!sec) { pop.hidden = true; return; }
    // sürgü elindeyken pencereyi yeniden kurma, yoksa sürükleme kopuyor
    const od = document.activeElement; if (!pop.hidden && pop.dataset.kim === sec.id && od instanceof HTMLInputElement && od.type === 'range' && pop.contains(od)) return;
    pop.dataset.kim = sec.id; pop.replaceChildren();
    let cx0 = 0, cy0 = 0;
    if (sec.k === 'p') {
      const p = m.parcalar.find((q) => q.id === sec!.id); if (!p) { sec = null; pop.hidden = true; return; }
      const yy = yerles(p, parcaBacak(p)); const k = kutu(p, yy); cx0 = (k.x0 + k.x1) / 2; cy0 = k.y1 + 30;
      pop.append(h('b', {}, `${adP(p)} · ${AD[p.tur]}`));
      if (p.tur === 'R' || p.tur === 'C' || p.tur === 'CE' || p.tur === 'L' || p.tur === 'POT' || p.tur === 'PIL') {
        const birim = p.tur === 'R' || p.tur === 'POT' ? 'Ω' : p.tur === 'L' ? 'H' : p.tur === 'PIL' ? 'V' : 'F';
        const giris = h('input', { type: 'text', value: p.tur === 'PIL' ? String(p.deger) : degerYaz(p.deger, birim), 'aria-label': 'Değer', inputmode: 'text', spellcheck: 'false' });
        giris.addEventListener('change', () => {
          const x = degerOku(giris.value.replace(/[ΩFHV]|ohm/gi, ''));
          if (x === null) { giris.classList.add('lb-yanlis'); durum('Değeri okuyamadım. "4,7n", "33k" ya da "100µ" gibi yaz.'); return; }
          kaydirGeri(); p.deger = x; if (p.tur === 'C') p.renk = seramikKod(x); coz();
        });
        giris.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') giris.blur(); });
        pop.append(h('label', {}, 'değer ', giris));
        if (p.tur === 'R') {
          const sel = h('select', { 'aria-label': 'E12 değeri seç' }, h('option', { value: '' }, 'E12 …'));
          for (const dec of [1, 10, 100, 1e3, 1e4, 1e5, 1e6]) for (const e of E12) { const v = Math.round(e * dec * 10) / 10; sel.append(h('option', { value: String(v) }, degerYaz(v, 'Ω'))); }
          sel.addEventListener('change', () => { if (!sel.value) return; kaydirGeri(); p.deger = Number(sel.value); coz(); });
          pop.append(sel);
        }
      }
      if (p.tur === 'POT') {
        const ks = h('input', { type: 'range', min: '0', max: '1', step: '0.01', value: String(p.poz ?? 0.5), 'aria-label': 'Kaydırıcı konumu' });
        ks.addEventListener('input', () => { p.poz = Number(ks.value); cozSoyle(); });
        ks.addEventListener('change', () => kaydirGeri());
        pop.append(h('label', {}, 'kaydırıcı ', ks));
      }
      if (p.tur === 'LDR' || p.tur === 'NTC') {
        const isik = p.tur === 'LDR', ks = h('input', { type: 'range', min: '0', max: '1', step: '0.01', value: String(p.poz ?? (isik ? 0.6 : 0.32)), 'aria-label': isik ? 'Işık' : 'Sıcaklık', 'data-surgu': '' }), yz = h('p', { class: 'lb-not' });
        const yazS = () => { yz.textContent = `${isik ? `${isikYaz(isikLx(p.poz))} (${isikNe(isikLx(p.poz))})` : `${Math.round(sicaklikC(p.poz))} °C`} · ${degerYaz(Number(direncOku(p).toPrecision(3)), 'Ω')}`; };
        ks.addEventListener('pointerdown', () => kaydirGeri()); ks.addEventListener('input', () => { p.poz = Number(ks.value); yazS(); cozSoyle(); });
        yazS(); pop.append(h('label', {}, isik ? 'karanlık ' : 'soğuk ', ks, isik ? ' aydınlık' : ' sıcak'), yz);
      }
      if (p.tur === 'Q' || p.tur === 'M') {
        const q = p.tur === 'Q', sel = h('select', { 'aria-label': 'Tür' });
        for (const [v, ad] of q ? [['2N3904', '2N3904 · NPN'], ['2N3906', '2N3906 · PNP']] : [['2N7000', '2N7000 · N kanal'], ['BS250P', 'BS250P · P kanal']]) sel.append(h('option', { value: v }, ad));
        sel.value = p.renk ?? (q ? '2N3904' : '2N7000'); sel.addEventListener('change', () => { kaydirGeri(); p.renk = sel.value; coz(); });
        const p_ = p.renk === '2N3906' || p.renk === 'BS250P';
        pop.append(h('label', {}, 'tür ', sel), h('p', { class: 'lb-not' }, trDurum.get(p.id)?.cumle ?? 'Devreye bağlanınca burada ne yaptığı yazar.'),
          h('p', { class: 'lb-not' }, q ? (p_ ? 'E artıya, C yüke. B eksiye çekilince açılır (dirençle).' : 'E eksiye, C yüke. B\'ye dirençle artı verince açılır.') : p_ ? 'S artıya, D yüke. G eksiye çekilince açılır.' : 'S eksiye, D yüke. G\'ye artı verince açılır.'),
          h('a', { class: 'lb-ic', href: '/elektronik/aktif-komponentler/transistor/', target: '_blank' }, 'İçini gör'));
      }
      if (p.tur === 'LED') {
        const sel = h('select', { 'aria-label': 'LED rengi' });
        for (const c of CIPLER) sel.append(h('option', { value: c.id }, c.gorunur ? c.ad : `${c.ad} (görünmez)`));
        sel.value = p.renk ?? 'kirmizi';
        sel.addEventListener('change', () => { kaydirGeri(); p.renk = sel.value; coz(); });
        pop.append(h('label', {}, 'renk ', sel));
        const ld = ledDurum.get(p.id);
        if (p.yanik) {
          pop.append(h('p', { class: 'lb-not' }, 'Bu LED yanık (açık devre).'));
        } else if (ld && ld.ort > 0) {
          pop.append(h('p', { class: 'lb-not' }, `Ortalama ileri akım: ${yazdir(ld.ort, 'A')}`));
        }
      }
      if (p.tur === 'D') {
        const sel = h('select', { 'aria-label': 'Diyot türü' }, h('option', { value: '1N4148' }, '1N4148 (küçük sinyal)'), h('option', { value: '1N4007' }, '1N4007 (güç)'));
        sel.value = p.renk ?? '1N4148';
        sel.addEventListener('change', () => { kaydirGeri(); p.renk = sel.value; coz(); });
        pop.append(h('label', {}, 'tür ', sel));
      }
      const bar = h('div', { class: 'lb-satir' });
      if (p.tur === 'LED' && p.yanik) bar.append(h('button', { type: 'button', class: 'lb-mini lb-yenile', 'data-islem': 'yenile' }, 'Yenisini tak'));
      if (!ucBacakli(p.tur) && p.tur !== 'BTN') bar.append(h('button', { type: 'button', class: 'lb-mini', 'data-islem': 'don' }, 'Döndür'));
      if (['LED', 'D', 'CE', 'PIL', 'Q', 'M'].includes(p.tur)) bar.append(h('button', { type: 'button', class: 'lb-mini', 'data-islem': 'ters' }, 'Ters çevir'));
      if (p.tur === 'BTN') bar.append(h('button', { type: 'button', class: 'lb-mini', 'data-islem': 'bas' }, p.basili ? 'Bırak' : 'Bas (basılı tut)'));
      bar.append(h('button', { type: 'button', class: 'lb-mini lb-sil', 'data-islem': 'sil' }, 'Çıkar'));
      pop.append(bar);
    } else {
      const t = m.teller.find((q) => q.id === sec!.id); if (!t) { sec = null; pop.hidden = true; return; }
      const yol = telYollari.get(t.id) ?? [ucXY(t.a), ucXY(t.b)];
      const o = yol[Math.floor(yol.length / 2)]; cx0 = o[0]; cy0 = o[1] + 24;
      pop.append(h('b', {}, `Tel ${t.id}`));
      const sw = h('div', { class: 'lb-satir', role: 'group', 'aria-label': 'Tel rengi' });
      for (const r of TEL_RENKLERI) sw.append(h('button', { type: 'button', class: 'lb-renk', 'data-telrenk': r, 'aria-label': r, 'aria-pressed': String(t.renk === r), style: `--c:${TEL_RENK[r][0]}` }));
      pop.append(sw, h('div', { class: 'lb-satir' }, h('button', { type: 'button', class: 'lb-mini lb-sil', 'data-islem': 'sil' }, 'Teli çıkar')));
    }
    pop.hidden = false;
    const xs = Math.min(Math.max(cx0 - 100, 10), W - 230);
    pop.style.cssText = `left:${(xs / W) * 100}%;top:${((Math.min(cy0, 820) - YU) / VH) * 100}%`;
  }

  // ------------------------------------------------------------ ön paneller
  let panelDugmeleri: Dugme[] = [];
  function panelAc(a: 'gen' | 'ps' | 'osk' | null) {
    acikAlet = a; panelDugmeleri = []; panel.replaceChildren();
    if (!a) { panel.hidden = true; panel.removeAttribute('data-alet'); cizAletler(); return; }
    panel.hidden = false; panel.dataset.alet = a;
    const kapat = h('button', { type: 'button', class: 'lb-mini lb-kapat', 'aria-label': 'Ön paneli kapat' }, '✕');
    kapat.addEventListener('click', () => panelAc(null));
    const dg = (d: Dugme) => { panelDugmeleri.push(d); return d.el; };
    const ikili = (ad: string, secenekler: [string, string][], mevcut: () => string, ayarla: (v: string) => void) => {
      const kap = h('div', { class: 'lb-ikili', role: 'group', 'aria-label': ad });
      for (const [v, e] of secenekler) { const b = h('button', { type: 'button', class: 'lb-chip', 'aria-pressed': String(mevcut() === v) }, e); b.addEventListener('click', () => { kaydirGeri(); ayarla(v); kap.querySelectorAll('button').forEach((x, i) => x.setAttribute('aria-pressed', String(secenekler[i][0] === v))); coz(); }); kap.append(b); }
      return kap;
    };
    if (a === 'gen') {
      yer(panel, 40, 130, 262, 372);
      const u = m.uretec;
      panel.append(h('header', {}, h('b', {}, 'SİNYAL ÜRETECİ'), kapat),
        ikili('Çıkış', [['1', 'Açık'], ['0', 'Kapalı']], () => (u.acik ? '1' : '0'), (v) => { u.acik = v === '1'; }),
        ikili('Dalga biçimi', [['sin', 'Sinüs'], ['kare', 'Kare'], ['ucgen', 'Üçgen']], () => u.sekil, (v) => { u.sekil = v as typeof u.sekil; }),
        h('div', { class: 'lb-dugmeler' },
          dg(dugme({ ad: 'Frekans', birim: 'Hz', min: 1, max: 100000, log: true, deger: Math.min(100000, Math.max(1, u.f)), yaz: (v) => yazdir(v, 'Hz'), yazilabilir: true, degisti: (v) => { u.f = v; cozSoyle(); } })),
          dg(dugme({ ad: 'Genlik (pp)', birim: 'V', min: 0.01, max: 10, log: true, deger: Math.min(10, Math.max(0.01, u.vpp)), yaz: (v) => yazdir(v, 'V'), yazilabilir: true, degisti: (v) => { u.vpp = v; cozSoyle(); } })),
          dg(dugme({ ad: 'Ofset', birim: 'V', min: -5, max: 5, deger: Math.min(5, Math.max(-5, u.ofset)), yaz: (v) => yazdir(Math.round(v * 20) / 20, 'V').replace(/^-/, '−'), degisti: (v) => { u.ofset = Math.round(v * 20) / 20; cozSoyle(); } }))),
        h('p', { class: 'lb-not' }, 'Çıkış empedansı 50 Ω: yüke bağlayınca uçtaki gerilim biraz düşer. Kırmızı uç artı, siyah uç eksidir.'));
    } else if (a === 'ps') {
      yer(panel, 40, 420, 262, 300);
      const k = m.kaynak;
      panel.append(h('header', {}, h('b', {}, 'GÜÇ KAYNAĞI'), kapat),
        ikili('Çıkış', [['1', 'Açık'], ['0', 'Kapalı']], () => (k.acik ? '1' : '0'), (v) => { k.acik = v === '1'; }),
        h('div', { class: 'lb-dugmeler' },
          dg(dugme({ ad: 'Gerilim', birim: 'V', min: 0, max: 30, deger: k.v, yaz: (v) => yazdir(Math.round(v * 10) / 10, 'V'), degisti: (v) => { k.v = Math.round(v * 10) / 10; cozSoyle(); } })),
          dg(dugme({ ad: 'Akım sınırı', birim: 'A', min: 0.001, max: 3, log: true, deger: k.ilim, yaz: (v) => yazdir(v, 'A'), degisti: (v) => { k.ilim = v; cozSoyle(); } }))),
        h('p', { class: 'lb-not' }, 'Yük sınırdan fazla akım çekmek isterse kaynak gerilimi düşürüp akımı sınırda tutar (sabit akım kipi).'));
    } else {
      yer(panel, 1090, 618, 470, 262);
      const o = m.osk;
      const kn = (ch: 'ch1' | 'ch2', c: string) => h('div', { class: 'lb-kanal', style: `--c:${c}` },
        h('b', {}, ch.toUpperCase()),
        h('div', { class: 'lb-dugmeler' },
          dg(dugme({ ad: 'Volt/böl', birim: 'V', adimlar: VDIV, deger: o[ch].vdiv, yaz: (v) => kisa(v, 'V'), degisti: (v) => { o[ch].vdiv = v; cozSoyle(); } })),
          dg(dugme({ ad: 'Konum', birim: 'böl', min: 0, max: 8, deger: o[ch].konum, yaz: (v) => `${(Math.round(v * 4) / 4).toFixed(2).replace(/\.?0+$/, '').replace('.', ',')} böl`, degisti: (v) => { o[ch].konum = Math.round(v * 4) / 4; cozSoyle(); } }))),
        ikili(ch + ' bağlama', [['dc', 'DC'], ['ac', 'AC'], ['kapali', 'Kapalı']], () => (!o[ch].acik ? 'kapali' : o[ch].ac ? 'ac' : 'dc'), (v) => { o[ch].acik = v !== 'kapali'; if (v !== 'kapali') o[ch].ac = v === 'ac'; }));
      panel.append(h('header', {}, h('b', {}, 'OSİLOSKOP · ÖN PANEL'), kapat),
        h('div', { class: 'lb-kanallar' }, kn('ch1', YESIL1), kn('ch2', MAVI2),
          h('div', { class: 'lb-kanal', style: '--c:#fff' }, h('b', {}, 'ZAMAN · TETİK'),
            h('div', { class: 'lb-dugmeler' },
              dg(dugme({ ad: 'Zaman/böl', birim: 's', adimlar: TDIV, deger: o.tdiv, yaz: (v) => kisa(v, 's'), degisti: (v) => { o.tdiv = v; tamDalga = false; tdivOnce = v; cozSoyle(); } })),
              dg(dugme({ ad: 'Tetik seviyesi', birim: 'V', min: -10, max: 10, deger: o.tetikSeviye, yaz: (v) => kisa(Math.round(v * 10) / 10, 'V').replace(/^-/, '−'), degisti: (v) => { o.tetikSeviye = Math.round(v * 10) / 10; cozSoyle(); } }))),
            ikili('Tetik kaynağı', [['ch1', 'CH1'], ['ch2', 'CH2']], () => o.tetikKaynak, (v) => { o.tetikKaynak = v as 'ch1' | 'ch2'; }),
            ikili('Tetik kenarı', [['yuk', '↑ yükselen'], ['in', '↓ düşen']], () => o.kenar, (v) => { o.kenar = v as 'yuk' | 'in'; }),
            ikili('MATH', [['1', 'MATH açık'], ['0', 'kapalı']], () => (o.math ? '1' : '0'), (v) => { o.math = v === '1'; }))));
    }
    cizAletler();
  }

  // ------------------------------------------------------------ olaylar: üst bar
  const hazirSec = ustBar.querySelector<HTMLSelectElement>('[data-hazirlar]')!;
  hazirSec.append(h('option', { value: '' }, 'kendi devrem'));
  for (const gr of [...new Set(HAZIRLAR.map((q) => q.grup ?? 'Direnç, kondansatör, bobin, diyot'))].reverse()) hazirSec.append(h('optgroup', { label: gr }, ...HAZIRLAR.filter((q) => (q.grup ?? 'Direnç, kondansatör, bobin, diyot') === gr).map((q) => h('option', { value: q.id }, q.ad))));
  dinle(hazirSec, 'change', () => {
    if (!hazirSec.value) return;
    const atik = mmDurum().sigortaAtik; kaydirGeri(); m = hazirKur(hazirSec.value); mmDurum().sigortaAtik = atik; tamDalga = false; tdivOnce = m.osk.tdiv; sec = null; anlatYaz(hazirSec.value); panelAc(acikAlet); coz();
  });
  dinle(ustBar, 'click', (e: MouseEvent) => {
    const b = (e.target as HTMLElement).closest('button'); if (!b) return;
    if ('akim' in b.dataset) { akimAcik = !akimAcik; ciz(); }
    else if ('sema' in b.dataset) { semaAcik = !semaAcik; ciz(); }
    else if ('geri' in b.dataset) { const x = geriAl.pop(); if (x) { ileriAl.push(metne(m)); const q = metindenMasa(x); if (q) { m = q; sec = null; coz(); } } }
    else if ('ileri' in b.dataset) { const x = ileriAl.pop(); if (x) { geriAl.push(metne(m)); const q = metindenMasa(x); if (q) { m = q; sec = null; coz(); } } }
    else if ('temizle' in b.dataset) { kaydirGeri(); anlatYaz(''); m.parcalar = []; m.teller = []; mmDurum().kirmizi = null; mmDurum().siyah = null; sec = null; coz(); durum('Tahta boşaltıldı. Geri al düğmesi onu geri getirir.'); }
    else if ('kaydet' in b.dataset) kaydetPenceresi();
  });

  function anlatYaz(id: string) { kok.querySelector('[data-anlat]')!.textContent = HAZIRLAR.find((q) => q.id === id)?.anlat ?? (id ? 'Bir parçayı çıkar ya da değerini değiştir; ekrandaki eğri hemen değişiyor.' : 'Parçayı raftan deliğe sürükle. Boş bir delikten başka bir deliğe sürükleyince tel çekiliyor. Güç kaynağına tıklayınca paneli açılıyor.'); }

  // kaydet / bağlantı penceresi
  function kaydetPenceresi() {
    if (!pop.hidden && pop.dataset.tur === 'kayit') { pop.dataset.tur = ''; cizPop(); return; }
    pop.dataset.tur = 'kayit'; pop.replaceChildren(); pop.hidden = false;
    pop.style.cssText = `left:${((W - 360 - 40) / W) * 100}%;top:${((150 - YU) / VH) * 100}%;width:${(330 / W) * 100}%`;
    const ad = h('input', { type: 'text', placeholder: 'devre adı', maxlength: '24', 'aria-label': 'Kayıt adı' });
    const tamam = h('button', { type: 'button', class: 'lb-mini' }, 'Bu tarayıcıya kaydet');
    const link = h('button', { type: 'button', class: 'lb-mini' }, 'Bağlantıyı kopyala');
    const cikti = h('input', { type: 'text', readonly: '', 'aria-label': 'Bağlantı', class: 'lb-baglanti', hidden: '' });
    const liste = h('ul', { class: 'lb-kayitlar' });
    const doldur = () => { liste.replaceChildren(); for (const k of kayitlar()) { const ac = h('button', { type: 'button', class: 'lb-mini' }, 'Aç'), sl = h('button', { type: 'button', class: 'lb-mini lb-sil' }, 'Sil'); ac.addEventListener('click', () => { const q = metindenMasa(k.veri); if (q) { kaydirGeri(); m = q; sec = null; coz(); durum(`${k.ad} açıldı.`); } }); sl.addEventListener('click', () => { kayitSil(k.ad); doldur(); }); liste.append(h('li', {}, h('span', {}, k.ad), ac, sl)); } if (!liste.children.length) liste.append(h('li', { class: 'lb-not' }, 'Kayıt yok.')); };
    tamam.addEventListener('click', () => { const n = (ad.value || 'devrem').trim().slice(0, 24); durum(kaydet(n, m) ? `"${n}" bu tarayıcıya kaydedildi.` : 'Tarayıcı saklamaya izin vermedi; bağlantıyı kullan.'); doldur(); });
    link.addEventListener('click', async () => {
      const url = `${location.origin}${location.pathname}?d=${await baglantiMetni(m)}`;
      cikti.hidden = false; cikti.value = url; cikti.select();
      try { await navigator.clipboard.writeText(url); durum('Bağlantı panoya kopyalandı: açan kişi bu devreyi aynen görür.'); } catch { durum('Bağlantıyı seçtim; Ctrl+C ile kopyala.'); }
    });
    const kapat = h('button', { type: 'button', class: 'lb-mini' }, 'Kapat'); kapat.addEventListener('click', () => { pop.dataset.tur = ''; cizPop(); });
    pop.append(h('b', {}, 'Kaydet ve paylaş'), h('div', { class: 'lb-satir' }, ad, tamam), h('div', { class: 'lb-satir' }, link, kapat), cikti, liste);
    doldur();
  }

  // ------------------------------------------------------------ olaylar: panel, chipler, ekran, multimetre
  dinle(kaplama, 'click', (e: MouseEvent) => {
    const t = e.target as HTMLElement;
    const b = t.closest('button'); if (!b) return;
    if (b.matches('[data-mod]')) { m.osk.mod = (b as HTMLElement).dataset.mod as 'yt' | 'xy'; kaydirGeri(); ciz(); }
    else if (b === tamBtn) {
      tamDalga = !tamDalga;
      if (tamDalga) { tdivOnce = m.osk.tdiv; m.osk.tdiv = 2e-3; } else m.osk.tdiv = tdivOnce || 100e-6;
      coz(); if (acikAlet === 'osk') panelAc('osk');
    } else if (b.matches('[data-ac-alet]')) panelAc(acikAlet === 'osk' ? null : 'osk');
    else if (b === semaBtn) { semaAcik = !semaAcik; ciz(); }
    else if (b.matches('[data-mm-kip]')) {
      const kip = (b as HTMLElement).dataset.mmKip as MultimetreKip;
      const mm = mmDurum();
      if (mm.kip !== kip) { kaydirGeri(); mm.kip = kip; coz(); }
    } else if (b.matches('[data-mm-sigorta]')) {
      kaydirGeri(); mmDurum().sigortaAtik = false; coz(); durum('Multimetre sigortası değiştirildi.');
    } else if (b.matches('[data-mm-cikar]')) {
      kaydirGeri(); mmDurum().kirmizi = null; mmDurum().siyah = null; coz(); durum('Multimetre probları yuvasına alındı.');
    } else if (b.matches('[data-renk]')) { renk = (b as HTMLElement).dataset.renk!; telSecici.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String((x as HTMLElement).dataset.renk === renk))); }
    else if (b.matches('[data-telrenk]') && sec?.k === 't') { const tt = m.teller.find((q) => q.id === sec!.id); if (tt) { kaydirGeri(); tt.renk = (b as HTMLElement).dataset.telrenk!; ciz(); } }
    else if (b.matches('[data-islem]')) islem((b as HTMLElement).dataset.islem!);
  });
  dinle(kaplama, 'pointerdown', (e: PointerEvent) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-islem="bas"]'); if (b && sec?.k === 'p') { const p = m.parcalar.find((q) => q.id === sec!.id); if (p) { p.basili = true; coz(); } e.preventDefault(); } });
  dinle(window, 'pointerup', () => { const p = m.parcalar.find((q) => q.basili); if (p) { p.basili = false; coz(); } });

  function islem(ne: string) {
    if (!sec) return;
    if (sec.k === 't') { if (ne === 'sil') { kaydirGeri(); m.teller = m.teller.filter((t) => t.id !== sec!.id); sec = null; coz(); } return; }
    const p = m.parcalar.find((q) => q.id === sec!.id); if (!p) return;
    if (ne === 'sil') { kaydirGeri(); m.parcalar = m.parcalar.filter((q) => q !== p); sec = null; coz(); durum(`${adP(p)} çıkarıldı.`); }
    else if (ne === 'yenile' && p.tur === 'LED') { kaydirGeri(); delete p.yanik; coz(); durum(`${adP(p)} yenisiyle değiştirildi.`); }
    else if (ne === 'ters') { kaydirGeri(); p.bacak = [...p.bacak].reverse(); coz(); durum(`${adP(p)} ters çevrildi.`); }
    else if (ne === 'don') { const n = dondur(p); if (n) { kaydirGeri(); p.bacak = n; coz(); } else durum('Bu parça burada dönemiyor: yeni yön delik ya da şerit çakışması yaratıyor.'); }
  }
  /** İkinci bacağı birinci etrafında 90° döndürür; sığmazsa aralığı kısaltarak dener. */
  function dondur(p: Parca): string[] | null {
    const a = ayir(p.bacak[0])!, b = ayir(p.bacak[1])!;
    let dc = b.c - a.c, dr = satirNo(b.k) - satirNo(a.k);
    for (let adim = 0; adim < 3; adim++) {
      [dc, dr] = [-dr, dc];
      for (let k = Math.max(Math.abs(dc), Math.abs(dr)); k >= 2; k--) {
        const oran = k / Math.max(Math.abs(dc), Math.abs(dr));
        const yd = delikTut(a.c + Math.round(dc * oran), satirNo(a.k) + Math.round(dr * oran));
        if (yd && yerGecerli([p.bacak[0], yd], p.id)) return [p.bacak[0], yd];
      }
    }
    return null;
  }

  // ekranda gezinti: zaman imleci
  dinle(svg, 'pointermove', (e: PointerEvent) => {
    const [x, y] = nokta(e);
    if (x >= EKR.x && x <= EKR.x + EKR.w && y >= EKR.y && y <= EKR.y + EKR.h && akimAcik) { imlecT = ((x - EKR.x) / EKR.w) * iz.sure; cizEkran(); cizParcalar(); }
  });

  // ------------------------------------------------------------ olaylar: tahta
  function seritGoster(d: string | null) {
    gSerit.replaceChildren();
    if (!d) return;
    const L = seritDelikleri(d).map(xy);
    const xs = L.map((q) => q[0]), ys = L.map((q) => q[1]);
    s('rect', { x: Math.min(...xs) - 10, y: Math.min(...ys) - 10, width: Math.max(...xs) - Math.min(...xs) + 20, height: Math.max(...ys) - Math.min(...ys) + 20, rx: 7, fill: '#7fe0b4', 'fill-opacity': 0.22, stroke: '#2fae7c', 'stroke-opacity': 0.8 }, gSerit);
  }
  function serit(x: number, y: number) {
    const d = surukle ? null : delikDahil(x, y);
    seritGoster(d);
    if (!d) { durum(''); return; }
    const dn = K.dugum(d);
    const a = ayir(d)!;
    durum(`${d} · ${a.k.length === 2 ? `${a.k.startsWith('T') ? 'üst' : 'alt'} ray (${a.k.endsWith('+') ? '+' : '−'}): bütün satır bağlı` : `${a.c}. sütun ${a.k <= 'e' ? 'üst' : 'alt'} yarı (${a.k <= 'e' ? 'a–e' : 'f–j'}): beş delik bağlı`}${dn === 0 ? ' · toprak' : dn !== undefined ? '' : ''}`);
  }
  dinle(svg, 'pointermove', (e: PointerEvent) => { if (surukle) return; const [x, y] = nokta(e); serit(x, y); });
  dinle(svg, 'pointerleave', () => { if (!surukle) { gSerit.replaceChildren(); durum(''); } });
  // tel üstüne gelince diğerleri soluklaşsın
  dinle(gTel, 'pointerover', (e: PointerEvent) => { const t = (e.target as Element).closest('[data-tel]'); svg.classList.toggle('lb-telodak', !!t); if (t) { t.classList.add('lb-ustte'); } });
  dinle(gTel, 'pointerout', (e: PointerEvent) => { const t = (e.target as Element).closest('[data-tel]'); if (t) t.classList.remove('lb-ustte'); svg.classList.remove('lb-telodak'); });
  // şema ↔ tahta eşleşmesi
  dinle(gSema, 'pointerover', (e: PointerEvent) => { const t = (e.target as Element).closest('[data-p]'); const id = t?.getAttribute('data-p') ?? null; if (id !== vurgu) { vurgu = id; cizParcalar(); cizSema(); } });
  dinle(gSema, 'pointerleave', () => { if (vurgu) { vurgu = null; cizParcalar(); cizSema(); } });
  dinle(gParca, 'pointerover', (e: PointerEvent) => { const t = (e.target as Element).closest('[data-parca]'); const id = t?.getAttribute('data-parca') ?? null; if (id !== vurgu && !surukle) { vurgu = id; cizSema(); } });
  dinle(gParca, 'pointerleave', () => { if (vurgu && !surukle) { vurgu = null; cizSema(); } });

  function sureyiBaslat(sk: Surukle, e: PointerEvent) { surukle = sk; svg.setPointerCapture?.(e.pointerId); svg.classList.add('lb-suruklenir'); gSerit.replaceChildren(); }
  dinle(svg, 'pointerdown', (e: PointerEvent) => {
    if (e.button !== 0) return;
    const hedef = e.target as Element;
    const [x, y] = nokta(e);
    const mprob = hedef.closest('[data-mprob]')?.getAttribute('data-mprob') as 'kirmizi' | 'siyah' | undefined;
    if (mprob) {
      sec = null; kaydirGeri();
      sureyiBaslat({ k: 'mm-prob', uc: mprob, konum: [x, y], ilk: mmDurum()[mprob] }, e);
      ciz(); e.preventDefault(); return;
    }
    const aletGr = hedef.closest('[data-alet]');
    const jak = hedef.closest('[data-jak]')?.getAttribute('data-jak');
    const tel = hedef.closest('[data-tel]');
    const prc = hedef.closest('[data-parca]');
    if (tel && hedef.classList.contains('lb-uc')) {
      const id = tel.getAttribute('data-tel')!; const t = m.teller.find((q) => q.id === id)!; const u = hedef.getAttribute('data-u') as 'a' | 'b';
      sec = { k: 't', id }; kaydirGeri(); sureyiBaslat({ k: 'tel-uc', id, u, ilk: t[u] }, e); ciz(); e.preventDefault(); return;
    }
    if (jak) {
      const var0 = m.teller.find((t) => ('j' in t.a && t.a.j === jak) || ('j' in t.b && t.b.j === jak));
      if (var0) { const u = 'j' in var0.a && var0.a.j === jak ? 'a' : 'b'; sec = { k: 't', id: var0.id }; kaydirGeri(); sureyiBaslat({ k: 'tel-uc', id: var0.id, u, ilk: var0[u] }, e); ciz(); }
      else sureyiBaslat({ k: 'tel-yeni', a: { j: jak }, bas: [x, y] }, e);
      e.preventDefault(); return;
    }
    if (prc && hayalet === null) {
      const id = prc.getAttribute('data-parca')!; const p = m.parcalar.find((q) => q.id === id); if (!p) return;
      sec = { k: 'p', id };
      if (hedef.classList.contains('lab-bacak') && p.tur !== 'Q' && p.tur !== 'M') { const i = Number(hedef.getAttribute('data-bacak')); kaydirGeri(); sureyiBaslat({ k: 'bacak', id, i, ilk: p.bacak.slice() }, e); }
      else {
        const d0 = anaDelikBul(x, y, 3 * P) ?? p.bacak[0]; const a = ayir(d0)!;
        sureyiBaslat({ k: 'tasi', id, ref: { c: a.c, r: satirNo(a.k) }, ilk: p.bacak.slice(), adim: false }, e);
        if (p.tur === 'BTN') { p.basili = true; coz(); }
      }
      ciz(); e.preventDefault(); return;
    }
    if (tel) { sec = { k: 't', id: tel.getAttribute('data-tel')! }; ciz(); e.preventDefault(); return; }
    if (aletGr) { panelAc(acikAlet === aletGr.getAttribute('data-alet') ? null : (aletGr.getAttribute('data-alet') as 'gen' | 'ps' | 'osk')); return; }
    const d = delikDahil(x, y);
    if (d && !kullanim().has(d)) { sec = null; sureyiBaslat({ k: 'tel-yeni', a: { d }, bas: [x, y] }, e); ciz(); e.preventDefault(); return; }
    if (sec) { sec = null; ciz(); }
  });
  dinle(svg, 'keydown', (e: KeyboardEvent) => { const a = (e.target as Element).closest?.('[data-alet]'); if (a && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); const id = a.getAttribute('data-alet') as 'gen' | 'ps' | 'osk'; panelAc(acikAlet === id ? null : id); } });

  dinle(window, 'pointermove', (e: PointerEvent) => {
    if (!surukle) return;
    const [x, y] = nokta(e);
    const sk = surukle;
    if (sk.k === 'raf') {
      const d = anaDelikBul(x, y, 1.1 * P);
      const v = VARSAYILAN[sk.tur];
      if (!d) { hayalet = null; cizParcalar(); return; }
      const bc = rafBacak(sk.tur, d);
      hayalet = { id: '_', tur: sk.tur, deger: v.deger, renk: v.renk, bacak: bc ?? [d, d] };
      if (!bc) hayalet = null;
      cizParcalar();
    } else if (sk.k === 'tasi') {
      const p = m.parcalar.find((q) => q.id === sk.id)!;
      const d = anaDelikBul(x, y, 3 * P); if (!d) return;
      const a = ayir(d)!; const dc = a.c - sk.ref.c, dr = satirNo(a.k) - sk.ref.r;
      if (dc !== 0 || dr !== 0) sk.adim = true;
      const yeni = sk.ilk.map((b) => { const q = ayir(b)!; return delikTut(q.c + dc, satirNo(q.k) + dr); });
      if (yeni.every((q): q is string => !!q) && yerGecerli(yeni as string[], p.id)) { p.bacak = yeni as string[]; if (sk.adim && p.basili) p.basili = false; cizParcalar(); cizTeller(); cizSema(); }
    } else if (sk.k === 'bacak') {
      const p = m.parcalar.find((q) => q.id === sk.id)!;
      const d = anaDelikBul(x, y, 0.9 * P); if (!d) return;
      const yeni = p.bacak.slice(); yeni[sk.i] = d;
      if (yerGecerli(yeni, p.id)) { p.bacak = yeni; cizParcalar(); cizTeller(); cizSema(); }
    } else if (sk.k === 'tel-uc') {
      const t = m.teller.find((q) => q.id === sk.id)!;
      const u = ucAl(x, y, t.id, sk.u === 'a' ? t.b : t.a);
      if (u) { t[sk.u] = u; } cizTeller();
    } else if (sk.k === 'tel-yeni') { sk.bas = [x, y]; cizTeller(); }
    else if (sk.k === 'mm-prob') {
      sk.konum = [x, y];
      seritGoster(delikDahil(x, y));
      cizProblar();
    }
  });
  /** İşaretçinin altındaki boş delik ya da boş jak. */
  function ucAl(x: number, y: number, haric: string, diger: Uc): Uc | null {
    for (const j of Object.keys(JAK)) { const [jx, jy] = JAK[j].xy; if (Math.hypot(jx - x, jy - y) < 16 && !jakKullanim(haric).has(j) && !('j' in diger && diger.j === j)) return { j }; }
    const d = delikDahil(x, y);
    if (d && !kullanim(haric).has(d) && !('d' in diger && diger.d === d)) return { d };
    return null;
  }
  dinle(window, 'pointerup', (e: PointerEvent) => {
    if (!surukle) return;
    const sk = surukle; surukle = null; svg.classList.remove('lb-suruklenir');
    gSerit.replaceChildren();
    const [x, y] = nokta(e);
    if (sk.k === 'raf') {
      if (hayalet) { kaydirGeri(); const p = hayalet; p.id = gorunenId(p.tur); if (p.tur === 'C') p.renk = seramikKod(p.deger); m.parcalar.push(p); sec = { k: 'p', id: p.id }; durum(`${adP(p)} takıldı.`); }
      hayalet = null;
    } else if (sk.k === 'tasi') {
      const p = m.parcalar.find((q) => q.id === sk.id)!;
      const rafta = x < KUTULAR.raf.x + KUTULAR.raf.w + 6 && y > KUTULAR.raf.y && y < KUTULAR.raf.y + KUTULAR.raf.h;
      if (rafta && sk.adim) { kaydirGeri(); m.parcalar = m.parcalar.filter((q) => q !== p); sec = null; durum(`${adP(p)} rafa geri kondu.`); }
      else if (sk.adim) kaydirGeri2(sk.ilk, p);
      p.basili = false;
    } else if (sk.k === 'bacak') { const p = m.parcalar.find((q) => q.id === sk.id)!; if (p.bacak.join() !== sk.ilk.join()) kaydirGeri2(sk.ilk, p); }
    else if (sk.k === 'tel-uc') {
      const t = m.teller.find((q) => q.id === sk.id)!;
      const uzakta = !delikDahil(x, y) && !Object.keys(JAK).some((j) => Math.hypot(JAK[j].xy[0] - x, JAK[j].xy[1] - y) < 16);
      if (uzakta && x > BX + BW + 10) { m.teller = m.teller.filter((q) => q !== t); sec = null; durum('Tel çıkarıldı.'); }
      else if (JSON.stringify(t[sk.u]) === JSON.stringify(sk.ilk)) geriAl.pop();
    } else if (sk.k === 'tel-yeni') {
      const u = ucAl(x, y, '', sk.a);
      if (u && JSON.stringify(u) !== JSON.stringify(sk.a)) { kaydirGeri(); const t: Tel = { id: telId(), a: sk.a, b: u, renk }; m.teller.push(t); sec = { k: 't', id: t.id }; durum(`Tel çekildi: ${'d' in sk.a ? sk.a.d : JAK[sk.a.j].ad} → ${'d' in u ? u.d : JAK[u.j].ad}.`); }
    } else if (sk.k === 'mm-prob') {
      const d = delikDahil(x, y);
      const mm = mmDurum();
      mm[sk.uc] = d;
      if (mm[sk.uc] === sk.ilk) geriAl.pop();
      const ad = sk.uc === 'kirmizi' ? 'Kırmızı (+)' : 'Siyah (COM)';
      durum(d ? `${ad} prob ${d} deliğine takıldı.` : `${ad} prob yuvasına kondu.`);
    }
    coz();
  });
  /** Taşıma bittiğinde geri alma kaydı: önceki bacaklarla. */
  function kaydirGeri2(ilk: string[], p: Parca) { const simdi = p.bacak; p.bacak = ilk; kaydirGeri(); p.bacak = simdi; }
  dinle(window, 'keydown', (e: KeyboardEvent) => {
    const a = document.activeElement as HTMLElement | null;
    if (a && /^(input|select|textarea)$/i.test(a.tagName)) return;
    if (e.key === 'Escape') { if (acikAlet) panelAc(null); else if (sec) { sec = null; ciz(); } }
    if ((e.key === 'Delete' || e.key === 'Backspace') && sec && kok.matches(':hover, :focus-within')) { e.preventDefault(); islem('sil'); }
  });

  // raf: sürükleme ve klavyeyle yerleştirme
  function rafBacak(tur: ParcaTur, d: string): string[] | null {
    const a = ayir(d)!; const r = satirNo(a.k);
    let bc: (string | null)[];
    if (tur === 'BTN') bc = [delikTut(a.c, satirNo('e')), delikTut(a.c, satirNo('f'))];
    else if (tur === 'Q' || tur === 'M') bc = [delikTut(a.c - 1, r), delikTut(a.c, r), delikTut(a.c + 1, r)];
    else if (tur === 'POT') bc = [delikTut(a.c - 2, r), delikTut(a.c, r), delikTut(a.c + 2, r)];
    else { const bos = ACIKLIK[tur]; const c0 = a.c - Math.round(bos / 2); bc = [delikTut(c0, r), delikTut(c0 + bos, r)]; }
    return bc.every((q): q is string => !!q) && yerGecerli(bc as string[]) ? (bc as string[]) : null;
  }
  dinle(raf, 'pointerdown', (e: PointerEvent) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-raf]'); if (!b) return;
    sec = null; sureyiBaslat({ k: 'raf', tur: b.dataset.raf as ParcaTur }, e); e.preventDefault();
  });
  dinle(raf, 'keydown', (e: KeyboardEvent) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-raf]'); if (!b || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    const tur = b.dataset.raf as ParcaTur;
    // boş ilk uygun yer: önce b satırı (üst yarı), sonra g
    for (const k of ['b', 'g', 'c', 'h', 'd', 'i']) for (let c = 2; c <= KOLON - 1; c += 1) {
      const bc = rafBacak(tur, `${c}${k}`); if (!bc) continue;
      kaydirGeri(); const v = VARSAYILAN[tur]; const p: Parca = { id: gorunenId(tur), tur, deger: v.deger, renk: v.renk, bacak: bc }; m.parcalar.push(p); sec = { k: 'p', id: p.id }; coz(); durum(`${adP(p)} ${bc.join(', ')} deliklerine takıldı.`); return;
    }
    durum('Tahtada bu parça için boş yer bulamadım.');
  });

  // ------------------------------------------------------------ başlangıç
  (async () => {
    const ara = new URLSearchParams(location.search), d = ara.get('d'), hz = ara.get('hazir');
    anlatYaz(HAZIRLAR[0].id);
    if (hz && HAZIRLAR.some((q) => q.id === hz)) { m = hazirKur(hz); tdivOnce = m.osk.tdiv; anlatYaz(hz); }
    if (d) { const q = await baglantidanMasa(d); if (q) { m = q; tdivOnce = m.osk.tdiv; durum('Bağlantıdaki devre açıldı.'); } else durum('Bağlantıdaki devreyi okuyamadım; hazır devreyle başladım.'); }
    coz();
  })();
  kok.dataset.hazir = '1';
  // test ve hata ayıklama için küçük bir kapı (yalnız okuma)
  (kok as HTMLElement & { __lab?: unknown }).__lab = { masa: () => m, iz: () => iz, mm: () => mmSonuc, led: () => ledDurum, cozMs: () => cozZamani, yerGecerli, dogrula, kayitTamam };
  return () => { for (const t of temizler.splice(0)) t(); kaplama.replaceChildren(); sahne.replaceChildren(); };
}

