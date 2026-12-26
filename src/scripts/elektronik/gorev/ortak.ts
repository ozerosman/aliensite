// Parça sayfalarının ortak iskeleti (v0.54.0): tuval, renkler, iz grafiği, arayüz düğmeleri, ses.
// Fizik burada değil: <parca>-fizik.ts (testli, DOM'suz). Burası yalnızca çizim ve etkileşim.
import { donguKur, type Dongu } from '../../sim/dongu.js';

export interface Tuval { cv: HTMLCanvasElement; c: CanvasRenderingContext2D; w: number; h: number }

/** Tuvali kaplar kutusuna oturtur; boyut değişince (tam ekran dahil) kendini yeniler. */
export function tuvalKur(cv: HTMLCanvasElement, yenidenBoyut?: () => void): Tuval {
  const t: Tuval = { cv, c: cv.getContext('2d')!, w: 1, h: 1 };
  // Yakınlaşma katlarında yerel birimler küçük: yazı tipi boyutu 0,01 px gibi çıkıyor ve Chrome bunu çizmiyor
  // (ya da noktaya indiriyor). Boyut 1 px'in altındaysa bağlamı ölçekleyip yazıyı normal boyutla çiz.
  const asil = t.c.fillText.bind(t.c);
  t.c.fillText = (s: string, x: number, y: number, m?: number) => {
    const e = /([\d.]+(?:e-?\d+)?)px\s+(.*)$/.exec(t.c.font);
    const boy = e ? parseFloat(e[1]) : NaN;
    if (!(boy < 1) || !e) { asil(s, x, y, m); return; }
    const S = t.c.getTransform().a, ad = e[2];
    t.c.save(); t.c.translate(x, y); t.c.scale(1 / S, 1 / S); t.c.font = `${boy * S}px ${ad}`; asil(s, 0, 0); t.c.restore();
  };
  const ayarla = () => {
    const d = Math.min(2, window.devicePixelRatio || 1), r = cv.getBoundingClientRect();
    t.w = Math.max(1, r.width); t.h = Math.max(1, r.height);
    cv.width = Math.round(t.w * d); cv.height = Math.round(t.h * d);
    t.c.setTransform(d, 0, 0, d, 0, 0);
    yenidenBoyut?.();
  };
  new ResizeObserver(ayarla).observe(cv);
  ayarla();
  return t;
}

export interface Renkler { x: string; y: string; z: string; sonuc: string; kisit: string; vurgu: string; metin: string; soluk: string; cizgi: string; zemin: string; gradyan: string }
/** CSS değişkenlerini tuvalin anlayacağı düz renge çevirir (var(--a, var(--b)) zincirleri dahil). */
export function renkleriOku(kok: HTMLElement): Renkler {
  const p = document.createElement('span');
  p.style.display = 'none';
  kok.appendChild(p);
  const o = (d: string) => { p.style.color = ''; p.style.color = `var(${d})`; return getComputedStyle(p).color; };
  const r = { x: o('--r-x'), y: o('--r-y'), z: o('--r-z'), sonuc: o('--r-sonuc'), kisit: o('--r-kisit'), vurgu: o('--vurgu'), metin: o('--metin'), soluk: o('--soluk'), cizgi: o('--cizgi'), zemin: o('--zemin'), gradyan: o('--r-gradyan') };
  p.remove();
  return r;
}

export const MONO = '12px "JetBrains Mono Variable", ui-monospace, monospace';
export const virgul = (x: number, n = 1) => x.toFixed(n).replace('.', ',').replace('-', '−');

export interface Seri { ad: string; renk: string; t: number[]; v: number[]; kalin?: number; kesik?: boolean; soluk?: boolean }
export interface IzAyar { x: number; y: number; w: number; h: number; t0: number; t1: number; v0: number; v1: number; birim: string; baslik: string; basamak?: number; cizgiler?: { v: number; ad: string; renk: string }[] }

