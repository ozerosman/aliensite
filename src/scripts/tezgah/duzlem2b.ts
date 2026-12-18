// Eşit ölçekli 2B düzlem: karmaşık düzlem ve seriler araçları için. Fonksiyon çizicinin ekseninden
// farkı: x ve y'de bir birim aynı piksel (çember çember, kare kare görünsün; açılar doğru olsun).
//
// Görünüm merkez (cx, cy) ve ölçekle (s: bir CSS pikseli kaç birim) tutulur. Sürükleyince kayar,
// tekerlekle imlece doğru yakınlaşır, iki parmakla sıkıştırılır. Tutamaklar (sürüklenen noktalar)
// ve kalem (serbest çizim) aracın verdiği geri çağırmalarla.
import { tuvalHazirla, guzelAdim, YAZI_HUD, type Renkler } from '../sim/grafik';
import type { K } from '../mat/karmasik';

export interface Gor {
  cx: number;
  cy: number;
  /** bir CSS pikseli kaç birim */
  s: number;
}

export interface Tutamak {
  ad: string;
  px: number;
  py: number;
}

export interface EtkilesimAyar {
  /** O karede çizilen tutamaklar */
  tutamaklar(): Tutamak[];
  /** Tutamak sürüklendi: yeni konum (veri) */
  tasi?(ad: string, z: K, birakildi: boolean): void;
  /** Kalem açıksa sürükleme çizer */
  kalem?(): boolean;
  ciz?(z: K, tur: 'bas' | 'devam' | 'bitir'): void;
  /** Görünüm değişti (kaydırma/yakınlaştırma) */
  degisti(elle: boolean): void;
  /** İmleç hareketi (null: dışarı çıktı) */
  imlec?(z: K | null, px: number, py: number): void;
}

export class Duzlem {
  tuval: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  gor: Gor;
  w = 0;
  h = 0;
  constructor(tuval: HTMLCanvasElement, gor: Gor) {
    this.tuval = tuval;
    this.ctx = tuval.getContext('2d')!;
    this.gor = gor;
  }
  hazirla() {
    [this.w, this.h] = tuvalHazirla(this.tuval, this.ctx);
    return this.w > 0;
  }
  px(x: number) {
    return this.w / 2 + (x - this.gor.cx) / this.gor.s;
  }
  py(y: number) {
    return this.h / 2 - (y - this.gor.cy) / this.gor.s;
  }
  veri(px: number, py: number): K {
    return { re: this.gor.cx + (px - this.w / 2) * this.gor.s, im: this.gor.cy - (py - this.h / 2) * this.gor.s };
  }
  /** Görünen bölge */
  get bolge() {
    const { cx, cy, s } = this.gor;
    return { x0: cx - (this.w / 2) * s, x1: cx + (this.w / 2) * s, y0: cy - (this.h / 2) * s, y1: cy + (this.h / 2) * s };
  }
  /** Bir kutuyu (veri) sığdır */
  sigdir(b: { x0: number; x1: number; y0: number; y1: number }, w = this.w || this.tuval.clientWidth, h = this.h || this.tuval.clientHeight) {
    if (!(w > 0 && h > 0)) return;
    this.gor = { cx: (b.x0 + b.x1) / 2, cy: (b.y0 + b.y1) / 2, s: Math.max((b.x1 - b.x0) / w, (b.y1 - b.y0) / h) };
  }

