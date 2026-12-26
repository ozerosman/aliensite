// SUDA UFUK (v0.45.0): 2B paneller. Hesap suUfku.ts'te; burada yalnız çizim var.
// Renk dili: camgöbeği = kaçabilen, macenta = sürüklenen/içeri düşen, altın = ufuk, beyazımsı mavi = akıntıyla giden.
import { tuvalHazirla, renkler, YAZI_HUD, guzelAdim } from '../../sim/grafik';
import {
  KANAL, G, dalgaHizi, dalgaSayisi, enBuyukKarsi, isinYolu, isinYoluPG, akisPG,
  type Kanal, type Akis, type Nokta, type Paket,
} from './suUfku';

export const RENK = { kacan: '#5FE3FF', suruklenen: '#FF5FB0', ufuk: '#F2B544', giden: '#CFE3FF', kisa: '#B6FF7A', sicrama: '#FF8AD0' } as const;
export type Tur = 'kacan' | 'suruklenen' | 'giden' | 'kisa';
export interface IzliPaket { P: Paket; iz: Nokta[]; tur: Tur; x0: number }
export interface Girdi {
  k: Kanal; a: Akis; /** diyagramın süre penceresi (s) ve şimdiki zaman (s) */ Tw: number; t: number;
  paketler: IzliPaket[]; dag: boolean; om: number; xb: number | null;
}

const kes = (x: number, b = 1) => x.toFixed(b).replace('.', ',').replace('-', '−');
type Ctx = CanvasRenderingContext2D;
const kenar = { L: 38, R: 12, U: 16, A: 34 };

/** Konum-zaman eksenleri; dönen işlevler veri → piksel */
function eksenler(c: Ctx, w: number, h: number, x0: number, x1: number, t1: number, r: ReturnType<typeof renkler>, xad = 'konum x (m)', tad = 't (s)', xAdim?: number) {
  const { L, R, U, A } = kenar, X = (x: number) => L + ((x - x0) / (x1 - x0)) * (w - L - R), Y = (t: number) => h - A - (t / t1) * (h - A - U);
  c.font = YAZI_HUD; c.lineWidth = 1; c.strokeStyle = r.cizgi; c.fillStyle = r.soluk;
  const ax = xAdim ?? guzelAdim(x1 - x0, 6), at = guzelAdim(t1, 4);
  c.textAlign = 'center'; for (let x = Math.ceil(x0 / ax) * ax; x <= x1 + 1e-9; x += ax) { c.globalAlpha = 0.35; c.beginPath(); c.moveTo(X(x), U); c.lineTo(X(x), h - A); c.stroke(); c.globalAlpha = 1; c.fillText(kes(Math.abs(x) < 1e-9 ? 0 : x, ax < 1 ? 1 : 0), X(x), h - 20); }
  c.textAlign = 'right'; for (let t = 0; t <= t1 + 1e-9; t += at) { c.globalAlpha = 0.35; c.beginPath(); c.moveTo(L, Y(t)); c.lineTo(w - R, Y(t)); c.stroke(); c.globalAlpha = 1; c.fillText(kes(t, at < 1 ? 1 : 0), L - 4, Y(t) + 4); }
  c.textAlign = 'right'; c.fillText(xad, w - R, h - 5); c.textAlign = 'left'; c.fillText(tad, 2, 10);
  return { X, Y };
}

