// ROKET GRAFİKLERİ (2B tuval). Her çizim bir fiziksel büyüklüğü gösterir; renkler paletten ve renk sözlüğünden gelir.
import { Eksen, tuvalHazirla, renkler, YAZI_HUD } from '../sim/grafik';
import { sozlukRengi } from '../gorsel/renkler';
import type { Iz } from './sim.ts';
import type { BolgeNokta } from './kurtarilamaz.ts';

const R2D = 180 / Math.PI;

function serit(c: CanvasRenderingContext2D, ex: Eksen, xs: number[], ys: number[], renk: string, { kalin = 1.6, nokta = false, kesikli = false, alfa = 1, bas = 0 } = {}) {
  c.save();
  c.strokeStyle = renk;
  c.fillStyle = renk;
  c.lineWidth = kalin;
  c.globalAlpha = alfa;
  if (kesikli) c.setLineDash([5, 4]);
  c.beginPath();
  let kalem = false;
  for (let i = bas; i < xs.length; i++) {
    const y = ys[i];
    if (!Number.isFinite(y)) {
      kalem = false;
      continue;
    }
    const px = ex.px(xs[i]);
    const py = ex.py(y);
    if (nokta) {
      c.fillRect(px - 1.2, py - 1.2, 2.4, 2.4);
      continue;
    }
    kalem ? c.lineTo(px, py) : c.moveTo(px, py);
    kalem = true;
  }
  if (!nokta) c.stroke();
  c.restore();
}

function bant(c: CanvasRenderingContext2D, ex: Eksen, xs: number[], orta: number[], sig: number[], k: number, renk: string, kayma: number[] | null = null) {
  c.save();
  c.fillStyle = renk;
  c.globalAlpha = 0.18;
  c.beginPath();
  const n = xs.length;
  if (n < 2) return c.restore();
  for (let i = 0; i < n; i++) c.lineTo(ex.px(xs[i]), ex.py(orta[i] + k * sig[i] - (kayma ? kayma[i] : 0)));
  for (let i = n - 1; i >= 0; i--) c.lineTo(ex.px(xs[i]), ex.py(orta[i] - k * sig[i] - (kayma ? kayma[i] : 0)));
  c.closePath();
  c.fill();
  c.restore();
}

function ad(c: CanvasRenderingContext2D, ex: Eksen, metin: string, renk: string, i: number) {
  c.save();
  c.font = YAZI_HUD;
  c.fillStyle = renk;
  c.textAlign = 'right';
  c.fillText(metin, ex.sag - 4, ex.ust + 11 + i * 13);
  c.restore();
}

export interface PencereAyar {
  /** true ise yalnız son birkaç metre ve saniye gösterilir. */
  yakin: boolean;
}

/** Gerçek, ölçülen ve tahmin edilen yükseklik: tek grafik. */
export function yukseklikGrafigi(cv: HTMLCanvasElement, iz: Iz, yakin: boolean, lazerAcilis: number) {
  const c = cv.getContext('2d')!;
  const [w, h] = tuvalHazirla(cv, c);
  const r = renkler(cv);
  const n = iz.t.length;
  const tSon = n ? iz.t[n - 1] : 0;
  const t0 = yakin ? Math.max(0, tSon - 5) : 0;
  const t1 = yakin ? Math.max(5, tSon) : Math.max(25, tSon * 1.05);
  const hMax = yakin ? 12 : Math.max(20, ...(n ? [iz.h[0] * 1.05] : [160]));
  const ex = new Eksen({ x: [t0, t1], y: [yakin ? -0.5 : -2, hMax], bosluk: [10, 10, 22, 38] }).boyut(w, h);
  ex.ciz(c, r, { xAd: 's' });
  if (lazerAcilis >= 0 && lazerAcilis >= t0) {
    c.save();
    c.strokeStyle = sozlukRengi('aki');
    c.setLineDash([3, 4]);
    c.beginPath();
    c.moveTo(ex.px(lazerAcilis), ex.ust);
    c.lineTo(ex.px(lazerAcilis), ex.alt);
    c.stroke();
    c.restore();
  }
  bant(c, ex, iz.t, iz.hHat, iz.sH, 2, sozlukRengi('secili'));
  serit(c, ex, iz.t, iz.hBaro, r.soluk, { nokta: true });
  serit(c, ex, iz.t, iz.hLazer, sozlukRengi('aki'), { nokta: true });
  serit(c, ex, iz.t, iz.h, r.metin, { kalin: 2 });
  serit(c, ex, iz.t, iz.hHat, sozlukRengi('secili'), { kalin: 1.6, kesikli: true });
  ad(c, ex, '— gerçek', r.metin, 0);
  ad(c, ex, '- - tahmin ±2σ', sozlukRengi('secili'), 1);
  ad(c, ex, '· barometre', r.soluk, 2);
  ad(c, ex, '· lazer', sozlukRengi('aki'), 3);
}

