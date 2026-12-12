// 2B çizim yardımcıları: tuvali ekran yoğunluğuna göre boyutlama, palet renklerini okuma,
// veri aralığını piksele çeviren eksen (ızgara, işaretler, etiketler ve eğri çizimi).

/**
 * Tuvali CSS boyutuna ve ekran yoğunluğuna (devicePixelRatio) göre ayarlar, temizler.
 * Dönüş: CSS piksel cinsinden [genişlik, yükseklik]. Çizimler hep CSS pikseliyle yapılır.
 */
export function tuvalHazirla(c: HTMLCanvasElement, x: CanvasRenderingContext2D): [number, number] {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = c.clientWidth;
  const h = c.clientHeight;
  if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
  }
  x.setTransform(dpr, 0, 0, dpr, 0, 0);
  x.clearRect(0, 0, w, h);
  return [w, h];
}

export interface Renkler {
  metin: string;
  soluk: string;
  cizgi: string;
  vurgu: string;
  vurgu2: string;
  sicak: string;
  zemin: string;
}

/** O anki dünyanın paletinden renkleri okur (dünya değişince doğru rengi alsın diye her çizimde çağır). */
export function renkler(el: Element = document.documentElement): Renkler {
  const s = getComputedStyle(el);
  const v = (ad: string) => s.getPropertyValue(ad).trim();
  return {
    metin: v('--metin'),
    soluk: v('--soluk'),
    cizgi: v('--cizgi'),
    vurgu: v('--vurgu'),
    vurgu2: v('--vurgu-2'),
    sicak: v('--sicak'),
    zemin: v('--zemin'),
  };
}

export const YAZI_HUD = '11px "JetBrains Mono Variable", ui-monospace, monospace';

/**
 * "Güzel" işaret aralığı: aralığı yaklaşık `hedef` parçaya bölen 1, 2, 5 × 10ⁿ adımı.
 * Ör. 0..7.3 için 1; 0..0.034 için 0.005.
 */
export function guzelAdim(aralik: number, hedef = 5): number {
  const kaba = aralik / hedef;
  const us = 10 ** Math.floor(Math.log10(kaba));
  const oran = kaba / us;
  if (!(aralik > 0) || !Number.isFinite(us)) return 1;
  const carpan = oran > 5 ? 10 : oran > 2 ? 5 : oran > 1 ? 2 : 1;
  return carpan * us;
}

export interface EksenAyar {
  /** Veri aralıkları */
  x: [number, number];
  y: [number, number];
  /** Kenar boşlukları (piksel): üst, sağ, alt, sol */
  bosluk?: [number, number, number, number];
}

/**
 * Bir tuval alanı için koordinat dönüşümü. Önce `boyut(w, h)` ile alanı ver,
 * sonra px(x), py(y) ile veriyi piksele çevir; ciz* işlevleriyle eksen ve eğri çiz.
 */
export class Eksen {
  x: [number, number];
  y: [number, number];
  bosluk: [number, number, number, number];
  w = 0;
  h = 0;

  constructor({ x, y, bosluk = [12, 12, 22, 34] }: EksenAyar) {
    this.x = x;
    this.y = y;
    this.bosluk = bosluk;
  }

  boyut(w: number, h: number) {
    this.w = w;
    this.h = h;
    return this;
  }

  get sol() {
    return this.bosluk[3];
  }
  get sag() {
    return this.w - this.bosluk[1];
  }
  get ust() {
    return this.bosluk[0];
  }
  get alt() {
    return this.h - this.bosluk[2];
  }

  /** Veri x → piksel */
  px(x: number) {
    return this.sol + ((x - this.x[0]) / (this.x[1] - this.x[0])) * (this.sag - this.sol);
  }
  /** Veri y → piksel (y yukarı doğru artar, tuvalde aşağı; bu yüzden ters çevrilir) */
  py(y: number) {
    return this.alt - ((y - this.y[0]) / (this.y[1] - this.y[0])) * (this.alt - this.ust);
  }
  /** Piksel → veri (fareyle tıklanan noktanın değeri için) */
  veriX(px: number) {
    return this.x[0] + ((px - this.sol) / (this.sag - this.sol)) * (this.x[1] - this.x[0]);
  }
  veriY(py: number) {
    return this.y[0] + ((this.alt - py) / (this.alt - this.ust)) * (this.y[1] - this.y[0]);
  }