  /** Izgara, eksenler, kenarlarda sayılar. `adlar` eksen adları; `sonek` düşey eksendeki sayıların sonu (karmaşık düzlemde 'i', gerçek düzlemde ''). */
  eksen(R: Renkler, adlar: [string, string] = ['Re', 'Im'], izgara = true, sonek = 'i') {
    const c = this.ctx;
    const b = this.bolge;
    const adim = guzelAdim(Math.max(b.x1 - b.x0, b.y1 - b.y0), 7);
    const yaz = (v: number) => String(+v.toFixed(Math.max(0, -Math.floor(Math.log10(adim))))).replace('-', '−');
    c.save();
    c.lineWidth = 1;
    c.font = YAZI_HUD;
    if (izgara) {
      c.strokeStyle = R.cizgi;
      c.globalAlpha = 0.45;
      c.beginPath();
      for (let x = Math.ceil(b.x0 / adim) * adim; x <= b.x1; x += adim) {
        const p = Math.round(this.px(x)) + 0.5;
        c.moveTo(p, 0);
        c.lineTo(p, this.h);
      }
      for (let y = Math.ceil(b.y0 / adim) * adim; y <= b.y1; y += adim) {
        const p = Math.round(this.py(y)) + 0.5;
        c.moveTo(0, p);
        c.lineTo(this.w, p);
      }
      c.stroke();
      c.globalAlpha = 1;
    }
    // Eksenler (görünüyorsa), değilse kenarda
    const ex = Math.round(Math.min(this.w - 1, Math.max(0, this.px(0)))) + 0.5;
    const ey = Math.round(Math.min(this.h - 1, Math.max(0, this.py(0)))) + 0.5;
    c.strokeStyle = R.soluk;
    c.globalAlpha = 0.85;
    c.beginPath();
    c.moveTo(0, ey);
    c.lineTo(this.w, ey);
    c.moveTo(ex, 0);
    c.lineTo(ex, this.h);
    c.stroke();
    c.globalAlpha = 1;
    c.fillStyle = R.soluk;
    const ty = ey > this.h - 18 ? ey - 5 : ey + 13;
    c.textAlign = 'center';
    for (let x = Math.ceil(b.x0 / adim) * adim; x <= b.x1; x += adim) {
      if (Math.abs(x) < adim / 2) continue;
      const p = this.px(x);
      if (p < 14 || p > this.w - 14) continue;
      c.fillText(yaz(x), p, ty);
    }
    const sag = ex < 34;
    c.textAlign = sag ? 'left' : 'right';
    for (let y = Math.ceil(b.y0 / adim) * adim; y <= b.y1; y += adim) {
      if (Math.abs(y) < adim / 2) continue;
      const p = this.py(y);
      if (p < 10 || p > this.h - 10) continue;
      c.fillText(yaz(y) + sonek, sag ? ex + 5 : ex - 5, p + 4);
    }
    c.textAlign = 'right';
    c.fillText(adlar[0], this.w - 6, ey - 6);
    c.textAlign = 'left';
    c.fillText(adlar[1], ex + 6, 12);
    c.restore();
  }