/** Yükseklik hatası: ölçülen − gerçek ve tahmin − gerçek (±2σ bandıyla). Lazer devreye girince tahminin toparlanması burada görünür. */
export function hataGrafigi(cv: HTMLCanvasElement, iz: Iz, lazerAcilis: number) {
  const c = cv.getContext('2d')!;
  const [w, h] = tuvalHazirla(cv, c);
  const r = renkler(cv);
  const n = iz.t.length;
  const tSon = n ? iz.t[n - 1] : 0;
  const ex = new Eksen({ x: [0, Math.max(25, tSon * 1.05)], y: [-1.6, 1.6], bosluk: [10, 10, 22, 38] }).boyut(w, h);
  ex.ciz(c, r, { xAd: 's' });
  const hataBaro = iz.hBaro.map((v, i) => v - iz.h[i]);
  const hataTah = iz.hHat.map((v, i) => v - iz.h[i]);
  bant(c, ex, iz.t, hataTah, iz.sH, 2, sozlukRengi('secili'));
  serit(c, ex, iz.t, hataBaro, r.soluk, { nokta: true });
  serit(c, ex, iz.t, hataTah, sozlukRengi('secili'), { kalin: 1.8 });
  if (lazerAcilis >= 0) {
    c.save();
    c.strokeStyle = sozlukRengi('aki');
    c.setLineDash([3, 4]);
    c.beginPath();
    c.moveTo(ex.px(lazerAcilis), ex.ust);
    c.lineTo(ex.px(lazerAcilis), ex.alt);
    c.stroke();
    c.fillStyle = sozlukRengi('aki');
    c.font = YAZI_HUD;
    c.textAlign = 'left';
    c.fillText('lazer devrede', ex.px(lazerAcilis) + 4, ex.alt - 5);
    c.restore();
  }
  ad(c, ex, '· barometre − gerçek', r.soluk, 0);
  ad(c, ex, '— tahmin − gerçek ±2σ', sozlukRengi('secili'), 1);
}

/** Faz düzlemi: yatay aşağı hız, düşey yükseklik. Kurtarılamaz bölge = sayısal eğrinin altı. */
export function bolgeGrafigi(cv: HTMLCanvasElement, egri: BolgeNokta[], iz: Iz, v: number, h: number, yakitV: number, vMax: number) {
  const c = cv.getContext('2d')!;
  const [w, hh] = tuvalHazirla(cv, c);
  const r = renkler(cv);
  const hMax = Math.max(20, ...egri.map((e) => (Number.isFinite(e.sayisal) ? e.sayisal : 0)).concat([iz.h[0] ?? 0, h]));
  const ex = new Eksen({ x: [0, vMax], y: [0, hMax * 1.06], bosluk: [10, 10, 22, 38] }).boyut(w, hh);
  ex.ciz(c, r, { xAd: 'aşağı hız m/s', yAd: 'm' });
  const kisit = sozlukRengi('kisit');
  // bölge: sayısal eğrinin altı
  c.save();
  c.fillStyle = kisit;
  c.globalAlpha = 0.22;
  c.beginPath();
  c.moveTo(ex.px(0), ex.py(0));
  for (const e of egri) c.lineTo(ex.px(e.v), ex.py(Number.isFinite(e.sayisal) ? e.sayisal : ex.y[1]));
  c.lineTo(ex.px(egri[egri.length - 1].v), ex.py(0));
  c.closePath();
  c.fill();
  c.restore();
  const xs = egri.map((e) => e.v);
  serit(c, ex, xs, egri.map((e) => (Number.isFinite(e.sayisal) ? e.sayisal : NaN)), kisit, { kalin: 2.2 });
  serit(c, ex, xs, egri.map((e) => (Number.isFinite(e.basit) ? e.basit : NaN)), kisit, { kalin: 1.4, kesikli: true });
  // yakıt sınırı: bu hızın sağında yakıt yetmez
  if (yakitV < vMax) {
    c.save();
    c.strokeStyle = r.soluk;
    c.setLineDash([2, 4]);
    c.beginPath();
    c.moveTo(ex.px(yakitV), ex.ust);
    c.lineTo(ex.px(yakitV), ex.alt);
    c.stroke();
    c.restore();
  }
  // uçuşun şimdiye kadarki yolu (aşağı hız, yükseklik) ve şimdiki nokta
  serit(c, ex, iz.v.map((x) => -x), iz.h, r.metin, { kalin: 1.2, alfa: 0.7 });
  // serit x'i dizi olarak alır; burada x = hız, y = yükseklik
  ex.nokta(c, Math.max(-v, 0), h, sozlukRengi('sonuc'), 5);
  ad(c, ex, '— sayısal (kütle, gecikme dahil)', kisit, 0);
  ad(c, ex, '- - v²/(2a), a = T/m − g sabit', kisit, 1);
  ad(c, ex, '● şimdi', sozlukRengi('sonuc'), 2);
}