  /** Izgara, eksen çizgileri (0'dan geçiyorsa) ve sayı etiketleri. */
  ciz(c: CanvasRenderingContext2D, r: Renkler, { izgara = true, etiket = true, xAd = '', yAd = '' } = {}) {
    const dx = guzelAdim(this.x[1] - this.x[0]);
    const dy = guzelAdim(this.y[1] - this.y[0], 4);
    const yaz = (v: number, adim: number) => {
      const b = Math.max(0, -Math.floor(Math.log10(adim)));
      return v.toFixed(b).replace('-', '−');
    };
    c.save();
    c.lineWidth = 1;
    c.font = YAZI_HUD;
    c.fillStyle = r.soluk;
    for (let v = Math.ceil(this.x[0] / dx) * dx; v <= this.x[1] + 1e-9; v += dx) {
      const p = Math.round(this.px(v)) + 0.5;
      if (izgara) {
        c.strokeStyle = r.cizgi;
        c.globalAlpha = 0.5;
        c.beginPath();
        c.moveTo(p, this.ust);
        c.lineTo(p, this.alt);
        c.stroke();
        c.globalAlpha = 1;
      }
      if (etiket) {
        c.textAlign = 'center';
        c.fillText(yaz(v, dx), p, this.alt + 14);
      }
    }
    for (let v = Math.ceil(this.y[0] / dy) * dy; v <= this.y[1] + 1e-9; v += dy) {
      const p = Math.round(this.py(v)) + 0.5;
      if (izgara) {
        c.strokeStyle = r.cizgi;
        c.globalAlpha = 0.5;
        c.beginPath();
        c.moveTo(this.sol, p);
        c.lineTo(this.sag, p);
        c.stroke();
        c.globalAlpha = 1;
      }
      if (etiket) {
        c.textAlign = 'right';
        c.fillText(yaz(v, dy), this.sol - 5, p + 4);
      }
    }
    // Eksenler: 0 aralıktaysa oradan, değilse kenardan
    c.strokeStyle = r.soluk;
    const x0 = this.x[0] <= 0 && this.x[1] >= 0 ? this.px(0) : this.sol;
    const y0 = this.y[0] <= 0 && this.y[1] >= 0 ? this.py(0) : this.alt;
    c.beginPath();
    c.moveTo(this.sol, Math.round(y0) + 0.5);
    c.lineTo(this.sag, Math.round(y0) + 0.5);
    c.moveTo(Math.round(x0) + 0.5, this.ust);
    c.lineTo(Math.round(x0) + 0.5, this.alt);
    c.stroke();
    if (xAd) {
      c.textAlign = 'right';
      c.fillText(xAd, this.sag, y0 - 6);
    }
    if (yAd) {
      c.textAlign = 'left';
      c.fillText(yAd, x0 + 6, this.ust + 10);
    }
    c.restore();
  }

  /** y = fn(x) eğrisi, x aralığında `n` noktayla. NaN/∞ olan yerlerde çizgi kesilir. */
  egri(c: CanvasRenderingContext2D, fn: (x: number) => number, renk: string, { kalinlik = 1.8, n = 600 } = {}) {
    c.save();
    c.strokeStyle = renk;
    c.lineWidth = kalinlik;
    c.beginPath();
    let kalem = false;
    for (let i = 0; i <= n; i++) {
      const x = this.x[0] + ((this.x[1] - this.x[0]) * i) / n;
      const y = fn(x);
      if (!Number.isFinite(y)) {
        kalem = false;
        continue;
      }
      kalem ? c.lineTo(this.px(x), this.py(y)) : c.moveTo(this.px(x), this.py(y));
      kalem = true;
    }
    c.stroke();
    c.restore();
  }

  /** Bir noktaya dolu daire. */
  nokta(c: CanvasRenderingContext2D, x: number, y: number, renk: string, r = 4) {
    c.fillStyle = renk;
    c.beginPath();
    c.arc(this.px(x), this.py(y), r, 0, Math.PI * 2);
    c.fill();
  }
}