  /** Çizgi parçaları [[x, y, x, y…], …] (veri) */
  cizgiler(parcalar: number[][], renk: string, kalinlik = 1.6, alfa = 1, kesik: number[] = []) {
    const c = this.ctx;
    c.save();
    c.strokeStyle = renk;
    c.lineWidth = kalinlik;
    c.globalAlpha = alfa;
    c.lineJoin = 'round';
    c.setLineDash(kesik);
    c.beginPath();
    const sinir = 1e5;
    for (const p of parcalar) {
      let kalem = false;
      for (let i = 0; i < p.length; i += 2) {
        const x = this.px(p[i]);
        const y = this.py(p[i + 1]);
        if (!(Math.abs(x) < sinir && Math.abs(y) < sinir)) {
          kalem = false;
          continue;
        }
        if (kalem) c.lineTo(x, y);
        else c.moveTo(x, y);
        kalem = true;
      }
    }
    c.stroke();
    c.restore();
  }
  ok(a: K, b: K, renk: string, kalinlik = 2.2, kesik: number[] = [], alfa = 1) {
    const c = this.ctx;
    const x0 = this.px(a.re);
    const y0 = this.py(a.im);
    const x1 = this.px(b.re);
    const y1 = this.py(b.im);
    const L = Math.hypot(x1 - x0, y1 - y0);
    c.save();
    c.strokeStyle = renk;
    c.fillStyle = renk;
    c.globalAlpha = alfa;
    c.lineWidth = kalinlik;
    c.setLineDash(kesik);
    c.beginPath();
    c.moveTo(x0, y0);
    c.lineTo(x1, y1);
    c.stroke();
    if (L > 4) {
      const u = (x1 - x0) / L;
      const v = (y1 - y0) / L;
      const s = Math.min(10, L * 0.4);
      c.setLineDash([]);
      c.beginPath();
      c.moveTo(x1, y1);
      c.lineTo(x1 - u * s - v * s * 0.45, y1 - v * s + u * s * 0.45);
      c.lineTo(x1 - u * s + v * s * 0.45, y1 - v * s - u * s * 0.45);
      c.closePath();
      c.fill();
    }
    c.restore();
  }
  nokta(z: K, renk: string, r = 4.5, bos = false, zemin = '#000') {
    if (!Number.isFinite(z.re) || !Number.isFinite(z.im)) return;
    const c = this.ctx;
    c.beginPath();
    c.arc(this.px(z.re), this.py(z.im), r, 0, Math.PI * 2);
    if (bos) {
      c.fillStyle = zemin;
      c.fill();
      c.lineWidth = 2;
      c.strokeStyle = renk;
      c.stroke();
    } else {
      c.fillStyle = renk;
      c.fill();
    }
  }
  cember(m: K, r: number, renk: string, kalinlik = 1.2, kesik: number[] = [], alfa = 1) {
    const c = this.ctx;
    c.save();
    c.strokeStyle = renk;
    c.lineWidth = kalinlik;
    c.globalAlpha = alfa;
    c.setLineDash(kesik);
    c.beginPath();
    c.arc(this.px(m.re), this.py(m.im), r / this.gor.s, 0, Math.PI * 2);
    c.stroke();
    c.restore();
  }
  /** Merkezde, a1'den a2'ye (radyan, saat yönünün tersine) yay; r piksel */
  yay(m: K, rPx: number, a1: number, a2: number, renk: string, kalinlik = 1.8) {
    const c = this.ctx;
    c.save();
    c.strokeStyle = renk;
    c.lineWidth = kalinlik;
    c.beginPath();
    c.arc(this.px(m.re), this.py(m.im), rPx, -a1, -a2, a2 > a1);
    c.stroke();
    c.restore();
  }
  etiket(metin: string, px: number, py: number, renk: string, zemin: string, hiza: CanvasTextAlign = 'left') {
    const c = this.ctx;
    c.save();
    c.font = YAZI_HUD;
    c.textAlign = hiza;
    c.lineWidth = 3;
    c.strokeStyle = zemin;
    c.strokeText(metin, px, py);
    c.fillStyle = renk;
    c.fillText(metin, px, py);
    c.restore();
  }

