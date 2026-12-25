// FERMAT sahnesi: noktayı kullanıcı oynatır, iki darbe yarışır; süre, n·sin ve faz okları optik.ts'ten.
import { tuvalHazirla, renkler, YAZI_HUD } from '../sim/grafik';
import { donguKur } from '../sim/dongu';
import { animAcik } from '../ayarlar.js';
import { kis, sayi as sayi0 } from '../tezgah/ortak';
import { ayrilirkenYap } from '../sayfa';
import { C_CM_PS, fermatEnAz, fermatSin, fermatSure, type Fermat } from './optik';
const sayi = (x: number, b = 3) => sayi0(x, b).replace('.', ','), kes = (x: number, b: number) => x.toFixed(b).replace('.', ',').replace('-', '−');
/** Yarış süresi: 1 saniyede 160 ps */
const PS_S = 160, SARI = '#ffd45e', YESIL = '#6bd98c';

export function kur(kok: HTMLElement) {
  const $ = <T extends Element = HTMLElement>(s: string) => kok.querySelector<T>(s)!;
  const D = { x: 0, n1: 1, n2: 1.52, yan: false }, tv = $<HTMLCanvasElement>('canvas[data-sahne]'), c = tv.getContext('2d')!, gt = $<HTMLCanvasElement>('[data-grafik]'), g = gt.getContext('2d')!, ot = $<HTMLCanvasElement>('[data-oklar]'), k2 = ot.getContext('2d')!;
  const f = (): Fermat => ({ a: [-6, 3.6], b: D.yan ? [6, 2.6] : [6, -3.6], n1: D.n1, n2: D.yan ? D.n1 : D.n2 });
  let olc = 30, ox = 0, oy = 0, kare = 0, ts = 0; const iste = () => { if (!kare) kare = requestAnimationFrame(() => { kare = 0; sahne(); paneller(); }); };

  function sahne() {
    const F = f(), r = renkler(), xe = fermatEnAz(F), [w, h] = tuvalHazirla(tv, c); if (!w) return; olc = Math.min(w / 17, h / 9.4); ox = w / 2; oy = h / 2 + (D.yan ? olc * 1.8 : 0); const X = (x: number) => ox + x * olc, Y = (y: number) => oy - y * olc, oldu = Math.abs(D.x - xe) < 0.04;
    const z = c.createRadialGradient(w / 2, h * 0.45, 10, w / 2, h * 0.5, w * 0.6); z.addColorStop(0, '#0e182e'); z.addColorStop(1, '#04060c'); c.fillStyle = z; c.fillRect(0, 0, w, h);
    const madde = (y0: number, y1: number, n: number) => { const q = c.createLinearGradient(0, y0, 0, y1), k = kis((n - 1) * 0.32, 0, 0.42); q.addColorStop(0, `rgba(120,190,255,${k})`); q.addColorStop(1, `rgba(60,110,220,${k * 0.35})`); c.fillStyle = q; c.fillRect(0, Math.min(y0, y1), w, Math.abs(y1 - y0)); };
    if (D.n1 > 1) madde(oy, 0, D.n1);
    if (D.yan) { const q = c.createLinearGradient(0, oy, 0, oy + 16); q.addColorStop(0, '#ffe3a6'); q.addColorStop(0.15, '#d79a3c'); q.addColorStop(1, '#4a2e0e'); c.fillStyle = '#eef3ff'; c.fillRect(0, oy - 2, w, 3); c.fillStyle = q; c.fillRect(0, oy + 1, w, 15); }
    else { madde(oy, h, D.n2); c.strokeStyle = 'rgba(190,228,255,0.85)'; c.lineWidth = 1.5; c.shadowColor = '#8fd0ff'; c.shadowBlur = 12; c.beginPath(); c.moveTo(0, oy); c.lineTo(w, oy); c.stroke(); c.shadowBlur = 0; }
    c.font = YAZI_HUD; c.fillStyle = 'rgba(190,210,240,0.75)'; c.textAlign = 'right'; c.fillText(`${D.n1 < 1.005 ? 'hava' : 'madde 1'} · hız ${D.n1 < 1.005 ? 'c' : `c / ${sayi(D.n1)}`}`, w - 14, 22); if (!D.yan) c.fillText(`${Math.abs(D.n2 - 1.52) < 0.03 ? 'cam' : 'madde 2'} · hız c / ${sayi(D.n2)}`, w - 14, h - 14);
    const P = (x: number): [number, number][] => [F.a, [x, 0], F.b], ciz = (x: number, renk: string, kal: number, op: number) => { for (const [k, o] of [[kal * 6, 0.08], [kal * 3, 0.16], [kal, 1]]) { c.globalAlpha = op * o; c.strokeStyle = renk; c.lineWidth = k; c.lineJoin = 'round'; c.beginPath(); P(x).forEach(([a, b], i) => (i ? c.lineTo(X(a), Y(b)) : c.moveTo(X(a), Y(b)))); c.stroke(); } c.globalAlpha = 1; };
    if (!oldu) ciz(xe, YESIL, 1.4, 0.55); ciz(D.x, oldu ? YESIL : SARI, 2.2, 0.8);
    // Dik ve açılar
    c.strokeStyle = 'rgba(200,215,240,0.35)'; c.lineWidth = 1; c.setLineDash([3, 5]); c.beginPath(); c.moveTo(X(D.x), Y(2.6)); c.lineTo(X(D.x), Y(D.yan ? 0 : -2.6)); c.stroke(); c.setLineDash([]);
    const [p, q] = fermatSin(F, D.x); c.strokeStyle = r.metin; c.fillStyle = r.metin; c.textAlign = 'center'; const yay = (m: number, aci: number, ad: string, alt: boolean) => { const s = alt ? Math.PI / 2 : -Math.PI / 2, u = alt ? -aci : aci; c.beginPath(); c.arc(X(D.x), oy, 40, Math.min(s, s + u * m), Math.max(s, s + u * m)); c.stroke(); const o = s + (u * m) / 2; c.fillText(ad, X(D.x) + Math.cos(o) * 60, oy + Math.sin(o) * 60 + 4); }; yay(-1, Math.asin(p), 'θ₁', false); yay(1, Math.asin(q), 'θ₂', !D.yan);
    // Darbeler: aynı anda çıkıyor, her maddede kendi hızında
    const darbe = (x: number, renk: string) => { const L1 = Math.hypot(x - F.a[0], F.a[1]), L2 = Math.hypot(F.b[0] - x, F.b[1]), t1 = (L1 * F.n1) / C_CM_PS, t2 = (L2 * F.n2) / C_CM_PS, yer = (t: number): [number, number] => t < t1 ? [F.a[0] + ((x - F.a[0]) * t) / t1, F.a[1] * (1 - t / t1)] : [x + ((F.b[0] - x) * Math.min(1, (t - t1) / t2)), F.b[1] * Math.min(1, (t - t1) / t2)], T = t1 + t2, t = Math.min(ts, T);
      for (let i = 14; i >= 0; i--) { const u = yer(Math.max(0, t - i * 3)), R = (15 - i) * 0.9 + 2, q = c.createRadialGradient(X(u[0]), Y(u[1]), 0, X(u[0]), Y(u[1]), R); q.addColorStop(0, i ? renk : '#ffffff'); q.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = i ? 0.22 : 1; c.fillStyle = q; c.beginPath(); c.arc(X(u[0]), Y(u[1]), R, 0, 7); c.fill(); } c.globalAlpha = 1; return ts >= T; };
    if (animAcik()) { const v1 = darbe(xe, YESIL), v2 = oldu ? v1 : darbe(D.x, SARI); c.font = YAZI_HUD; c.textAlign = 'left'; const bx = X(F.b[0]) + 14, by = Y(F.b[1]); if (v1) { c.fillStyle = YESIL; c.fillText(`${kes(fermatSure(F, xe), 1)} ps`, bx, by - 6); } if (v2 && !oldu) { c.fillStyle = SARI; c.fillText(`${kes(fermatSure(F, D.x), 1)} ps`, bx, by + 12); } }
    c.textAlign = 'center'; c.font = '600 15px "Space Grotesk", sans-serif'; for (const [ad, [x, y]] of [['A', F.a], ['B', F.b]] as const) { c.fillStyle = '#e9b659'; c.beginPath(); c.arc(X(x), Y(y), 5, 0, 7); c.fill(); c.fillText(ad, X(x), Y(y) + (y > 0 ? -14 : 26)); }
    c.fillStyle = '#5ee0ff'; c.shadowColor = '#5ee0ff'; c.shadowBlur = 14; c.beginPath(); c.arc(X(D.x), oy, 8, 0, 7); c.fill(); c.shadowBlur = 0;
  }

  function paneller() {
    const F = f(), r = renkler(), xe = fermatEnAz(F), [p, q] = fermatSin(F, D.x), oldu = Math.abs(D.x - xe) < 0.04, t0 = fermatSure(F, xe), [gw, gh] = tuvalHazirla(gt, g);
    if (gw) {
      const N = 120, T = Array.from({ length: N + 1 }, (_, i) => fermatSure(F, -7 + (14 * i) / N)), t1 = Math.max(...T), GX = (x: number) => 40 + ((x + 7) / 14) * (gw - 50), GY = (t: number) => gh - 30 - ((t - t0) / (t1 - t0)) * (gh - 56); g.font = YAZI_HUD; g.strokeStyle = r.cizgi; g.fillStyle = r.soluk; g.lineWidth = 1;
      for (const x of [-6, -3, 0, 3, 6]) { g.beginPath(); g.moveTo(GX(x), 14); g.lineTo(GX(x), gh - 22); g.stroke(); g.textAlign = 'center'; g.fillText(sayi(x), GX(x), gh - 9); } g.textAlign = 'left'; g.fillText('süre (ps)', 2, 10); g.fillText('cm', gw - 14, gh - 22); g.textAlign = 'right'; g.fillText(kes(t0, 0), 36, GY(t0) + 4); g.fillText(kes(t1, 0), 36, GY(t1) + 4);
      g.strokeStyle = SARI; g.lineWidth = 2.2; g.beginPath(); T.forEach((t, i) => (i ? g.lineTo(GX(-7 + (14 * i) / N), GY(t)) : g.moveTo(GX(-7), GY(t)))); g.stroke(); g.fillStyle = YESIL; g.beginPath(); g.arc(GX(xe), GY(t0), 4, 0, 7); g.fill();
      const eg = (F.n1 * p - F.n2 * q) / C_CM_PS, k = 1.6; g.strokeStyle = '#5ee0ff'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(GX(D.x - k), GY(fermatSure(F, D.x) - k * eg)); g.lineTo(GX(D.x + k), GY(fermatSure(F, D.x) + k * eg)); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(GX(D.x), GY(fermatSure(F, D.x)), 5, 0, 7); g.fill();
    }
    // Faz okları: her yol eşit boyda bir ok, yönü 2π·(optik yol)/λ
    const [w, h] = tuvalHazirla(ot, k2); if (w) {
      const N = 240, L = 0.6, o: { x: number; y: number; u: number }[] = [{ x: 0, y: 0, u: -7 }]; for (let i = 0; i < N; i++) { const u = -7 + (14 * (i + 0.5)) / N, a = (2 * Math.PI * (fermatSure(F, u) - t0) * C_CM_PS) / L, s = o[o.length - 1]; o.push({ x: s.x + Math.cos(a), y: s.y - Math.sin(a), u }); }
      const x0 = Math.min(...o.map((v) => v.x)), x1 = Math.max(...o.map((v) => v.x)), y0 = Math.min(...o.map((v) => v.y)), y1 = Math.max(...o.map((v) => v.y)), s = Math.min((w - 40) / (x1 - x0), (h - 24) / (y1 - y0)), X = (v: number) => w / 2 + (v - (x0 + x1) / 2) * s, Y = (v: number) => h / 2 + (v - (y0 + y1) / 2) * s; k2.lineCap = 'round';
      for (let i = 1; i < o.length; i++) { const yak = Math.abs(o[i].u - D.x) < 0.5; k2.strokeStyle = yak ? SARI : 'rgba(110,160,235,0.65)'; k2.lineWidth = yak ? 3 : 1.4; k2.beginPath(); k2.moveTo(X(o[i - 1].x), Y(o[i - 1].y)); k2.lineTo(X(o[i].x), Y(o[i].y)); k2.stroke(); }
      const e = o[N]; k2.strokeStyle = YESIL; k2.lineWidth = 1.5; k2.setLineDash([5, 4]); k2.beginPath(); k2.moveTo(X(0), Y(0)); k2.lineTo(X(e.x), Y(e.y)); k2.stroke(); k2.setLineDash([]); k2.fillStyle = YESIL; k2.beginPath(); k2.arc(X(e.x), Y(e.y), 3.5, 0, 7); k2.fill();
    }
    const fark = fermatSure(F, D.x) - t0, H: Record<string, string> = { sure: `${kes(fermatSure(F, D.x), 1)} ps`, fark: `${kes(fark, fark < 1 ? 3 : 1)} ps`, s1: kes(F.n1 * p, 3), s2: kes(F.n2 * q, 3) }; for (const k in H) $(`[data-hud="${k}"]`).textContent = H[k];
    for (const k of ['x', 'n1', 'n2'] as const) { $(`[data-o="${k}"]`).textContent = kes(D[k], 2); const i = $<HTMLInputElement>(`input[data-g="${k}"]`); if (document.activeElement !== i) i.value = String(D[k]); }
    const m = oldu ? `Eğrinin dibi: ${D.yan ? 'iki açı eşit' : 'iki n·sin θ eşit'}. Sarı oklar dümdüz diziliyor, çünkü komşu yollar neredeyse aynı sürede varıyor.` : `Noktayı ${D.x < xe ? 'sağa' : 'sola'} çek: süre kısalıyor. Buradaki oklar dönüp birbirini götürüyor.`, e = $('[data-cumle]'); if (e.textContent !== m) e.textContent = m;
  }

  const dongu = donguKur({ eleman: tv, adim: (dt) => { if (!animAcik()) return; const F = f(); ts += dt * PS_S; if (ts > Math.max(fermatSure(F, D.x), fermatSure(F, fermatEnAz(F))) + 1.2 * PS_S) ts = 0; sahne(); } });
  let don = 0; const dur = () => { cancelAnimationFrame(don); don = 0; };
  kok.addEventListener('input', (o) => { const t = o.target as HTMLInputElement, k = t.dataset.g as 'x' | 'n1' | 'n2' | undefined; if (!k) return; dur(); D[k] = Number(t.value); iste(); });
  kok.addEventListener('click', (o) => { const b = (o.target as HTMLElement).closest<HTMLElement>('button'); if (!b) return; dur();
    if (b.dataset.kip) { D.yan = b.dataset.kip === 'yan'; ts = 0; kok.querySelectorAll('[data-kip]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); $('[data-n2]').style.display = D.yan ? 'none' : ''; iste(); }
    else if (b.hasAttribute('data-git')) { const x0 = D.x, x1 = fermatEnAz(f()), t0 = performance.now(); if (!animAcik()) { D.x = x1; return iste(); } const adim = (t: number) => { const u = kis((t - t0) / 900, 0, 1); D.x = x0 + (x1 - x0) * u * u * (3 - 2 * u); iste(); don = u < 1 ? requestAnimationFrame(adim) : 0; }; don = requestAnimationFrame(adim); } });
  const tasi = (o: PointerEvent) => { const r = tv.getBoundingClientRect(); dur(); D.x = kis((o.clientX - r.left - ox) / olc, -7, 7); iste(); };
  tv.addEventListener('pointerdown', (o) => { tv.setPointerCapture(o.pointerId); tasi(o); }); tv.addEventListener('pointermove', (o) => { if (o.buttons) tasi(o); });
  const boyut = new ResizeObserver(iste); boyut.observe(tv); boyut.observe(gt); boyut.observe(ot); ayrilirkenYap(() => { cancelAnimationFrame(kare); dur(); dongu.durdur(); boyut.disconnect(); }); iste();
}
