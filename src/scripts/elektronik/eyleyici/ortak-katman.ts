// ORTAK YAKINLAŞMA KATMANLARI: sargı kesiti → bakır tel → tane içi. Röle, motor ve hoparlörün bobini aynı telden yapılır.
// Her biri akıma (i / imax) göre çizilir; ışıklandırma yok, hareketin anlamı: akım arttıkça sürüklenme artar.
import type { Katman } from './cerceve';
import { yaziYaz, tohum } from './ortak-ciz';

export interface TelAn { i: number; imax: number; ad: string }

export function telKatmanlari(an: () => TelAn): [Katman, Katman, Katman] {
  const oran = () => { const a = an(); return Math.max(-1, Math.min(1, a.i / a.imax)); };
  const sargi: Katman = {
    ad: 'sargı kesiti', fov: 6e-4,
    ciz(c, u, t, o) {
      const R = o.R, k = oran();
      const p = u / 6e-4;
      const r = 5e-5 * p, e = 5e-6 * p; // tel ø 0,1 mm, vernik ≈ 5 µm
      for (let sat = 0; sat < 3; sat++) for (let sut = 0; sut < 4; sut++) {
        const cx = (sut - 1.5) * 2 * (r + e) * 1.02 + (sat % 2) * (r + e), cy = (sat - 1) * 2 * (r + e) * 0.9;
        c.beginPath(); c.arc(cx, cy, r + e, 0, 7); c.fillStyle = R.kisit; c.globalAlpha *= 0.7; c.fill(); c.globalAlpha /= 0.7;
        c.beginPath(); c.arc(cx, cy, r, 0, 7); c.fillStyle = '#b87333'; c.fill();
        if (Math.abs(k) > 0.02) { c.fillStyle = R.aki; const g = c.globalAlpha; c.globalAlpha = g * Math.min(1, Math.abs(k)); c.beginPath(); c.arc(cx, cy, r * 0.35, 0, 7); c.fill(); c.globalAlpha = g; }
      }
      yaziYaz(c, o, 'tel ø 0,1 mm, vernik ≈ 5 µm (kısa devre yapmasın)', 0, -r * 3.4, o.soluk, 'center', 11);
      yaziYaz(c, o, k > 0.02 ? 'dolu nokta: akım sayfaya giriyor' : '', 0, r * 3.6, R.aki, 'center', 11);
    },
  };
  const tel: Katman = {
    ad: 'bakır tel', fov: 2e-5,
    ciz(c, u, t, o) {
      const rnd = tohum(7), R = o.R, k = oran();
      c.fillStyle = '#b87333'; c.globalAlpha *= 0.6; c.fillRect(-u / 2, -u / 2 + 0.05 * u, u, u * 0.9); c.globalAlpha /= 0.6;
      c.fillStyle = R.kisit; c.globalAlpha *= 0.8; c.fillRect(-u / 2, -u / 2, u, 0.05 * u); c.globalAlpha /= 0.8;
      c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 1.5;
      for (let n = 0; n < 14; n++) { c.beginPath(); const x0 = (rnd() - 0.5) * u, y0 = (rnd() - 0.5) * u; c.moveTo(x0, y0); c.lineTo(x0 + (rnd() - 0.5) * u * 0.4, y0 + (rnd() - 0.5) * u * 0.4); c.lineTo(x0 + (rnd() - 0.5) * u * 0.5, y0 + (rnd() - 0.5) * u * 0.5); c.stroke(); }
      if (Math.abs(k) > 0.02) {
        c.strokeStyle = R.aki; c.lineWidth = 2; const g = c.globalAlpha; c.globalAlpha = g * Math.min(1, Math.abs(k));
        const y = Math.sign(k);
        for (let n = -2; n <= 2; n++) { const yy = n * u * 0.15; c.beginPath(); c.moveTo(-u * 0.3 * y, yy); c.lineTo(u * 0.3 * y, yy); c.moveTo(u * 0.3 * y - 8 * y, yy - 6); c.lineTo(u * 0.3 * y, yy); c.lineTo(u * 0.3 * y - 8 * y, yy + 6); c.stroke(); }
        c.globalAlpha = g;
      }
      yaziYaz(c, o, 'taneler (kristalitler) ve sınırları', 0, u * 0.44, '#fff', 'center', 11);
      yaziYaz(c, o, 'vernik', -u * 0.38, -u * 0.5 + 0.025 * u, R.kisit, 'center', 11);
    },
  };
  const tane: Katman = {
    ad: 'tane içi', fov: 4e-7,
    ciz(c, u, t, o) {
      const R = o.R, k = oran();
      const rnd = tohum(11);
      const drift = k * 0.06 * u;
      c.fillStyle = '#b87333'; c.globalAlpha *= 0.35; c.fillRect(-u / 2, -u / 2, u, u); c.globalAlpha /= 0.35;
      c.fillStyle = R.aki;
      for (let n = 0; n < 220; n++) {
        const x0 = (rnd() - 0.5) * u, y0 = (rnd() - 0.5) * u, ph = rnd() * 40, vh = 0.5 + rnd();
        const x = ((x0 + Math.cos(t * 9 * vh + ph) * 0.03 * u + drift * t + u / 2) % u + u) % u - u / 2;
        const y = y0 + Math.sin(t * 11 * vh + ph * 1.3) * 0.03 * u;
        c.beginPath(); c.arc(x, y, 1.8, 0, 7); const g = c.globalAlpha; c.globalAlpha = 0.8 * g; c.fill(); c.globalAlpha = g;
      }
      yaziYaz(c, o, 'ısıl hız ≈ 10⁶ m/s, sürüklenme hızı ≈ 10⁻⁴ m/s', 0, u * 0.44, '#fff', 'center', 11);
    },
  };
  return [sargi, tel, tane];
}

