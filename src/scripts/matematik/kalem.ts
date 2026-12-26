// DEFTER ÇİZİMİ (v0.36). Tuval üstünde "kareli deftere kalemle çizilmiş" görünüm.
//
// Kural (docs/gorsel-dil.md): her çizgi bir şey anlatır, süs yok. Kalemin titremesi ekrana
// sabittir (ekran konumunun fonksiyonu, zamanın değil) ve 0,7 pikseli aşmaz; bu yüzden yakınlaşırken
// eğrinin şeklini bozmaz, kıpırdamaz da.
import { Kamera, izgaraSeviyeleri, etiketAdimi, sayiYaz } from './gorunum.ts';

export interface Renk {
  kalem: string;
  soluk: string;
  zemin: string;
  x: string;
  y: string;
  z: string;
  sonuc: string;
  secili: string;
  gradyan: string;
  rotasyonel: string;
  kisit: string;
}

export const YAZI = '"Patrick Hand", "Segoe Print", sans-serif';
export const SAYI = '"JetBrains Mono Variable", "JetBrains Mono", ui-monospace, monospace';

/** #rrggbb → rgba(…, a) */
export function seffaf(hex: string, a: number): string {
  const h = hex.trim();
  if (h.startsWith('rgba') || h.startsWith('rgb(')) return h;
  const v = h.length === 4 ? [1, 2, 3].map((i) => parseInt(h[i] + h[i], 16)) : [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  return `rgba(${v[0]},${v[1]},${v[2]},${a})`;
}

const n1 = (v: number) => Math.sin(v * 0.071 + 1.3) * 0.55 + Math.sin(v * 0.173 + 4.1) * 0.3 + Math.sin(v * 0.37 + 0.7) * 0.15;
/** Kalemin ekrana sabit sapması (piksel). */
export const TITREK = 0.7;
const sap = (px: number, py: number): [number, number] => [TITREK * n1(py + 31), TITREK * n1(px)];

// ---------------------------------------------------------------------------------------------
//  Izgara ve eksenler
// ---------------------------------------------------------------------------------------------

export interface IzgaraAyar {
  kare?: number;
  /** Izgaranın görünürlüğü (0..1), geçişlerde soldurmak için. */
  alfa?: number;
  eksen?: boolean;
  etiket?: boolean;
  /** Etiket yazarken x ve y eksenlerinin adı ("x", "y"). */
  xAd?: string;
  yAd?: string;
  /** Y ekseninde etiketler (örneğin sahne y'yi gizlemek istiyorsa false). */
  yEtiket?: boolean;
  xEtiket?: boolean;
}

export function izgaraCiz(c: CanvasRenderingContext2D, k: Kamera, r: Renk, ay: IzgaraAyar = {}) {
  const { kare = 26, alfa = 1, eksen = true, etiket = true, xAd = '', yAd = '', yEtiket = true, xEtiket = true } = ay;
  const w = k.w;
  const h = k.h;
  const xmin = k.xTers(0);
  const xmax = k.xTers(w);
  const ymax = k.yTers(0);
  const ymin = k.yTers(h);
  c.save();
  c.lineWidth = 1;
  // Dikey çizgiler (x sabit)
  for (const s of izgaraSeviyeleri(k.d.sx, kare)) {
    const i0 = Math.ceil(xmin / s.adim);
    const i1 = Math.floor(xmax / s.adim);
    if (i1 - i0 > 800) continue;
    c.strokeStyle = `rgba(206,220,255,${(0.13 * s.alfa * alfa).toFixed(4)})`;
    c.beginPath();
    for (let i = i0; i <= i1; i++) {
      const px = Math.round(k.X(i * s.adim)) + 0.5;
      c.moveTo(px, 0);
      c.lineTo(px, h);
    }
    c.stroke();
  }
  for (const s of izgaraSeviyeleri(k.d.sy, kare)) {
    const i0 = Math.ceil(ymin / s.adim);
    const i1 = Math.floor(ymax / s.adim);
    if (i1 - i0 > 800) continue;
    c.strokeStyle = `rgba(206,220,255,${(0.13 * s.alfa * alfa).toFixed(4)})`;
    c.beginPath();
    for (let i = i0; i <= i1; i++) {
      const py = Math.round(k.Y(i * s.adim)) + 0.5;
      c.moveTo(0, py);
      c.lineTo(w, py);
    }
    c.stroke();
  }
  // Eksenler: beyaz kalemle, biraz kalın
  const ex = k.X(0);
  const ey = k.Y(0);
  if (eksen) {
    c.strokeStyle = seffaf(r.kalem, 0.5 * alfa);
    c.lineWidth = 1.6;
    c.lineCap = 'round';
    if (ey > -2 && ey < h + 2) {
      c.beginPath();
      c.moveTo(0, ey);
      c.lineTo(w, ey);
      c.stroke();
    }
    if (ex > -2 && ex < w + 2) {
      c.beginPath();
      c.moveTo(ex, 0);
      c.lineTo(ex, h);
      c.stroke();
    }
  }
  if (etiket) {
    c.font = `15px ${YAZI}`;
    c.fillStyle = seffaf(r.soluk, 0.95 * alfa);
    const ax = etiketAdimi(k.d.sx, 74);
    const ayy = etiketAdimi(k.d.sy, 52);
    c.textAlign = 'center';
    c.textBaseline = 'top';
    if (xEtiket) {
      const yy = Math.min(h - 20, Math.max(4, ey + 5));
      const i0 = Math.ceil(xmin / ax);
      const i1 = Math.floor(xmax / ax);
      if (i1 - i0 < 60)
        for (let i = i0; i <= i1; i++) {
          const v = i * ax;
          const px = k.X(v);
          if (px < 14 || px > w - 14) continue;
          if (Math.abs(v) < ax * 1e-6 && ex > 0 && ex < w) continue; // 0'ı iki eksende de yazma
          c.fillText(sayiYaz(v, ax), px, yy);
        }
      if (xAd) {
        c.textAlign = 'right';
        c.fillText(xAd, w - 8, Math.min(h - 38, Math.max(4, ey - 24)));
        c.textAlign = 'center';
      }
    }
    if (yEtiket) {
      const xx = Math.min(w - 6, Math.max(8, ex + 7));
      const alt = ex < 8 ? 'left' : ex > w - 60 ? 'right' : 'left';
      c.textAlign = alt as CanvasTextAlign;
      c.textBaseline = 'middle';
      const i0 = Math.ceil(ymin / ayy);
      const i1 = Math.floor(ymax / ayy);
      if (i1 - i0 < 60)
        for (let i = i0; i <= i1; i++) {
          const v = i * ayy;
          const py = k.Y(v);
          if (py < 14 || py > h - 14) continue;
          c.fillText(sayiYaz(v, ayy), alt === 'right' ? w - 8 : xx, py - 9);
        }
      if (yAd) {
        c.textAlign = 'left';
        c.textBaseline = 'top';
        c.fillText(yAd, Math.min(w - 20, Math.max(4, ex + 10)), 8);
      }
    }
  }
  c.restore();
}

// ---------------------------------------------------------------------------------------------
//  Kalem çizgisi
// ---------------------------------------------------------------------------------------------

export interface YolAyar {
  renk: string;
  kalin?: number;
  /** 0..1: yolun ne kadarı çizildi (kalemin ilerleyişi, yay uzunluğuna göre). */
  ilerleme?: number;
  alfa?: number;
  /** Kalem ucu: çizim sürerken uçta küçük bir nokta. */
  uc?: boolean;
  kesikli?: number[];
}

/**
 * parcalar: ekran pikselinde kırık çizgiler ([x, y][] listesi); delikte ya da sıçramada yol bölünür.
 * Dönüş: kalem ucunun yeri (ilerleme < 1 iken), yoksa null.
 */
export function yolCiz(c: CanvasRenderingContext2D, parcalar: [number, number][][], a: YolAyar): [number, number] | null {
  const { renk, kalin = 3.2, ilerleme = 1, alfa = 1, uc = false, kesikli } = a;
  if (alfa <= 0 || ilerleme <= 0) return null;
  // Toplam uzunluk
  let toplam = 0;
  for (const p of parcalar) for (let i = 1; i < p.length; i++) toplam += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
  const hedef = toplam * Math.min(1, ilerleme);
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  if (kesikli) c.setLineDash(kesikli);
  let ucYeri: [number, number] | null = null;
  const gecis = (kal: number, al: number) => {
    c.lineWidth = kal;
    c.strokeStyle = seffaf(renk, al * alfa);
    let kalan = hedef;
    c.beginPath();
    let son: [number, number] | null = null;
    for (const p of parcalar) {
      if (kalan <= 0) break;
      let basladi = false;
      for (let i = 0; i < p.length; i++) {
        const [sx, sy] = sap(p[i][0], p[i][1]);
        const nx = p[i][0] + sx;
        const ny = p[i][1] + sy;
        if (i === 0) {
          c.moveTo(nx, ny);
          basladi = true;
          son = [nx, ny];
          continue;
        }
        const d = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
        if (d >= kalan) {
          const u = d > 0 ? kalan / d : 0;
          const ex = son![0] + (nx - son![0]) * u;
          const ey = son![1] + (ny - son![1]) * u;
          c.lineTo(ex, ey);
          ucYeri = [ex, ey];
          kalan = 0;
          break;
        }
        c.lineTo(nx, ny);
        son = [nx, ny];
        kalan -= d;
        ucYeri = [nx, ny];
      }
      void basladi;
    }
    c.stroke();
  };
  gecis(kalin * 2.3, 0.14); // mürekkebin kâğıda yayılması
  gecis(kalin, 0.96);
  c.restore();
  if (uc && ilerleme < 1 && ucYeri) {
    c.save();
    c.fillStyle = seffaf(renk, alfa);
    c.beginPath();
    c.arc(ucYeri[0], ucYeri[1], kalin * 0.9, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
  return ucYeri;
}

/** y = f(x) eğrisini ekran çözünürlüğünde örnekler; tanımsız ve sıçrayan yerlerde yolu böler. */
export function egriParcalari(f: (x: number) => number, k: Kamera, adimPx = 1.6, sicrama = 0.12): [number, number][][] {
  const parcalar: [number, number][][] = [];
  let p: [number, number][] = [];
  const n = Math.max(2, Math.ceil(k.w / adimPx));
  let onceki: [number, number] | null = null;
  for (let i = 0; i <= n; i++) {
    const px = (i / n) * k.w;
    const y = f(k.xTers(px));
    const py = k.Y(y);
    if (!Number.isFinite(y) || Math.abs(py) > 4e4) {
      if (p.length > 1) parcalar.push(p);
      p = [];
      onceki = null;
      continue;
    }
    // Ekranın dışına çıkan çok dik yer ya da sıçrama: kalemi kaldır
    if (onceki && Math.abs(py - onceki[1]) > k.h * sicrama) {
      if (p.length > 1) parcalar.push(p);
      p = [];
    }
    p.push([px, py]);
    onceki = [px, py];
  }
  if (p.length > 1) parcalar.push(p);
  return parcalar;
}

// ---------------------------------------------------------------------------------------------
//  Nokta, ok, yazı, kutu
// ---------------------------------------------------------------------------------------------

export function nokta(c: CanvasRenderingContext2D, x: number, y: number, yari: number, renk: string, r: Renk, bos = false, alfa = 1) {
  if (alfa <= 0) return;
  c.save();
  c.globalAlpha = alfa;
  c.beginPath();
  c.arc(x, y, yari, 0, Math.PI * 2);
  if (bos) {
    c.fillStyle = r.zemin;
    c.fill();
    c.lineWidth = Math.max(2, yari * 0.28);
    c.strokeStyle = renk;
    c.stroke();
  } else {
    c.fillStyle = renk;
    c.fill();
    c.lineWidth = 1.6;
    c.strokeStyle = r.zemin;
    c.stroke();
  }
  c.restore();
}

export function ok(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, renk: string, kalin = 3.2, bas = 11, alfa = 1) {
  const d = Math.hypot(x1 - x0, y1 - y0);
  if (d < 1.5 || alfa <= 0) return;
  const bu = Math.min(bas, d * 0.6);
  const ux = (x1 - x0) / d;
  const uy = (y1 - y0) / d;
  c.save();
  c.globalAlpha = alfa;
  c.strokeStyle = renk;
  c.fillStyle = renk;
  c.lineWidth = kalin;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(x0, y0);
  c.lineTo(x1 - ux * bu * 0.7, y1 - uy * bu * 0.7);
  c.stroke();
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x1 - ux * bu + uy * bu * 0.45, y1 - uy * bu - ux * bu * 0.45);
  c.lineTo(x1 - ux * bu - uy * bu * 0.45, y1 - uy * bu + ux * bu * 0.45);
  c.closePath();
  c.fill();
  c.restore();
}

export interface YaziAyar {
  renk: string;
  boyut?: number;
  hiza?: CanvasTextAlign;
  taban?: CanvasTextBaseline;
  alfa?: number;
  sayi?: boolean;
  arka?: string;
}

export function yazi(c: CanvasRenderingContext2D, s: string, x: number, y: number, a: YaziAyar) {
  const { renk, boyut = 19, hiza = 'left', taban = 'alphabetic', alfa = 1, sayi = false, arka } = a;
  if (alfa <= 0) return;
  c.save();
  c.globalAlpha = alfa;
  c.font = `${boyut}px ${sayi ? SAYI : YAZI}`;
  c.textAlign = hiza;
  c.textBaseline = taban;
  if (arka) {
    const m = c.measureText(s).width;
    const bx = hiza === 'center' ? x - m / 2 : hiza === 'right' ? x - m : x;
    c.fillStyle = arka;
    c.fillRect(bx - 4, y - boyut * (taban === 'middle' ? 0.62 : 0.9), m + 8, boyut * 1.3);
  }
  c.fillStyle = renk;
  c.fillText(s, x, y);
  c.restore();
}

export interface HudSatir {
  et: string;
  deger: string;
  renk: string;
}

/** Sol altta durabilen küçük sayı kutusu: etiket (el yazısı) ve değer (eş aralıklı). */
export function hudKutu(c: CanvasRenderingContext2D, x: number, y: number, satirlar: HudSatir[], r: Renk, alfa = 1): { w: number; h: number } {
  if (!satirlar.length || alfa <= 0) return { w: 0, h: 0 };
  c.save();
  c.globalAlpha = alfa;
  const sat = 24;
  c.font = `17px ${YAZI}`;
  const etW = Math.max(...satirlar.map((s) => c.measureText(s.et).width));
  c.font = `15px ${SAYI}`;
  const dW = Math.max(...satirlar.map((s) => c.measureText(s.deger).width));
  const w = etW + dW + 36;
  const h = satirlar.length * sat + 14;
  c.fillStyle = 'rgba(6,16,50,0.82)';
  c.strokeStyle = 'rgba(206,220,255,0.28)';
  c.lineWidth = 1;
  c.beginPath();
  c.roundRect(x, y, w, h, 6);
  c.fill();
  c.stroke();
  satirlar.forEach((s, i) => {
    const yy = y + 7 + sat * (i + 0.5);
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    c.font = `17px ${YAZI}`;
    c.fillStyle = r.soluk;
    c.fillText(s.et, x + 12, yy);
    c.font = `15px ${SAYI}`;
    c.fillStyle = s.renk;
    c.textAlign = 'right';
    c.fillText(s.deger, x + w - 12, yy);
  });
  c.restore();
  return { w, h };
}