/** Işık konisi: (v1, v2) iki kolun hızı (konum/zaman). Kollar piksel uzayında aynı uzunlukta çizilir. */
function koni(c: Ctx, px: number, py: number, v1: number, v2: number, sx: number, sy: number, renk: string, uz = 13) {
  const k = (v: number) => { const dx = v * sx, dy = -sy, l = Math.hypot(dx, dy); return [(dx / l) * uz, (dy / l) * uz]; };
  const [a, b] = k(v1), [d, e] = k(v2);
  c.fillStyle = renk; c.globalAlpha = 0.16; c.beginPath(); c.moveTo(px, py); c.lineTo(px + a, py + b); c.lineTo(px + d, py + e); c.closePath(); c.fill();
  c.globalAlpha = 0.9; c.strokeStyle = renk; c.lineWidth = 1.2; c.beginPath(); c.moveTo(px + a, py + b); c.lineTo(px, py); c.lineTo(px + d, py + e); c.stroke(); c.globalAlpha = 1;
}
function iz(c: Ctx, nk: Nokta[], X: (x: number) => number, Y: (t: number) => number, renk: string, kal = 2.2, tMax = Infinity) {
  c.strokeStyle = renk; c.lineWidth = kal; c.lineJoin = 'round'; c.beginPath(); let ilk = true;
  for (const p of nk) { if (p.t > tMax) break; ilk ? c.moveTo(X(p.x), Y(p.t)) : c.lineTo(X(p.x), Y(p.t)); ilk = false; } c.stroke();
}
function nokta(c: Ctx, x: number, y: number, renk: string, r = 3.6) { c.fillStyle = renk; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }

// ------------------------------------------------------------------ 1) Suyun uzay-zamanı
export function suUzayZaman(tuval: HTMLCanvasElement, d: Girdi) {
  const c = tuval.getContext('2d')!, [w, h] = tuvalHazirla(tuval, c), r = renkler(); if (!w) return;
  const { k, a, Tw, t } = d, { X, Y } = eksenler(c, w, h, KANAL.xa, KANAL.xb, Tw, r), { L, R, U, A } = kenar;
  c.save(); c.beginPath(); c.rect(L, U, w - L - R, h - A - U); c.clip();
  // Ufkun içi: akış dalgadan hızlı (koniler yana yatıp ikisi de sağa bakar)
  if (k.xh !== null) { const xe = k.sicrama ? k.sicrama.x : KANAL.xb; c.fillStyle = RENK.suruklenen; c.globalAlpha = 0.07; c.fillRect(X(k.xh), U, X(xe) - X(k.xh), h - A - U); c.globalAlpha = 1; }
  // Işık konileri
  const sx = (w - L - R) / (KANAL.xb - KANAL.xa), sy = (h - A - U) / Tw, nx = Math.max(8, Math.floor((w - L - R) / 46));
  for (let i = 0; i < nx; i++) for (let j = 0; j < 4; j++) { const x = KANAL.xa + ((i + 0.5) / nx) * (KANAL.xb - KANAL.xa), tt = ((j + 0.5) / 4) * Tw, v = a.U(x), cc = a.c(x); koni(c, X(x), Y(tt), v - cc, v + cc, sx, sy, v > cc ? RENK.suruklenen : RENK.giden); }
  // Ufuktan ayrılan komşu ışınlar: ufka yakın başlayanlar e^{κt} ile ayrılır
  if (k.xh !== null) {
    c.setLineDash([3, 4]); for (const dx of [-0.16, -0.07, 0.07]) { const { yol } = isinYolu(a, k.xh + dx, -1, Tw, 0.01); iz(c, yol, X, Y, 'rgba(207,227,255,0.55)', 1.2); } c.setLineDash([]);
    c.strokeStyle = RENK.ufuk; c.lineWidth = 2.4; c.beginPath(); c.moveTo(X(k.xh), U); c.lineTo(X(k.xh), h - A); c.stroke();
  }
  if (k.sicrama) { c.strokeStyle = RENK.sicrama; c.lineWidth = 2; c.setLineDash([6, 4]); c.beginPath(); c.moveTo(X(k.sicrama.x), U); c.lineTo(X(k.sicrama.x), h - A); c.stroke(); c.setLineDash([]); }
  // Paketler
  for (const p of d.paketler) { iz(c, p.iz, X, Y, RENK[p.tur], 2.6); const son = p.iz[p.iz.length - 1]; if (son && son.t < Tw) nokta(c, X(son.x), Y(son.t), RENK[p.tur]); }
  // Şimdiki an
  if (t > 0 && t <= Tw) { c.strokeStyle = r.soluk; c.globalAlpha = 0.6; c.lineWidth = 1; c.beginPath(); c.moveTo(L, Y(t)); c.lineTo(w - R, Y(t)); c.stroke(); c.globalAlpha = 1; }
  c.restore();
  c.font = YAZI_HUD; c.textAlign = 'left';
  if (k.xh !== null) { c.fillStyle = RENK.ufuk; c.fillText('ufuk', X(k.xh) + 4, U + 11); c.fillStyle = RENK.suruklenen; c.globalAlpha = 0.8; c.fillText('ufkun içi', X(k.xh) + 4, U + 24); c.globalAlpha = 1; }
  if (k.sicrama) { c.fillStyle = RENK.sicrama; c.fillText('sıçrama', X(k.sicrama.x) + 4, U + 11); }
  if (k.xh === null) { c.fillStyle = r.soluk; c.textAlign = 'center'; c.fillText('Bu akışta ufuk yok: dalga her yerde akıntıya karşı gidebilir', (w + L) / 2, U + 14); }
  else if (!d.paketler.length) { c.fillStyle = r.soluk; c.textAlign = 'center'; c.fillText('Kanala tıkla: paket buraya iz bırakır', (w + L) / 2, h - A - 8); }
}

