// ADIM ADIM ANLATIMIN ORTAK PARÇASI (v0.98.0). Bileşeni components/anlatim/Anlatim.astro.
// Her sayfa kendi çizicilerini getirir; burada yalnız adım geçişi, sürükleme, döngü ve çizim yardımcıları var.
import { donguKur } from '../sim/dongu';
import { animAcik, ayarDegisince } from '../ayarlar.js';
import { ayrilirkenYap } from '../sayfa';

export const SEN = '#8fd0ff', ARK = '#ffc987', ISIK = '#fff4d2', KOR = '#ff8a45', YAZI = '#e9eefb', SOLUK = '#a3aec6';
export type Nokta = [number, number];
export interface YaziAyar { r?: string; b?: number; h?: CanvasTextAlign; k?: number }
export interface Adim {
  /** dt: geçen süre (s); hareket kapalıysa 0 */
  ciz(dt: number): void;
  /** Adım açılınca; hareketli = animasyon açık mı (kapalıysa anlamlı bir ana kur) */
  ac?(hareketli: boolean): void;
  /** Bu noktada tutulacak şeyin adı; yoksa '' */
  neyi?(px: number, py: number): string;
  surukle?(ad: string, px: number, py: number, ilk: boolean): void;
  birak?(ad: string): void;
  /** Yukarı (1) / aşağı (−1) ok tuşu */
  tus?(yon: number): void;
  /** Arkadaki ışın izleme tuvali açık mı */
  goz?: boolean;
  imlec?: string;
}

export class Ortam {
  x: CanvasRenderingContext2D; W = 1; H = 1; sol = 0; ust = 74; t = 0; n = 0; olcek = 1; ciz = true;
  kok: HTMLElement; tuval: HTMLCanvasElement; goz: HTMLCanvasElement;
  constructor(kok: HTMLElement, tuval: HTMLCanvasElement, goz: HTMLCanvasElement, x: CanvasRenderingContext2D) { this.kok = kok; this.tuval = tuval; this.goz = goz; this.x = x; }
  /** Çizim alanının ortası ve boyu */
  get ox() { return (this.sol + this.W) / 2; } get oy() { return (this.ust + this.H) / 2; } get en() { return this.W - this.sol; } get boy() { return this.H - this.ust; }
  yaz(s: string, a: number, b: number, o: YaziAyar = {}) { const x = this.x; x.font = `${o.k ?? 400} ${o.b ?? 17}px "Inter Variable", system-ui, sans-serif`; x.textAlign = o.h ?? 'left'; x.lineJoin = 'round'; x.strokeStyle = 'rgba(4,6,14,.85)'; x.lineWidth = 5; x.strokeText(s, a, b); x.fillStyle = o.r ?? YAZI; x.fillText(s, a, b); }
  cizgi(p: Nokta[], r: string, w = 2, kesik: number[] = []) { const x = this.x; x.strokeStyle = r; x.lineWidth = w; x.lineCap = x.lineJoin = 'round'; x.setLineDash(kesik); x.beginPath(); p.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke(); x.setLineDash([]); }
  daire(a: number, b: number, R: number, dolgu: string | null, cizgi?: string, w = 2, kesik: number[] = []) { const x = this.x; x.beginPath(); x.arc(a, b, Math.max(0, R), 0, 7); if (dolgu) { x.fillStyle = dolgu; x.fill(); } if (cizgi) { x.strokeStyle = cizgi; x.lineWidth = w; x.setLineDash(kesik); x.stroke(); x.setLineDash([]); } }
  isik(a: number, b: number, s = 1, r = ISIK) { const x = this.x, g = x.createRadialGradient(a, b, 0, a, b, 20 * s); g.addColorStop(0, r); g.addColorStop(0.25, r + 'aa'); g.addColorStop(1, r + '00'); x.fillStyle = g; x.beginPath(); x.arc(a, b, 20 * s, 0, 7); x.fill(); this.daire(a, b, 4.5 * s, '#fff'); }
  kisi(a: number, b: number, r: string, s = 1) { const x = this.x; x.save(); x.translate(a, b); x.scale(s, s); this.daire(0, -34, 11, r); x.beginPath(); x.roundRect(-13, -20, 26, 34, 12); x.fillStyle = r; x.fill(); x.restore(); }
  kadran(a: number, b: number, R: number, f: number, r: string) { this.daire(a, b, R, 'rgba(6,10,22,.9)', r, 2.2); for (let i = 0; i < 12; i++) { const q = (i * Math.PI) / 6; this.cizgi([[a + Math.sin(q) * R * 0.84, b - Math.cos(q) * R * 0.84], [a + Math.sin(q) * R * 0.94, b - Math.cos(q) * R * 0.94]], r, 1.6); } const q = f * 2 * Math.PI; this.cizgi([[a, b], [a + Math.sin(q) * R * 0.72, b - Math.cos(q) * R * 0.72]], r, 3); }
  /** Alttaki çekilen çizgi. o: 0–1 */
  get rayA() { return this.sol + 40; } get rayB() { return this.W - 60; } get rayY() { return this.H - 62; }
  ray(o: number, ad: string, r = '#fff') { const { rayA: a, rayB: b, rayY: y } = this, p = a + (b - a) * o; this.cizgi([[a, y], [b, y]], '#ffffff44', 3); this.cizgi([[a, y], [p, y]], '#ffffffaa', 3); this.daire(p, y, 11, r); if (ad) this.yaz(ad, a, y - 24, { b: 16 }); }
  rayda(py: number) { return Math.abs(py - this.rayY) < 45; }
  rayO(px: number) { return kis((px - this.rayA) / (this.rayB - this.rayA), 0, 1); }
  /** Görüntünün üstünde çizgi okunsun diye alttan koyulaşan şerit */
  alt(y = this.rayY - 80) { const x = this.x, g = x.createLinearGradient(0, y, 0, this.H); g.addColorStop(0, 'rgba(3,6,14,0)'); g.addColorStop(0.45, 'rgba(3,6,14,.82)'); x.fillStyle = g; x.fillRect(0, y, this.W, this.H - y); }
}
export const kis = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const tr = (v: number, n = 0) => v.toFixed(n).replace('.', ',');