/** Zaman–değer grafiği: eksenler, birimler, seri adları. Serilerin t ve v dizileri eş uzunluklu. */
export function izCiz(c: CanvasRenderingContext2D, R: Renkler, a: IzAyar, seriler: Seri[]) {
  const { x, y, w, h } = a;
  const py = (v: number) => y + h - ((v - a.v0) / (a.v1 - a.v0)) * h, px = (t: number) => x + ((t - a.t0) / (a.t1 - a.t0)) * w;
  c.save();
  c.font = MONO; c.lineJoin = 'round';
  c.fillStyle = 'rgba(8,12,24,.55)'; c.fillRect(x, y, w, h);
  c.strokeStyle = R.cizgi; c.lineWidth = 1; c.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  c.fillStyle = R.soluk; c.textAlign = 'left'; c.textBaseline = 'bottom';
  c.fillText(a.baslik, x + 6, y - 4);
  // yatay ızgara: 4 aralık
  c.textBaseline = 'middle'; c.textAlign = 'right';
  const n = a.basamak ?? 4;
  for (let i = 0; i <= n; i++) {
    const v = a.v0 + ((a.v1 - a.v0) * i) / n, yy = py(v);
    c.strokeStyle = i === 0 || i === n ? 'transparent' : 'rgba(150,170,200,.14)';
    c.beginPath(); c.moveTo(x, yy); c.lineTo(x + w, yy); c.stroke();
    c.fillStyle = R.soluk; c.fillText(virgul(v, Math.abs(a.v1 - a.v0) < 3 ? 2 : Math.abs(a.v1 - a.v0) < 30 ? 1 : 0), x - 5, yy);
  }
  c.textAlign = 'left'; c.fillText(a.birim, x + w + 6, y + 4);
  for (const l of a.cizgiler ?? []) {
    const yy = py(l.v); if (yy < y || yy > y + h) continue;
    c.strokeStyle = l.renk; c.setLineDash([5, 4]); c.beginPath(); c.moveTo(x, yy); c.lineTo(x + w, yy); c.stroke(); c.setLineDash([]);
    c.fillStyle = l.renk; c.textAlign = 'right'; c.textBaseline = 'bottom'; c.fillText(l.ad, x + w - 4, yy - 2);
  }
  c.beginPath(); c.rect(x, y, w, h); c.clip();
  for (const s of seriler) {
    if (s.t.length < 2) continue;
    c.strokeStyle = s.renk; c.lineWidth = s.kalin ?? 2; c.globalAlpha = s.soluk ? 0.45 : 1; c.setLineDash(s.kesik ? [6, 4] : []);
    c.beginPath();
    let basladi = false;
    for (let i = 0; i < s.t.length; i++) {
      if (s.t[i] < a.t0 - 1e-9) continue;
      const X = px(s.t[i]), Y = py(s.v[i]);
      basladi ? c.lineTo(X, Y) : (c.moveTo(X, Y), (basladi = true));
    }
    c.stroke();
  }
  c.restore();
}

/** Seri adlarını grafiğin sağ üstüne dizer. */
export function lejant(c: CanvasRenderingContext2D, x: number, y: number, ogeler: { ad: string; renk: string; kesik?: boolean }[]) {
  c.save(); c.font = MONO; c.textAlign = 'right'; c.textBaseline = 'middle';
  let X = x;
  for (const o of ogeler.slice().reverse()) {
    const w = c.measureText(o.ad).width;
    c.fillStyle = o.renk; c.fillText(o.ad, X, y);
    c.strokeStyle = o.renk; c.lineWidth = 2; c.setLineDash(o.kesik ? [4, 3] : []); c.beginPath(); c.moveTo(X - w - 24, y); c.lineTo(X - w - 6, y); c.stroke();
    X -= w + 38;
  }
  c.restore();
}

// ---- arayüz parçaları (düğme, kaydırıcı, sonuç satırı) ----
export interface Arayuz {
  kok: HTMLElement;
  tuval(): HTMLCanvasElement;
  dugme(ad: string, tikla: (b: HTMLButtonElement) => void, anahtar?: boolean): HTMLButtonElement;
  kaydirici(ad: string, min: number, max: number, adim: number, deger: number, yaz: (v: number) => string, degisince: (v: number) => void): { ayarla(v: number): void; deger(): number };
  sonuc(ad: string): { yaz(s: string, ton?: string): void; el: HTMLElement };
  not(): HTMLElement;
  satir(): HTMLElement;
}