// ------------------------------------------------------------------ 2) Kara delik: Painlevé–Gullstrand
/** Sudaki konumu kara delik düzlemine taşır: ufka olan uzaklığın oranı korunur. x_bh = 1 − r (2GM/c² = 1). Ufuk yoksa null. */
export function sudanKaraDelige(k: Kanal, x: number): number | null {
  if (k.xh === null) return null;
  const son = k.sicrama ? k.sicrama.x : KANAL.xb;
  if (x <= k.xh) return -1.5 * ((k.xh - x) / (k.xh - KANAL.xa));
  return 0.92 * Math.min(1, (x - k.xh) / (son - k.xh));
}
export const BH = { x0: -1.5, x1: 1.0, T: 3 };

export function karaDelikUzayZaman(tuval: HTMLCanvasElement, d: Girdi) {
  const c = tuval.getContext('2d')!, [w, h] = tuvalHazirla(tuval, c), r = renkler(); if (!w) return;
  const { k, Tw, t } = d, { X, Y } = eksenler(c, w, h, BH.x0, BH.x1, BH.T, r, 'konum x = r_s − r', 't (r_s/c)', 0.5), { L, R, U, A } = kenar;
  c.save(); c.beginPath(); c.rect(L, U, w - L - R, h - A - U); c.clip();
  c.fillStyle = RENK.suruklenen; c.globalAlpha = 0.07; c.fillRect(X(0), U, X(1) - X(0), h - A - U); c.globalAlpha = 1;
  const sx = (w - L - R) / (BH.x1 - BH.x0), sy = (h - A - U) / BH.T, nx = Math.max(8, Math.floor((w - L - R) / 46));
  for (let i = 0; i < nx; i++) for (let j = 0; j < 4; j++) {
    const x = BH.x0 + ((i + 0.5) / nx) * (BH.x1 - BH.x0), tt = ((j + 0.5) / 4) * BH.T, rr = 1 - x; if (rr <= 0.03) continue; const v = akisPG(rr);
    koni(c, X(x), Y(tt), v - 1, v + 1, sx, sy, v > 1 ? RENK.suruklenen : RENK.giden);
  }
  c.strokeStyle = RENK.ufuk; c.lineWidth = 2.4; c.beginPath(); c.moveTo(X(0), U); c.lineTo(X(0), h - A); c.stroke();
  c.strokeStyle = RENK.sicrama; c.lineWidth = 3; c.beginPath(); c.moveTo(X(1), U); c.lineTo(X(1), h - A); c.stroke();
  const f = BH.T / Tw;
  if (k.xh !== null) for (const p of d.paketler) {
    const xb = sudanKaraDelige(k, p.x0)!, r0 = 1 - xb; if (r0 <= 0.03) continue;
    const yol = isinYoluPG(r0, p.tur === 'giden' ? 1 : -1, Math.min(t, Tw) * f, 0.01);
    iz(c, yol, X, Y, RENK[p.tur], 2.6); const s = yol[yol.length - 1]; if (s && s.t < BH.T - 0.02) nokta(c, X(s.x), Y(s.t), RENK[p.tur]);
  }
  c.restore();
  c.font = YAZI_HUD; c.textAlign = 'left'; c.fillStyle = RENK.ufuk; c.fillText('ufuk r = r_s', X(0) + 4, U + 11); c.fillStyle = RENK.suruklenen; c.globalAlpha = 0.85; c.fillText('ufkun içi', X(0) + 4, U + 24); c.textAlign = 'right'; c.fillStyle = RENK.sicrama; c.fillText('tekillik r = 0', X(1) - 4, U + 11); c.globalAlpha = 1;
  if (k.xh === null) { c.fillStyle = r.soluk; c.textAlign = 'center'; c.fillText('Suda ufuk yok; kara delik yine de böyle', (w + L) / 2, h - A - 8); }
}