  /** Sürükle, yakınlaştır, sıkıştır, tutamak ve kalem. */
  etkilesim(a: EtkilesimAyar) {
    const t = this.tuval;
    type S =
      | { tur: 'kaydir'; px: number; py: number; gor: Gor }
      | { tur: 'tutamak'; ad: string }
      | { tur: 'kalem' }
      | { tur: 'sikistir'; d0: number; m: K; gor: Gor };
    let s: S | null = null;
    const isaret = new Map<number, { px: number; py: number }>();
    const yerel = (e: PointerEvent | WheelEvent) => {
      const r = t.getBoundingClientRect();
      return { px: e.clientX - r.left, py: e.clientY - r.top };
    };
    const tutamakBul = (px: number, py: number) => {
      let en: Tutamak | null = null;
      let d0 = 14;
      for (const h of a.tutamaklar()) {
        const d = Math.hypot(h.px - px, h.py - py);
        if (d < d0) [d0, en] = [d, h];
      }
      return en;
    };
    t.addEventListener('pointerdown', (e) => {
      const p = yerel(e);
      isaret.set(e.pointerId, p);
      t.setPointerCapture(e.pointerId);
      if (isaret.size === 2) {
        if (s?.tur === 'kalem') a.ciz?.(this.veri(p.px, p.py), 'bitir');
        const [u, v] = [...isaret.values()];
        s = { tur: 'sikistir', d0: Math.hypot(u.px - v.px, u.py - v.py) || 1, m: this.veri((u.px + v.px) / 2, (u.py + v.py) / 2), gor: { ...this.gor } };
        return;
      }
      const h = tutamakBul(p.px, p.py);
      if (h) s = { tur: 'tutamak', ad: h.ad };
      else if (a.kalem?.()) {
        s = { tur: 'kalem' };
        a.ciz?.(this.veri(p.px, p.py), 'bas');
      } else s = { tur: 'kaydir', px: p.px, py: p.py, gor: { ...this.gor } };
      t.classList.add('tut');
    });
    t.addEventListener('pointermove', (e) => {
      const p = yerel(e);
      if (isaret.has(e.pointerId)) isaret.set(e.pointerId, p);
      a.imlec?.(this.veri(p.px, p.py), p.px, p.py);
      if (!s) {
        t.classList.toggle('tutamak', !!tutamakBul(p.px, p.py));
        t.classList.toggle('kalem', !!a.kalem?.());
        return;
      }
      if (s.tur === 'kaydir') {
        this.gor = { ...s.gor, cx: s.gor.cx - (p.px - s.px) * s.gor.s, cy: s.gor.cy + (p.py - s.py) * s.gor.s };
        a.degisti(true);
      } else if (s.tur === 'tutamak') a.tasi?.(s.ad, this.veri(p.px, p.py), false);
      else if (s.tur === 'kalem') a.ciz?.(this.veri(p.px, p.py), 'devam');
      else if (isaret.size === 2) {
        const [u, v] = [...isaret.values()];
        const k = s.d0 / (Math.hypot(u.px - v.px, u.py - v.py) || 1);
        const sk = s.gor.s * k;
        if (!(sk > 1e-12 && sk < 1e9)) return;
        const mx = (u.px + v.px) / 2;
        const my = (u.py + v.py) / 2;
        // Parmakların ortasındaki veri noktası parmakların ortasında kalsın
        this.gor = { s: sk, cx: s.m.re - (mx - this.w / 2) * sk, cy: s.m.im + (my - this.h / 2) * sk };
        a.degisti(true);
      }
    });
    const birak = (e: PointerEvent) => {
      isaret.delete(e.pointerId);
      if (isaret.size === 0) {
        if (s?.tur === 'tutamak') a.tasi?.(s.ad, this.veri(yerel(e).px, yerel(e).py), true);
        if (s?.tur === 'kalem') a.ciz?.(this.veri(yerel(e).px, yerel(e).py), 'bitir');
        s = null;
        t.classList.remove('tut');
        if (e.pointerType !== 'mouse') a.imlec?.(null, 0, 0);
      } else if (s?.tur === 'sikistir') {
        const [k] = [...isaret.values()];
        s = { tur: 'kaydir', px: k.px, py: k.py, gor: { ...this.gor } };
      }
    };
    t.addEventListener('pointerup', birak);
    t.addEventListener('pointercancel', birak);
    t.addEventListener('pointerleave', (e) => {
      if (e.pointerType === 'mouse' && !s) a.imlec?.(null, 0, 0);
    });
    t.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const p = yerel(e);
        const k = Math.exp((e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY) * 0.0015);
        const z = this.veri(p.px, p.py);
        const sk = this.gor.s * k;
        if (!(sk > 1e-12 && sk < 1e9)) return;
        this.gor = { s: sk, cx: z.re - (p.px - this.w / 2) * sk, cy: z.im + (p.py - this.h / 2) * sk };
        a.degisti(true);
      },
      { passive: false },
    );
  }
}

/** Görünümü adrese yazmak için: "cx,cy,s" */
export const gorYaz = (g: Gor) => [g.cx, g.cy, g.s].map((x) => +x.toPrecision(5)).join(',');
export function gorOku(s: string | null | undefined): Gor | null {
  if (!s) return null;
  const a = s.split(',').map(Number);
  return a.length === 3 && a.every(Number.isFinite) && a[2] > 0 ? { cx: a[0], cy: a[1], s: a[2] } : null;
}