/** Lorentz kuvveti katmanı (nm): örgü, sürüklenen elektronlar, sayfaya giren B ve elektronlardan tele aktarılan kuvvet.
 *  k: −1..1, akımın en büyüğe oranı (işaretli). */
import { sinirla } from '../eyleyici-fizik.ts';
export function lorentzKafes(k: () => number, bAd = 'B'): Katman {
  return {
    ad: 'kafes', fov: 1.2e-8,
    ciz(c, u, t, o) {
      const R = o.R, kk = sinirla(k(), -1, 1);
      const a = (0.36e-9 / 1.2e-8) * u, n = Math.ceil(u / a) + 2;
      c.fillStyle = '#9a6a35'; c.globalAlpha *= 0.85;
      for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const x = i * a, y = j * a; if (Math.abs(x) > u * 0.5 || Math.abs(y) > u * 0.5) continue; c.beginPath(); c.arc(x, y, a * 0.2, 0, 7); c.fill(); }
      c.globalAlpha /= 0.85;
      const rnd = tohum(5), g0 = c.globalAlpha;
      c.fillStyle = R.aki;
      for (let m = 0; m < 500; m++) {
        const x0 = (rnd() - 0.5) * u, y0 = (rnd() - 0.5) * u;
        const x = ((x0 + kk * a * 1.8 * t + u / 2) % u + u) % u - u / 2, y = y0 + Math.cos(t * 3 + m) * 2;
        c.beginPath(); c.arc(x, y, 2.6, 0, 7); c.fill();
      }
      c.globalAlpha = g0;
      c.strokeStyle = R.rotasyonel; c.lineWidth = 1.5;
      for (let i = -3; i <= 3; i++) for (let j = -2; j <= 2; j++) { const x = (i + 0.5) * u * 0.14, y = (j + 0.5) * u * 0.18; c.beginPath(); c.moveTo(x - 4, y - 4); c.lineTo(x + 4, y + 4); c.moveTo(x + 4, y - 4); c.lineTo(x - 4, y + 4); c.stroke(); }
      c.strokeStyle = R.sonuc; c.fillStyle = R.sonuc; c.lineWidth = 4;
      for (let i = -2; i <= 2; i++) { const x = i * u * 0.18, y1 = -kk * u * 0.14; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, y1); c.stroke(); if (Math.abs(kk) > 0.05) { c.beginPath(); c.moveTo(x, y1); c.lineTo(x - 7, y1 + Math.sign(kk) * 12); c.lineTo(x + 7, y1 + Math.sign(kk) * 12); c.fill(); } }
      yaziYaz(c, o, `× : ${bAd} (sayfaya giriyor)`, -u * 0.3, -u * 0.46, R.rotasyonel, 'center', 11);
      yaziYaz(c, o, 'oklar: elektronların yanal itilmesi, örgüye aktarılıyor = telin gördüğü kuvvet', 0, u * 0.46, R.sonuc, 'center', 11);
    },
  };
}