// ------------------------------------------------------------------ 3) Hızlar ve yandan kesit
export function hizGrafik(tuval: HTMLCanvasElement, d: Girdi) {
  const c = tuval.getContext('2d')!, [w, h] = tuvalHazirla(tuval, c), r = renkler(); if (!w) return;
  const { k } = d, { L, R, U } = kenar, ust = h * 0.5, alt0 = h * 0.64, alt1 = h - 26, N = 220;
  const X = (x: number) => L + ((x - KANAL.xa) / (KANAL.xb - KANAL.xa)) * (w - L - R);
  let vmax = 0.8; for (let i = 0; i <= N; i++) { const x = KANAL.xa + (i / N) * (KANAL.xb - KANAL.xa); vmax = Math.max(vmax, k.U(x), k.c(x)); } vmax = Math.ceil(vmax * 5) / 5;
  const V = (v: number) => ust - (v / vmax) * (ust - U);
  c.font = YAZI_HUD; c.lineWidth = 1; c.strokeStyle = r.cizgi; c.fillStyle = r.soluk; c.textAlign = 'right';
  for (let v = 0; v <= vmax + 1e-9; v += 0.5) { c.globalAlpha = 0.35; c.beginPath(); c.moveTo(L, V(v)); c.lineTo(w - R, V(v)); c.stroke(); c.globalAlpha = 1; c.fillText(kes(v, 1), L - 4, V(v) + 4); }
  c.textAlign = 'left'; c.fillText('hız (m/s)', 2, 10);
  // U > c bölgesi
  c.fillStyle = RENK.suruklenen; c.globalAlpha = 0.1; c.beginPath(); let ac = false;
  for (let i = 0; i <= N; i++) { const x = KANAL.xa + (i / N) * (KANAL.xb - KANAL.xa), u = k.U(x), cc = k.c(x); if (u > cc) { if (!ac) { c.moveTo(X(x), V(cc)); ac = true; } c.lineTo(X(x), V(u)); } }
  for (let i = N; i >= 0; i--) { const x = KANAL.xa + (i / N) * (KANAL.xb - KANAL.xa); if (k.U(x) > k.c(x)) c.lineTo(X(x), V(k.c(x))); } c.fill(); c.globalAlpha = 1;
  const egri = (f: (x: number) => number, renk: string, kal: number) => { c.strokeStyle = renk; c.lineWidth = kal; c.beginPath(); for (let i = 0; i <= N; i++) { const x = KANAL.xa + (i / N) * (KANAL.xb - KANAL.xa); i ? c.lineTo(X(x), V(f(x))) : c.moveTo(X(x), V(f(x))); } c.stroke(); };
  egri(k.c, RENK.giden, 2.2); egri(k.U, RENK.kacan, 2.2);
  { // eğri adları sağ uçta, eksen adından uzakta; üstteki eğrinin adı üstüne, alttakinin altına
    const yU = V(k.U(KANAL.xb)), yc = V(k.c(KANAL.xb)), ustte = yc <= yU; c.textAlign = 'right';
    c.fillStyle = RENK.giden; c.fillText('dalga hızı c = √(g h)', X(KANAL.xb) - 4, ustte ? Math.max(10, yc - 7) : yc + 14); c.fillStyle = RENK.kacan; c.fillText('akış hızı U', X(KANAL.xb) - 4, ustte ? Math.min(ust - 3, yU + 14) : Math.max(10, yU - 7)); }
  if (k.xh !== null) { c.strokeStyle = RENK.ufuk; c.lineWidth = 2; c.beginPath(); c.moveTo(X(k.xh), U); c.lineTo(X(k.xh), alt1); c.stroke(); nokta(c, X(k.xh), V(k.c(k.xh)), RENK.ufuk, 4.5); c.fillStyle = RENK.ufuk; c.textAlign = 'left'; c.fillText('U = c', X(k.xh) + 6, U + 11); }
  // Yandan kesit: taban, su, ufuk
  const zmax = Math.max(0.2, k.h0 + 0.02, ...Array.from(k.h, (hh, i) => hh + k.z[i])), Z = (z: number) => alt1 - (z / zmax) * (alt1 - alt0);
  c.fillStyle = '#2b3550'; c.beginPath(); c.moveTo(X(KANAL.xa), alt1); for (let i = 0; i < k.xs.length; i += 4) c.lineTo(X(k.xs[i]), Z(k.z[i])); c.lineTo(X(KANAL.xb), Z(k.z[k.z.length - 1])); c.lineTo(X(KANAL.xb), alt1); c.closePath(); c.fill();
  c.fillStyle = 'rgba(70,160,230,0.45)'; c.beginPath(); for (let i = 0; i < k.xs.length; i += 2) { const x = X(k.xs[i]), y = Z(k.z[i] + k.h[i]); i ? c.lineTo(x, y) : c.moveTo(x, y); } for (let i = k.xs.length - 1; i >= 0; i -= 2) c.lineTo(X(k.xs[i]), Z(k.z[i])); c.closePath(); c.fill();
  c.strokeStyle = '#bfeaff'; c.lineWidth = 1.6; c.beginPath(); for (let i = 0; i < k.xs.length; i += 2) { const x = X(k.xs[i]), y = Z(k.z[i] + k.h[i]); i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke();
  c.fillStyle = r.soluk; c.textAlign = 'left'; c.fillText('yandan kesit (düşey ölçek büyütülmüş)', L + 4, alt0 - 6);
  c.textAlign = 'center'; for (let x = Math.ceil(KANAL.xa); x <= KANAL.xb; x += 1) c.fillText(kes(x, 0), X(x), h - 12); c.textAlign = 'right'; c.fillText('x (m)', w - R, h - 1);
}

// ------------------------------------------------------------------ 4) Dalga boyu ufka yaklaşırken
export function dalgaBoyuGrafik(tuval: HTMLCanvasElement, d: Girdi) {
  const c = tuval.getContext('2d')!, [w, h] = tuvalHazirla(tuval, c), r = renkler(); if (!w) return;
  const { k, a, om, dag } = d, { L, R, U, A } = kenar, lmin = 0.5, lmax = 800, N = 260;
  const X = (x: number) => L + ((x - KANAL.xa) / ((k.xh ?? KANAL.xb) + 0.05 - KANAL.xa)) * (w - L - R), Y = (cm: number) => h - A - ((Math.log10(cm) - Math.log10(lmin)) / (Math.log10(lmax) - Math.log10(lmin))) * (h - A - U);
  c.font = YAZI_HUD; c.lineWidth = 1; c.strokeStyle = r.cizgi; c.fillStyle = r.soluk; c.textAlign = 'right';
  for (const cm of [1, 10, 100]) { c.globalAlpha = 0.35; c.beginPath(); c.moveTo(L, Y(cm)); c.lineTo(w - R, Y(cm)); c.stroke(); c.globalAlpha = 1; c.fillText(String(cm), L - 4, Y(cm) + 4); }
  c.textAlign = 'center'; const xs = k.xh ?? KANAL.xb; for (let x = Math.ceil(KANAL.xa * 2) / 2; x <= xs + 0.05; x += 0.5) c.fillText(kes(Math.abs(x) < 1e-9 ? 0 : x, 1), X(x), h - 20);
  c.textAlign = 'right'; c.fillText('x (m)', w - R, h - 5); c.textAlign = 'left'; c.fillText(`λ (cm),  ω = ${kes(om, 1)} rad/s`, 2, 10);
  const lam = (dal: 'uzun' | 'kisa', dg: boolean) => (x: number) => { const kk = dalgaSayisi(dal, om, a.U(x), a.h(x), dg); return kk === null || kk <= 0 ? null : ((2 * Math.PI) / kk) * 100; };
  const ciz = (f: (x: number) => number | null, renk: string, kal: number, kesik: boolean, x1: number) => {
    c.strokeStyle = renk; c.lineWidth = kal; c.setLineDash(kesik ? [5, 4] : []); c.beginPath(); let yol = false;
    for (let i = 0; i <= N; i++) { const x = KANAL.xa + (i / N) * (x1 - KANAL.xa), v = f(x); if (v === null || v < lmin * 0.9) { yol = false; continue; } const y = Y(Math.min(lmax, Math.max(lmin, v))); yol ? c.lineTo(X(x), y) : c.moveTo(X(x), y); yol = true; } c.stroke(); c.setLineDash([]);
  };
  if (k.xh === null) { c.fillStyle = r.soluk; c.textAlign = 'center'; c.fillText('Ufuk yok: dalga boyu her yerde sonlu', (w + L) / 2, U + 40); return; }
  const xh = k.xh, bos = (x: number) => (x < xh - 1e-6 ? 1 : 0);
  void bos;
  if (dag) {
    ciz(lam('uzun', false), 'rgba(95,227,255,0.45)', 1.6, true, xh - 0.004);
    const xb = d.xb ?? xh; ciz(lam('uzun', true), RENK.kacan, 2.4, false, xb); ciz(lam('kisa', true), RENK.kisa, 2.4, false, xb);
    if (d.xb !== null) { c.strokeStyle = r.soluk; c.setLineDash([2, 4]); c.beginPath(); c.moveTo(X(xb), U); c.lineTo(X(xb), h - A); c.stroke(); c.setLineDash([]); c.fillStyle = r.metin; c.textAlign = 'right'; c.fillText('engelleme noktası', X(xb) - 4, h - A - 6); }
    c.textAlign = 'left'; let gx = L + 6; for (const [ad, renk, kesik] of [['uzun dalga', RENK.kacan, false], ['kısa dalga', RENK.kisa, false], ['dağınımsız', 'rgba(95,227,255,0.6)', true]] as const) { c.strokeStyle = renk; c.lineWidth = 2.4; c.setLineDash(kesik ? [4, 3] : []); c.beginPath(); c.moveTo(gx, U + 22); c.lineTo(gx + 18, U + 22); c.stroke(); c.setLineDash([]); c.fillStyle = renk; c.fillText(ad, gx + 23, U + 26); gx += 23 + ad.length * 6.6 + 18; }
  } else { ciz(lam('uzun', false), RENK.kacan, 2.4, false, xh - 0.004); c.textAlign = 'left'; c.fillStyle = RENK.kacan; c.fillText('λ ufka doğru sıfıra gider', L + 6, U + 26); }
  c.strokeStyle = RENK.ufuk; c.lineWidth = 2; c.beginPath(); c.moveTo(X(xh), U); c.lineTo(X(xh), h - A); c.stroke(); c.fillStyle = RENK.ufuk; c.textAlign = 'right'; c.fillText('ufuk', X(xh) - 4, h - A - 6);
  for (const p of d.paketler) if (p.P.durum === 'yasiyor' && (p.P.dal === 'uzun' || p.P.dal === 'kisa') && p.P.k !== 0) { const cm = (2 * Math.PI) / Math.abs(p.P.k) * 100; nokta(c, X(p.P.x), Y(Math.min(lmax, Math.max(lmin, cm))), p.P.dal === 'kisa' ? RENK.kisa : RENK.kacan, 4.5); }
  void G; void dalgaHizi; void enBuyukKarsi;
}
