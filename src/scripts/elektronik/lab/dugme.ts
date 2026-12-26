// ÖN PANEL DÜĞMESİ (v0.38.0): sürükleyince, tekerlekle ya da ok tuşlarıyla dönen düğme.
// Sürekli (doğrusal ya da logaritmik) ya da adımlı (1-2-5 dizisi gibi) olabilir. DOM'u kendisi kurar.
import { degerOku } from './devre.ts';

export interface DugmeAyar {
  ad: string; birim: string;
  min?: number; max?: number; log?: boolean;
  adimlar?: number[];
  deger: number;
  yaz: (v: number) => string;
  degisti: (v: number) => void;
  /** Çıktı kutusuna yazı girilebilsin mi (sürekli düğmelerde). */
  yazilabilir?: boolean;
}
export interface Dugme { el: HTMLElement; koy: (v: number) => void; al: () => number }

export function dugme(a: DugmeAyar): Dugme {
  const kok = document.createElement('div');
  kok.className = 'lb-dugme';
  const gov = document.createElement('div');
  gov.className = 'lb-gov'; gov.tabIndex = 0; gov.setAttribute('role', 'slider'); gov.setAttribute('aria-label', a.ad);
  const ibre = document.createElement('i'); gov.append(ibre);
  const et = document.createElement('label'); et.textContent = a.ad;
  const cik = document.createElement('input'); cik.className = 'lb-cikti'; cik.type = 'text'; cik.readOnly = !a.yazilabilir; cik.setAttribute('aria-label', a.ad + ' değeri');
  kok.append(et, gov, cik);
  const st = a.adimlar;
  let v = a.deger;
  const norm = (x: number) => {
    if (st) return st.length > 1 ? Math.max(0, st.reduce((bi, s, i) => (Math.abs(Math.log(s / x)) < Math.abs(Math.log(st[bi] / x)) ? i : bi), 0)) / (st.length - 1) : 0;
    const lo = a.min!, hi = a.max!;
    return a.log ? Math.log(x / lo) / Math.log(hi / lo) : (x - lo) / (hi - lo);
  };
  const den = (n: number) => {
    n = Math.min(1, Math.max(0, n));
    if (st) return st[Math.round(n * (st.length - 1))];
    const lo = a.min!, hi = a.max!;
    return a.log ? lo * Math.pow(hi / lo, n) : lo + n * (hi - lo);
  };
  const ciz = () => {
    const n = norm(v);
    ibre.style.transform = `rotate(${-135 + 270 * n}deg)`;
    gov.setAttribute('aria-valuenow', String(v)); gov.setAttribute('aria-valuetext', a.yaz(v));
    if (document.activeElement !== cik) cik.value = a.yaz(v);
  };
  const ayarla = (n: number, bildir = true) => { const y = den(n); if (y !== v) { v = y; ciz(); if (bildir) a.degisti(v); } };
  let n0 = 0, x0 = 0, y0 = 0, bas = false;
  gov.addEventListener('pointerdown', (e) => { bas = true; n0 = st ? Math.round(norm(v) * (st.length - 1)) / Math.max(1, st.length - 1) : norm(v); x0 = e.clientX; y0 = e.clientY; gov.setPointerCapture(e.pointerId); gov.focus(); e.preventDefault(); });
  gov.addEventListener('pointermove', (e) => { if (!bas) return; ayarla(n0 + ((x0 - e.clientX) * -0.5 + (y0 - e.clientY)) / 180); });
  const birak = () => { bas = false; };
  gov.addEventListener('pointerup', birak); gov.addEventListener('pointercancel', birak);
  gov.addEventListener('wheel', (e) => { e.preventDefault(); const k = st ? 1 / Math.max(1, st.length - 1) : 0.02; ayarla(norm(v) + (e.deltaY < 0 ? k : -k)); }, { passive: false });
  gov.addEventListener('keydown', (e) => {
    const k = st ? 1 / Math.max(1, st.length - 1) : e.shiftKey ? 0.1 : 0.01;
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') { ayarla(norm(v) + k); e.preventDefault(); }
    if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') { ayarla(norm(v) - k); e.preventDefault(); }
  });
  if (a.yazilabilir) {
    cik.addEventListener('focus', () => cik.select());
    cik.addEventListener('change', () => {
      const x = degerOku(cik.value);
      if (x !== null && !st) { const y = Math.min(a.max!, Math.max(a.min!, x)); v = y; ciz(); a.degisti(v); } else ciz();
    });
    cik.addEventListener('keydown', (e) => { if (e.key === 'Enter') cik.blur(); });
    cik.addEventListener('blur', ciz);
  }
  ciz();
  return { el: kok, koy: (x) => { v = x; ciz(); }, al: () => v };
}