export function arayuzKur(kok: HTMLElement): Arayuz {
  kok.textContent = '';
  const sahne = document.createElement('div'); sahne.className = 'ps-sahne';
  const cv = document.createElement('canvas'); cv.setAttribute('role', 'img'); cv.tabIndex = 0; sahne.appendChild(cv);
  const koc = document.createElement('p'); koc.className = 'ps-koc'; koc.setAttribute('aria-live', 'polite');
  const kontrol = document.createElement('div'); kontrol.className = 'ps-kontrol';
  const sonuclar = document.createElement('div'); sonuclar.className = 'ps-sonuclar';
  const not = document.createElement('p'); not.className = 'ps-not';
  kok.append(sahne, kontrol, sonuclar, not);
  void koc;
  const A: Arayuz = {
    kok,
    tuval: () => cv,
    satir() { const s = document.createElement('div'); s.className = 'ps-satir'; kontrol.appendChild(s); return s; },
    dugme(ad, tikla, anahtar) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'dugme'; b.textContent = ad;
      if (anahtar) b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', () => tikla(b)); kontrol.appendChild(b); return b;
    },
    kaydirici(ad, min, max, adim, deger, yaz, degisince) {
      const l = document.createElement('label'); l.className = 'ps-kay';
      const s = document.createElement('span'); s.textContent = ad;
      const i = document.createElement('input'); i.type = 'range'; i.min = String(min); i.max = String(max); i.step = String(adim); i.value = String(deger);
      i.setAttribute('aria-label', ad);
      const o = document.createElement('output'); o.textContent = yaz(deger);
      i.addEventListener('input', () => { const v = +i.value; o.textContent = yaz(v); degisince(v); });
      l.append(s, i, o); kontrol.appendChild(l);
      return { ayarla(v) { i.value = String(v); o.textContent = yaz(+i.value); }, deger: () => +i.value };
    },
    sonuc(ad) {
      const d = document.createElement('div'); d.className = 'ps-sonuc';
      const k = document.createElement('small'); k.textContent = ad; const b = document.createElement('b'); b.textContent = '–';
      d.append(k, b); sonuclar.appendChild(d);
      return { el: b, yaz(s, ton) { b.textContent = s; if (ton) b.dataset.ton = ton; else delete b.dataset.ton; } };
    },
    not: () => not,
  };
  return A;
}

// ---- ses: yalnızca fizik üretiyorsa, varsayılan kapalı ----
export interface Ses { acik: boolean; ac(): void; kapat(): void; ton(f: number, genlik: number): void; tik(): void; /** Tek periyotluk gerçek dalga biçimini çalar (ilk 40 harmonik). */ dalga(birPeriyot: number[], f: number, genlik: number): void }
export function sesKur(): Ses {
  let ctx: AudioContext | null = null, osc: OscillatorNode | null = null, kz: GainNode | null = null;
  const s: Ses = {
    acik: false,
    ac() {
      ctx ??= new AudioContext();
      void ctx.resume();
      kz = ctx.createGain(); kz.gain.value = 0; kz.connect(ctx.destination);
      osc = ctx.createOscillator(); osc.type = 'square'; osc.frequency.value = 440; osc.connect(kz); osc.start();
      s.acik = true;
    },
    kapat() { try { osc?.stop(); } catch { /* zaten durmuş */ } osc = null; kz?.disconnect(); kz = null; s.acik = false; },
    ton(f, g) {
      if (!ctx || !osc || !kz) return;
      osc.frequency.setTargetAtTime(Math.min(Math.max(f, 20), 12000), ctx.currentTime, 0.01);
      kz.gain.setTargetAtTime(Math.min(0.06, g * 0.06), ctx.currentTime, 0.01);
    },
    dalga(v, f, g) {
      if (!ctx || !osc || !kz) return;
      const n = v.length, H = 40, re = new Float32Array(H + 1), im = new Float32Array(H + 1);
      for (let h = 1; h <= H; h++) { let a = 0, b = 0; for (let i = 0; i < n; i++) { const w = (2 * Math.PI * h * i) / n; a += v[i] * Math.cos(w); b += v[i] * Math.sin(w); } re[h] = (2 * a) / n; im[h] = (2 * b) / n; }
      osc.setPeriodicWave(ctx.createPeriodicWave(re, im));
      osc.frequency.setTargetAtTime(Math.min(Math.max(f, 20), 12000), ctx.currentTime, 0.01);
      kz.gain.setTargetAtTime(Math.min(0.2, g), ctx.currentTime, 0.01);
    },
    tik() {
      if (!ctx || !s.acik) return;
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'square'; o.frequency.value = 900;
      g.gain.setValueAtTime(0.05, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.04);
      o.connect(g); g.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.05);
    },
  };
  return s;
}

export { donguKur };
export type { Dongu };

/** Kullanıcı azaltılmış hareket istiyorsa true: kendiliğinden başlayan koşular ve yumuşak geçişler kapanır. */
export const azHareket = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