export interface KarsilastirmaSeri {
  ad: string;
  renk: string;
  kesikli?: boolean;
  iz: Iz;
}
export type Kanal = 'h' | 'x' | 'th' | 'v';

export function karsilastirmaGrafigi(cv: HTMLCanvasElement, seriler: KarsilastirmaSeri[], kanal: Kanal) {
  const c = cv.getContext('2d')!;
  const [w, h] = tuvalHazirla(cv, c);
  const r = renkler(cv);
  const tMax = Math.max(25, ...seriler.map((s) => s.iz.t[s.iz.t.length - 1] ?? 0)) * 1.03;
  const al = (s: KarsilastirmaSeri) => (kanal === 'th' ? s.iz.th.map((v) => v * R2D) : s.iz[kanal]);
  let lo = 0;
  let hi = 1;
  for (const s of seriler) for (const v of al(s)) if (Number.isFinite(v)) (lo = Math.min(lo, v)), (hi = Math.max(hi, v));
  if (kanal === 'th') (lo = Math.max(Math.min(lo, -6), -45)), (hi = Math.min(Math.max(hi, 6), 45));
  const pay = (hi - lo) * 0.06 || 1;
  const ex = new Eksen({ x: [0, tMax], y: [lo - pay, hi + pay], bosluk: [10, 10, 22, 38] }).boyut(w, h);
  ex.ciz(c, r, { xAd: 's' });
  c.save();
  c.beginPath();
  c.rect(ex.sol, ex.ust, ex.sag - ex.sol, ex.alt - ex.ust);
  c.clip(); // eğim ±45° dışına taşarsa (devrilme) çizgi kırpılır
  seriler.forEach((s) => serit(c, ex, s.iz.t, al(s), s.renk, { kalin: 1.8, kesikli: s.kesikli }));
  c.restore();
  seriler.forEach((s, i) => ad(c, ex, `${s.kesikli ? '- -' : '—'} ${s.ad}`, s.renk, i));
  if (kanal === 'th' && seriler.some((s) => al(s).some((v) => Math.abs(v) > 45))) ad(c, ex, '±45° dışı kırpıldı', r.soluk, seriler.length);
}

/** Eğim: gerçek ve tahmin (derece), gimbal komutu (kesikli). */
export function tutumGrafigi(cv: HTMLCanvasElement, iz: Iz) {
  const c = cv.getContext('2d')!;
  const [w, h] = tuvalHazirla(cv, c);
  const r = renkler(cv);
  const n = iz.t.length;
  const tSon = n ? iz.t[n - 1] : 0;
  const deg = (a: number[]) => a.map((v) => v * R2D);
  const ex = new Eksen({ x: [Math.max(0, tSon - 12), Math.max(12, tSon)], y: [-20, 20], bosluk: [10, 10, 22, 38] }).boyut(w, h);
  ex.ciz(c, r, { xAd: 's' });
  serit(c, ex, iz.t, deg(iz.th), r.metin, { kalin: 2 });
  serit(c, ex, iz.t, deg(iz.thHat), sozlukRengi('secili'), { kalin: 1.4, kesikli: true });
  serit(c, ex, iz.t, deg(iz.delta), sozlukRengi('gradyan'), { kalin: 1.2 });
  ad(c, ex, '— eğim θ (°)', r.metin, 0);
  ad(c, ex, '- - tahmin', sozlukRengi('secili'), 1);
  ad(c, ex, '— gimbal δ (°)', sozlukRengi('gradyan'), 2);
}
