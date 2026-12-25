// FERMAT sahnesi (v0.28.0): noktayı kullanıcı oynatır; süre ve n·sin değerleri optik.ts'ten.
import { tuvalHazirla, renkler, YAZI_HUD } from '../sim/grafik';
import { kis, sayi as sayi0 } from '../tezgah/ortak';
import { hudYaz } from '../gorsel/hud';
import { ayrilirkenYap } from '../sayfa';
import { fermatEnAz, fermatSin, fermatSure, type Fermat } from './optik';
const sayi = (x: number, b = 3) => sayi0(x, b).replace('.', ','), kes = (x: number, b: number) => x.toFixed(b).replace('.', ',').replace('-', '−');

export function kur(kok: HTMLElement) {
  const $ = <T extends Element = HTMLElement>(s: string) => kok.querySelector<T>(s)!;
  const D = { x: 0, n1: 1, n2: 1.52, yan: false }, tv = $<HTMLCanvasElement>('canvas[data-sahne]'), c = tv.getContext('2d')!, gt = $<HTMLCanvasElement>('[data-grafik]'), g = gt.getContext('2d')!;
  const f = (): Fermat => ({ a: [-5, 4], b: D.yan ? [5, 3] : [5, -4], n1: D.n1, n2: D.yan ? D.n1 : D.n2 });
  let olc = 30, ox = 0, oy = 0, kare = 0; const iste = () => { if (!kare) kare = requestAnimationFrame(() => { kare = 0; ciz(); }); };
  function ciz() {
    const F = f(), r = renkler(), xe = fermatEnAz(F), [w, h] = tuvalHazirla(tv, c); if (!w) return; olc = Math.min(w / 14, h / 11); ox = w / 2; oy = h / 2 + (D.yan ? olc * 1.5 : 0); const X = (x: number) => ox + x * olc, Y = (y: number) => oy - y * olc;
    if (D.yan) { c.fillStyle = 'rgba(201,211,230,0.5)'; c.fillRect(0, oy, w, 5); } else { c.fillStyle = `rgba(120,180,255,${0.05 + 0.16 * (D.n2 - 1)})`; c.fillRect(0, oy, w, h - oy); c.strokeStyle = r.soluk; c.lineWidth = 1; c.beginPath(); c.moveTo(0, oy); c.lineTo(w, oy); c.stroke(); } if (D.n1 > 1) { c.fillStyle = `rgba(120,180,255,${0.16 * (D.n1 - 1)})`; c.fillRect(0, 0, w, oy); }
    const yol = (x: number, renk: string, kal: number, kesik: number[]) => { c.strokeStyle = renk; c.lineWidth = kal; c.setLineDash(kesik); c.beginPath(); c.moveTo(X(F.a[0]), Y(F.a[1])); c.lineTo(X(x), Y(0)); c.lineTo(X(F.b[0]), Y(F.b[1])); c.stroke(); c.setLineDash([]); };
    const oldu = Math.abs(D.x - xe) < 0.03; if (!oldu) yol(xe, r.soluk, 1.4, [6, 6]); yol(D.x, oldu ? '#6bd98c' : '#ffd45e', 3, []);
    c.strokeStyle = r.cizgi; c.lineWidth = 1; c.setLineDash([3, 5]); c.beginPath(); c.moveTo(X(D.x), Y(2)); c.lineTo(X(D.x), Y(D.yan ? 0 : -2)); c.stroke(); c.setLineDash([]);
    // Açılar
    const [p, q] = fermatSin(F, D.x), a1 = Math.asin(p), a2 = Math.asin(q); c.strokeStyle = r.metin; c.font = YAZI_HUD; c.fillStyle = r.metin; c.textAlign = 'center';
    const yay = (m: number, aci: number, ad: string, alt: boolean) => { const s = alt ? Math.PI / 2 : -Math.PI / 2, u = alt ? -aci : aci; c.beginPath(); c.arc(X(D.x), oy, 34, Math.min(s, s + u * m), Math.max(s, s + u * m)); c.stroke(); const o = s + (u * m) / 2; c.fillText(ad, X(D.x) + Math.cos(o) * 52, oy + Math.sin(o) * 52 + 4); };
    yay(-1, a1, 'θ₁', false); yay(1, a2, 'θ₂', !D.yan);
    for (const [ad, [x, y]] of [['A', F.a], ['B', F.b]] as const) { c.fillStyle = '#fff'; c.beginPath(); c.arc(X(x), Y(y), 5, 0, 7); c.fill(); c.fillText(ad, X(x), Y(y) + (y > 0 ? -12 : 22)); }
    c.fillStyle = '#5ee0ff'; c.beginPath(); c.arc(X(D.x), oy, 8, 0, 7); c.fill();
    // Grafik
    const [gw, gh] = tuvalHazirla(gt, g); if (gw) {
      const N = 120, T = Array.from({ length: N + 1 }, (_, i) => fermatSure(F, -6 + (12 * i) / N)), t0 = fermatSure(F, xe), t1 = Math.max(...T), GX = (x: number) => 40 + ((x + 6) / 12) * (gw - 50), GY = (t: number) => gh - 30 - ((t - t0) / (t1 - t0)) * (gh - 56); g.font = YAZI_HUD; g.strokeStyle = r.cizgi; g.fillStyle = r.soluk; g.lineWidth = 1;
      for (const x of [-6, -3, 0, 3, 6]) { g.beginPath(); g.moveTo(GX(x), 14); g.lineTo(GX(x), gh - 22); g.stroke(); g.textAlign = x === 6 ? 'right' : 'center'; g.fillText(sayi(x), GX(x), gh - 9); } g.textAlign = 'left'; g.fillText('süre (ps)', 2, 10); g.fillText('cm', gw - 14, gh - 22); g.textAlign = 'right'; g.fillText(kes(t0, 0), 36, GY(t0) + 4); g.fillText(kes(t1, 0), 36, GY(t1) + 4);
      g.strokeStyle = '#ffd45e'; g.lineWidth = 2.2; g.beginPath(); T.forEach((t, i) => (i ? g.lineTo(GX(-6 + (12 * i) / N), GY(t)) : g.moveTo(GX(-6), GY(t)))); g.stroke();
      const eg = (F.n1 * p - F.n2 * q) / 0.0299792458, k = 1.6; g.strokeStyle = '#5ee0ff'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(GX(D.x - k), GY(fermatSure(F, D.x) - k * eg)); g.lineTo(GX(D.x + k), GY(fermatSure(F, D.x) + k * eg)); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(GX(D.x), GY(fermatSure(F, D.x)), 5, 0, 7); g.fill();
    }
    const fark = fermatSure(F, D.x) - fermatSure(F, xe); hudYaz(kok, { sure: `${kes(fermatSure(F, D.x), 1)} ps`, fark: `${kes(fark, fark < 1 ? 3 : 1)} ps`, s1: kes(F.n1 * p, 3), s2: kes(F.n2 * q, 3) });
    for (const k of ['x', 'n1', 'n2'] as const) { $(`[data-o="${k}"]`).textContent = kes(D[k], 2); const i = $<HTMLInputElement>(`input[data-g="${k}"]`); if (document.activeElement !== i) i.value = String(D[k]); }
    const m = oldu ? `Eğrinin dibi. Mavi teğet yatay: noktayı biraz oynatınca süre neredeyse hiç değişmiyor. ${D.yan ? 'İki açı eşit' : 'İki n·sin θ eşit'}.` : D.x < xe ? 'Noktayı sağa çek: süre kısalıyor. Kesikli çizgi ışığın gerçekten gittiği yol.' : 'Noktayı sola çek: süre kısalıyor. Kesikli çizgi ışığın gerçekten gittiği yol.', e = $('[data-cumle]'); if (e.textContent !== m) e.textContent = m;
  }
  let don = 0; const dur = () => { cancelAnimationFrame(don); don = 0; };
  kok.addEventListener('input', (o) => { const t = o.target as HTMLInputElement, k = t.dataset.g as 'x' | 'n1' | 'n2' | undefined; if (!k) return; dur(); D[k] = Number(t.value); iste(); });
  kok.addEventListener('click', (o) => { const b = (o.target as HTMLElement).closest<HTMLElement>('button'); if (!b) return; dur();
    if (b.dataset.kip) { D.yan = b.dataset.kip === 'yan'; kok.querySelectorAll('[data-kip]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); $('[data-n2]').hidden = D.yan; $('[data-n2]').style.display = D.yan ? 'none' : ''; iste(); }
    else if (b.hasAttribute('data-git')) { const x0 = D.x, x1 = fermatEnAz(f()), t0 = performance.now(); if (matchMedia('(prefers-reduced-motion: reduce)').matches) { D.x = x1; return iste(); } const adim = (t: number) => { const u = kis((t - t0) / 900, 0, 1); D.x = x0 + (x1 - x0) * u * u * (3 - 2 * u); iste(); don = u < 1 ? requestAnimationFrame(adim) : 0; }; don = requestAnimationFrame(adim); } });
  const tasi = (o: PointerEvent) => { const r = tv.getBoundingClientRect(); dur(); D.x = kis((o.clientX - r.left - ox) / olc, -6, 6); iste(); };
  tv.addEventListener('pointerdown', (o) => { tv.setPointerCapture(o.pointerId); tasi(o); }); tv.addEventListener('pointermove', (o) => { if (o.buttons) tasi(o); });
  const boyut = new ResizeObserver(iste); boyut.observe(tv); ayrilirkenYap(() => { cancelAnimationFrame(kare); dur(); boyut.disconnect(); }); iste();
}
