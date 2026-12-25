// LC ↔ YAYLI KÜTLE (v0.34.1): iki bağımsız RK4. Sol: m x'' + b x' + k x = 0. Sağ: L q'' + R q' + q/C = 0.
// Eşleme x = γ q, v = γ i, m = L/γ², k = 1/(Cγ²), b = R/γ². Gerçek periyot milisaniyeler; ekranda EKRAN_T saniyeye yavaşlatılır.
import * as F from './bobin-fizik.ts';
import { rk4 } from '../sim/ode.ts';
import { donguKur } from '../sim/dongu';
import { birimYaz, ondalik } from './direnc-fizik.ts';
import { hudYaz } from '../gorsel/hud';

const NS = 'http://www.w3.org/2000/svg';
const EKRAN_T = 2.5;
const X0 = 0.05; // yayın başlangıç uzaması (m): γ = X0 / q₀
const el = (ad: string, oz: Record<string, string | number> = {}, metin?: string) => {
  const e = document.createElementNS(NS, ad);
  for (const [k, v] of Object.entries(oz)) e.setAttribute(k, String(v));
  if (metin !== undefined) e.textContent = metin;
  return e;
};
const TR = { yay: 'var(--r-kisit)', b: 'var(--r-rotasyonel)', i: 'var(--r-aki)', s: 'var(--r-sonuc)', soluk: '#7d8696' };