/** Kök elemana anlatımı kurar. ek: adresteki adım işaretinin başı (#d3 gibi) */
export function anlatimKur(kok: HTMLElement, hazirla: (o: Ortam) => Adim[], ayar: { ek?: string; birak?: () => void } = {}): Ortam | null {
  const $ = <T extends HTMLElement = HTMLElement>(s: string) => kok.querySelector<T>(s)!, tuval = $<HTMLCanvasElement>('[data-tahta]'), x = tuval.getContext('2d'); if (!x) return null;
  const o = new Ortam(kok, tuval, $<HTMLCanvasElement>('[data-goz]'), x), ek = ayar.ek ?? '', yazi = $('.an-yazi');
  const mak = [...kok.querySelectorAll<HTMLElement>('[data-adim]')], N = mak.length, ileri = $<HTMLButtonElement>('[data-ileri]'), geri = $<HTMLButtonElement>('[data-geri]'), nok = [...kok.querySelectorAll<HTMLButtonElement>('[data-git]')];
  const adimlar = hazirla(o); let tut = '', top = 0, say = 0;
  const adres = () => history.replaceState(history.state, '', `#${ek}${o.n + 1}`);
  function git(k: number, odak = true) {
    o.n = kis(k, 0, N - 1); o.t = 0; o.ciz = true; tut = ''; const a = adimlar[o.n]; kok.toggleAttribute('data-gercek', !!a.goz); o.goz.hidden = !a.goz; mak.forEach((e, i) => (e.hidden = i !== o.n)); nok.forEach((e, i) => { e.setAttribute('aria-current', i === o.n ? 'step' : 'false'); e.toggleAttribute('data-gecti', i < o.n); });
    geri.disabled = o.n === 0; ileri.textContent = o.n === N - 1 ? 'Baştan' : 'İleri'; a.ac?.(animAcik()); if (odak) { adres(); yazi.scrollTop = 0; }
  }
  ileri.addEventListener('click', () => git(o.n === N - 1 ? 0 : o.n + 1)); geri.addEventListener('click', () => git(o.n - 1)); nok.forEach((e, i) => e.addEventListener('click', () => git(i)));
  const yeri = (e: PointerEvent): Nokta => { const b = tuval.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  tuval.addEventListener('pointerdown', (e) => { if (e.button) return; const [px, py] = yeri(e), a = adimlar[o.n]; if (px < o.sol - 10) return; tut = a.neyi?.(px, py) ?? ''; if (!tut) return; tuval.setPointerCapture(e.pointerId); a.surukle?.(tut, px, py, true); o.ciz = true; });
  tuval.addEventListener('pointermove', (e) => { const [px, py] = yeri(e), a = adimlar[o.n]; if (tut) { a.surukle?.(tut, px, py, false); o.ciz = true; } else tuval.style.cursor = px > o.sol - 10 && a.neyi?.(px, py) ? (a.imlec ?? 'grab') : ''; });
  for (const q of ['pointerup', 'pointercancel']) tuval.addEventListener(q, () => { if (tut) { const b = tut; tut = ''; adimlar[o.n].birak?.(b); o.ciz = true; } });
  const tus = (e: KeyboardEvent) => { if (kok.closest('[hidden]') || e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest('input, textarea, [data-sp-defter]')) return; const d = e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0; if (e.key === 'ArrowRight' && o.n < N - 1) git(o.n + 1); else if (e.key === 'ArrowLeft' && o.n) git(o.n - 1); else if (d && adimlar[o.n].tus) { adimlar[o.n].tus!(d); o.ciz = true; } else return; e.preventDefault(); };
  window.addEventListener('keydown', tus);
  function boyut() { o.W = tuval.clientWidth || 1; o.H = tuval.clientHeight || 1; const k = Math.min(2, devicePixelRatio || 1); tuval.width = Math.round(o.W * k); tuval.height = Math.round(o.H * k); x!.setTransform(k, 0, 0, k, 0, 0); o.sol = yazi.getBoundingClientRect().right - tuval.getBoundingClientRect().left; o.ust = parseFloat(getComputedStyle(kok).getPropertyValue('--ust')) || 74; o.ciz = true; }
  const ro = new ResizeObserver(boyut); ro.observe(tuval);
  function kare(dt: number) { const a = animAcik(); if (!a && !o.ciz) return; if (a) { o.t += dt; if (!o.goz.hidden && dt > 0) { top += dt; if (++say === 40) { if (top / 40 > 0.027 && o.olcek > 0.4) o.olcek *= 0.82; top = say = 0; } } } o.ciz = false; x!.clearRect(0, 0, o.W, o.H); adimlar[o.n].ciz(a ? dt : 0); }
  kok.addEventListener('ac', () => { boyut(); adres(); });
  boyut(); const m = location.hash.match(new RegExp(`^#${ek}(\\d)$`)); git(m ? +m[1] - 1 : 0, false); kare(0);
  const dongu = donguKur({ eleman: tuval, adim: kare, otomatik: true }); ayarDegisince(() => { adimlar[o.n].ac?.(animAcik()); o.ciz = true; dongu.baslat(); });
  ayrilirkenYap(() => { ayar.birak?.(); ro.disconnect(); window.removeEventListener('keydown', tus); });
  return o;
}