export function lcYayKur(kok: HTMLElement): void {
  const q = <T extends Element = HTMLElement>(s: string) => kok.querySelector<T>(s)!;
  const sahne = q<SVGGElement>('[data-sahne]');
  const val = (id: string) => Number(q<HTMLInputElement>(`[data-g="${id}"]`).value);

  // --- sabit çizim
  sahne.append(el('line', { x1: 24, x2: 24, y1: 40, y2: 150, stroke: TR.soluk, 'stroke-width': 3 }));
  for (let k = 0; k < 6; k++) sahne.append(el('line', { x1: 24, x2: 14, y1: 46 + k * 20, y2: 56 + k * 20, stroke: TR.soluk }));
  sahne.append(el('line', { x1: 24, x2: 440, y1: 160, y2: 160, stroke: TR.soluk }));
  const denge = el('line', { x1: 270, x2: 270, y1: 30, y2: 168, stroke: TR.soluk, 'stroke-dasharray': '3 4' });
  const yay = el('path', { stroke: TR.yay, 'stroke-width': 2.4, 'stroke-linejoin': 'round' });
  const kutle = el('rect', { y: 70, width: 64, height: 64, rx: 4, fill: 'color-mix(in srgb, var(--r-kisit) 55%, transparent)', stroke: TR.yay, 'stroke-width': 2 });
  const vOk = el('line', { y1: 102, y2: 102, stroke: TR.i, 'stroke-width': 3 });
  sahne.append(denge, yay, kutle, vOk, el('text', { x: 24, y: 24 }, 'yaylı kütle'), el('text', { x: 276, y: 26 }, 'denge'));
  // LC
  const c0 = 540, c1 = 860, y0 = 50, y1 = 150;
  sahne.append(el('path', { d: `M${c0 + 30} ${y0} H${c1} V${y1} H${c0 + 30}`, stroke: TR.soluk, 'stroke-width': 2 }), el('path', { d: `M${c0 + 30} ${y0} V${y0 + 18} M${c0 + 30} ${y1} V${y1 - 18}`, stroke: TR.soluk, 'stroke-width': 2 }));
  const lev1 = el('rect', { x: c0 + 20, y: y0 + 18, width: 8, height: 64, fill: 'var(--r-sonuc)', stroke: 'none' }), lev2 = el('rect', { x: c0 + 36, y: y0 + 18, width: 8, height: 64, fill: 'var(--r-sonuc)', stroke: 'none' });
  const art = el('text', { x: c0 + 4, y: y0 + 54, class: 'm' }), eks = el('text', { x: c0 + 50, y: y0 + 54, class: 'm' });
  let bobinD = '';
  for (let k = 0; k < 6; k++) bobinD += `M${700 + k * 22} ${y0} a11 16 0 0 1 22 0`;
  const bobin = el('path', { d: bobinD, stroke: TR.i, 'stroke-width': 3 });
  const alan = el('circle', { cx: 766, cy: y0 - 4, r: 10, fill: 'var(--r-rotasyonel)', 'fill-opacity': 0, stroke: TR.b, 'stroke-width': 2 });
  const noktalar: SVGCircleElement[] = [];
  for (let k = 0; k < 18; k++) { const n = el('circle', { r: 3.2, fill: TR.i }) as SVGCircleElement; noktalar.push(n); sahne.append(n); }
  sahne.append(lev1, lev2, art, eks, bobin, alan, el('text', { x: c0, y: 24 }, 'LC devresi'), el('text', { x: c0 + 4, y: y1 + 20 }, 'C'), el('text', { x: 758, y: y1 + 20 }, 'L'));
  // enerji çubukları
  const cubuk = (x: number, y: number, ad: string, renk: string) => { const r = el('rect', { x, y, height: 14, width: 0, fill: renk, stroke: 'none', opacity: 0.85 }); sahne.append(el('text', { x, y: y - 4 }, ad), r); return r; };
  const eY = cubuk(24, 214, 'yay kx²/2', TR.yay), eK = cubuk(24, 250, 'kinetik mv²/2', TR.i), eC = cubuk(540, 214, 'kondansatör q²/(2C)', 'var(--r-sonuc)'), eL = cubuk(540, 250, 'bobin Li²/2', TR.b);
  sahne.append(el('text', { x: 24, y: 192, class: 'm' }, 'enerji'), el('text', { x: 540, y: 192, class: 'm' }, 'enerji'));
  // faz dairesi
  const fx = 450, fy = 240, fr = 38;
  sahne.append(el('circle', { cx: fx, cy: fy, r: fr, stroke: TR.soluk, 'stroke-dasharray': '3 4' }), el('line', { x1: fx - fr, x2: fx + fr, y1: fy, y2: fy, stroke: TR.soluk }), el('line', { x1: fx, x2: fx, y1: fy - fr, y2: fy + fr, stroke: TR.soluk }), el('text', { x: fx, y: fy + fr + 14, 'text-anchor': 'middle' }, 'faz: (q, i/ω₀)'));
  const fS = el('circle', { r: 6, fill: TR.yay }), fL = el('circle', { r: 6, fill: 'none', stroke: TR.i, 'stroke-width': 2.4 });
  sahne.append(fS, fL);
  // iz
  const tx = 60, ty = 336, tw = 800, th = 110;
  sahne.append(el('line', { x1: tx, x2: tx + tw, y1: ty + th / 2, y2: ty + th / 2, stroke: TR.soluk }), el('text', { x: tx, y: ty - 6 }, 'son iki periyot:'), el('text', { x: tx + 120, y: ty - 6, fill: TR.yay }, '— yay x / x₀'), el('text', { x: tx + 240, y: ty - 6, fill: TR.i }, '- - LC q / q₀ (üst üste biner)'), el('text', { x: tx + tw, y: ty + th + 16, 'text-anchor': 'end' }, 'zaman →'));
  const izS = el('path', { stroke: TR.yay, 'stroke-width': 4, opacity: 0.8 }), izL = el('path', { stroke: TR.i, 'stroke-width': 1.8, 'stroke-dasharray': '6 5' });
  sahne.append(izS, izL);

  // --- durum
  let L = 0.01, C = 1e-5, Rr = 0, q0 = C, gam = X0 / q0, T = 0, yav = 1;
  let a: F.LcAyar = { L, C, R: Rr }, ya: F.YayAyar = F.yayEsle(a, gam);
  let sL = [q0, 0], sS = [gam * q0, 0], tt = 0, sap = 0, faz = 0, enF = 0;
  const iz: { t: number; x: number; q: number }[] = [];
  const tablo = (id: string, m: string) => { q(`[data-t="${id}"]`).textContent = m; };

  function yeniden() {
    L = 10 ** val('l'); C = 10 ** val('c'); const Rk = 2 * Math.sqrt(L / C); Rr = val('r') * Rk;
    q0 = C * 1; gam = X0 / q0; a = { L, C, R: Rr }; ya = F.yayEsle(a, gam);
    T = (2 * Math.PI) / F.lcOmega(a); yav = EKRAN_T / T;
    sL = [q0, 0]; sS = [gam * q0, 0]; tt = 0; sap = 0; enF = 0; iz.length = 0;
    q('[data-o="l"]').textContent = F.henryYaz(L); q('[data-o="c"]').textContent = birimYaz(C, 'F'); q('[data-o="r"]').textContent = `${birimYaz(Rr, 'Ω')} (%${ondalik(val('r') * 100, 0)})`;
    tablo('x', `x = γ q,  γ = ${ondalik(gam, 0)} m/C`); tablo('v', 'v = γ i'); tablo('m', `m = L/γ² = ${birimYaz(ya.m, 'kg')}`); tablo('k', `k = 1/(Cγ²) = ${birimYaz(ya.k, 'N/m')}`); tablo('b', `b = R/γ² = ${birimYaz(ya.b, 'kg/s')}`);
    hudYaz(kok, { w: `${ondalik(F.lcOmega(a), 0)} rad/s`, tg: birimYaz(T, 's'), te: birimYaz(EKRAN_T, 's'), yav: `${ondalik(yav, 0)} kat`, q0: birimYaz(q0, 'C') });
    ciz();
  }

  function ilerle(dtEkran: number) {
    let kalan = dtEkran / yav; const h0 = T / 400;
    const fl = F.lcTurev(a), fs = F.yayTurev(ya);
    while (kalan > 1e-15) {
      const h = Math.min(h0, kalan);
      sL = rk4(fl, tt, sL, h); sS = rk4(fs, tt, sS, h); tt += h; kalan -= h;
      sap = Math.max(sap, Math.abs(sS[0] - gam * sL[0]));
    }
    const e1 = 0.5 * ya.k * sS[0] ** 2 + 0.5 * ya.m * sS[1] ** 2, e2 = 0.5 * sL[0] ** 2 / C + 0.5 * L * sL[1] ** 2;
    enF = Math.abs(e1 - e2) / Math.max(e2, 1e-30);
    iz.push({ t: tt, x: sS[0] / X0, q: sL[0] / q0 });
    while (iz.length && iz[0].t < tt - 2 * T) iz.shift();
  }

  function ciz() {
    const w0 = F.lcOmega(a), E0 = 0.5 * q0 * q0 / C, X = sS[0] / X0, Q = sL[0] / q0;
    const mx = 270 + X * 110; kutle.setAttribute('x', String(mx)); vOk.setAttribute('x1', String(mx + 32)); vOk.setAttribute('x2', String(mx + 32 + (sS[1] / (gam * q0 * w0)) * 50));
    let d = `M24 102 H${mx - 20 > 40 ? 40 : 30}`; const x1 = 40, x2 = mx; for (let k = 0; k < 10; k++) d += ` L${x1 + ((k + 0.5) / 10) * (x2 - x1)} ${k % 2 ? 84 : 120}`; d += ` L${x2} 102`;
    yay.setAttribute('d', d);
    // kondansatör
    lev1.setAttribute('fill-opacity', String(0.15 + 0.85 * Math.abs(Q))); lev2.setAttribute('fill-opacity', String(0.15 + 0.85 * Math.abs(Q)));
    art.textContent = Q > 0.15 ? '+' : Q < -0.15 ? '−' : ''; eks.textContent = Q > 0.15 ? '−' : Q < -0.15 ? '+' : '';
    const ib = sL[1] / (q0 * w0);
    alan.setAttribute('r', String(10 + 22 * Math.abs(ib))); alan.setAttribute('fill-opacity', String(0.35 * Math.abs(ib)));
    // akım noktaları: yol = dikdörtgenin kenarı
    faz = (faz + sL[1] / (q0 * w0) * 0.01 + 1) % 1;
    const per = 2 * (c1 - c0 - 30) + 2 * (y1 - y0);
    noktalar.forEach((n, k) => {
      let s = (((k / noktalar.length + faz) % 1) + 1) % 1 * per; const gen = c1 - c0 - 30, yk = y1 - y0;
      let x: number, y: number;
      if (s < gen) { x = c0 + 30 + s; y = y0; } else if ((s -= gen) < yk) { x = c1; y = y0 + s; } else if ((s -= yk) < gen) { x = c1 - s; y = y1; } else { s -= gen; x = c0 + 30; y = y1 - s; }
      n.setAttribute('cx', String(x)); n.setAttribute('cy', String(y)); n.setAttribute('opacity', String(Math.min(1, Math.abs(ib) * 3 + 0.05)));
    });
    // enerji
    const gen = 150, e = (v: number) => String(Math.max(0, Math.min(1.1, v / E0)) * gen);
    eY.setAttribute('width', e(0.5 * ya.k * sS[0] ** 2)); eK.setAttribute('width', e(0.5 * ya.m * sS[1] ** 2)); eC.setAttribute('width', e(0.5 * sL[0] ** 2 / C)); eL.setAttribute('width', e(0.5 * L * sL[1] ** 2));
    // faz
    const px = Q * fr, py = -(sL[1] / (q0 * w0)) * fr, sx = (sS[0] / X0) * fr, sy = -(sS[1] / (X0 * w0)) * fr;
    fS.setAttribute('cx', String(fx + sx)); fS.setAttribute('cy', String(fy + sy)); fL.setAttribute('cx', String(fx + px)); fL.setAttribute('cy', String(fy + py));
    // iz
    if (iz.length > 1) {
      const t1 = iz[iz.length - 1].t, t0 = Math.max(0, t1 - 2 * T), P = (g: (p: { x: number; q: number }) => number) => iz.map((p, k) => `${k ? 'L' : 'M'}${(tx + ((p.t - t0) / (2 * T)) * tw).toFixed(1)} ${(ty + th / 2 - g(p) * (th / 2 - 4)).toFixed(1)}`).join('');
      izS.setAttribute('d', P((p) => p.x)); izL.setAttribute('d', P((p) => p.q));
    }
    hudYaz(kok, { ef: `%${ondalik(enF * 100, 4)}`, sap: `%${ondalik((sap / (gam * q0)) * 100, 4)}` });
  }

  const dongu = donguKur({ eleman: kok, adim: (dt) => { if (dt > 0) ilerle(dt); ciz(); }, degisince: (o) => { const b = q<HTMLButtonElement>('[data-oynat]'); b.textContent = o ? 'Duraklat' : 'Oynat'; b.setAttribute('aria-pressed', String(o)); } });
  q('[data-oynat]').addEventListener('click', () => dongu.degistir());
  q('[data-basa]').addEventListener('click', yeniden);
  kok.querySelectorAll<HTMLInputElement>('[data-g]').forEach((g) => g.addEventListener('input', yeniden));
  yeniden();
}
