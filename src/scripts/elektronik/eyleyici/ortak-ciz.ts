// EYLEYİCİ SAHNELERİNİN ORTAK ÇİZİM YARDIMCILARI: osiloskop, devre elemanları. Fizik yok; yalnız çizgi.
import type { Ortak } from './cerceve';
import { fmt } from './cerceve';

export interface Iz { ad: string; renk: string; x: number[]; y: number[]; kesik?: boolean; kalin?: number; /** x değeri bundan sonra çizilmez */ ata?: number }

/** Basit osiloskop: eksen adları ve değer etiketleri çizim alanının dışında, serilerin adı sağ üstte tek satırda. */
export function izCiz(c: CanvasRenderingContext2D, o: Ortak, kutu: [number, number, number, number], seriler: Iz[], xMax: number, yMax: number, eksen: { x: string; y: string; xBirim: number; yAdim?: number; yBirim?: string }, imlec?: number, yMin = 0, xMin = 0) {
  const [X, Y, W, H] = kutu;
  const sol = 46, alt = 22, ust = seriler.length > 1 ? 34 : 18, sag = 10;
  const px = (x: number) => X + sol + ((x - xMin) / (xMax - xMin)) * (W - sol - sag);
  const py = (y: number) => Y + ust + (1 - (y - yMin) / (yMax - yMin)) * (H - ust - alt);
  c.save();
  c.font = `11px ${o.yazi}`;
  c.lineWidth = 1;
  c.strokeStyle = o.cizgi;
  c.fillStyle = o.soluk;
  c.textBaseline = 'middle';
  c.textAlign = 'right';
  const ny = eksen.yAdim ?? 4;
  for (let i = 0; i <= ny; i++) {
    const v = yMin + ((yMax - yMin) * i) / ny;
    const yy = py(v);
    c.beginPath(); c.moveTo(X + sol, yy); c.lineTo(X + W - sag, yy); c.stroke();
    c.fillText(fmt(v * (eksen.yBirim ? 1 : 1), v >= 10 || v === 0 ? 0 : 1), X + sol - 6, yy);
  }
  c.textAlign = 'center';
  c.textBaseline = 'top';
  const aralik = (xMax - xMin) * eksen.xBirim;
  const ham = aralik / 6, us = Math.pow(10, Math.floor(Math.log10(ham)));
  const adim = [1, 2, 2.5, 5, 10].map((b) => b * us).find((b) => b >= ham) ?? us * 10;
  const ondalik = Math.abs(adim - Math.round(adim)) < 1e-9 ? 0 : Math.abs(adim * 10 - Math.round(adim * 10)) < 1e-9 ? 1 : 2;
  for (let v = Math.ceil((xMin * eksen.xBirim) / adim - 1e-9) * adim; v <= xMax * eksen.xBirim + 1e-9; v += adim) {
    const xv = v / eksen.xBirim;
    c.beginPath(); c.moveTo(px(xv), Y + H - alt); c.lineTo(px(xv), Y + H - alt + 4); c.stroke();
    c.fillText(fmt(v, ondalik), px(xv), Y + H - alt + 6);
  }
  c.textAlign = 'left';
  c.textBaseline = 'top';
  c.fillText(eksen.y, X + 2, Y + 2);
  c.textAlign = 'right';
  c.fillText(eksen.x, X + W - sag, Y + H - alt - 14);
  c.save();
  c.beginPath(); c.rect(X + sol, Y + ust - 2, W - sol - sag, H - ust - alt + 4); c.clip();
  for (const s of seriler) {
    c.beginPath();
    c.strokeStyle = s.renk;
    c.lineWidth = s.kalin ?? 2;
    c.setLineDash(s.kesik ? [5, 4] : []);
    let basladi = false;
    for (let k = 0; k < s.x.length; k += Math.max(1, Math.floor(s.x.length / 700))) {
      if (s.ata !== undefined && s.x[k] > s.ata) break;
      const x = px(s.x[k]), y = py(Math.min(s.y[k], yMax * 1.2));
      if (!basladi) { c.moveTo(x, y); basladi = true; } else c.lineTo(x, y);
    }
    c.stroke();
  }
  c.setLineDash([]);
  if (imlec !== undefined) { c.strokeStyle = o.soluk; c.globalAlpha = 0.6; c.beginPath(); c.moveTo(px(imlec), Y + ust); c.lineTo(px(imlec), Y + H - alt); c.stroke(); }
  c.restore();
  // seri adları: plot'un üstünde tek satır
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  let lx = X + sol;
  if (seriler.length > 1) for (const s of seriler) {
    c.fillStyle = s.renk;
    c.fillRect(lx, Y + 22, 14, 3);
    c.fillStyle = o.soluk;
    c.fillText(s.ad, lx + 19, Y + 24);
    lx += 26 + c.measureText(s.ad).width + 12;
  }
  c.restore();
}

export function yaziYaz(c: CanvasRenderingContext2D, o: Ortak, s: string, x: number, y: number, renk?: string, hiza: CanvasTextAlign = 'left', boy = 12) {
  c.save();
  c.font = `${boy}px ${o.yazi}`;
  c.fillStyle = renk ?? o.soluk;
  c.textAlign = hiza;
  c.textBaseline = 'middle';
  c.fillText(s, x, y);
  c.restore();
}

/** Sargı (bobin) simgesi: dikey, (x, y1) → (x, y2). */
export function bobinCiz(c: CanvasRenderingContext2D, x: number, y1: number, y2: number, renk: string, n = 5) {
  const girinti = 16, a = (y2 - y1) * 0.18, b = y2 - a;
  const d = (b - (y1 + a)) / n;
  c.beginPath();
  c.moveTo(x, y1); c.lineTo(x, y1 + a);
  for (let i = 0; i < n; i++) {
    const ya = y1 + a + d * i;
    c.bezierCurveTo(x + girinti, ya, x + girinti, ya + d, x, ya + d);
  }
  c.lineTo(x, y2);
  c.strokeStyle = renk; c.lineWidth = 2; c.stroke();
}

/** Diyot simgesi: dikey. yon = +1: akım yukarıdan aşağı (anot yukarıda). */
export function diyotCiz(c: CanvasRenderingContext2D, x: number, yOrta: number, yon: 1 | -1, renk: string, yaricap = 12) {
  c.save();
  c.translate(x, yOrta);
  if (yon === -1) c.rotate(Math.PI);
  c.strokeStyle = renk; c.fillStyle = renk; c.lineWidth = 2;
  c.beginPath(); c.moveTo(-yaricap, -yaricap); c.lineTo(yaricap, -yaricap); c.lineTo(0, yaricap); c.closePath(); c.globalAlpha = 0.25; c.fill(); c.globalAlpha = 1; c.stroke();
  c.beginPath(); c.moveTo(-yaricap, yaricap); c.lineTo(yaricap, yaricap); c.stroke();
  c.restore();
}

/** Yuvarlatılmış dikdörtgen. */
export function yuvarlak(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}

/** Deterministik sahte rastgele (katman çizimleri her karede aynı kalsın). */
export function tohum(n: number) {
  let s = n >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return (s >>> 0) / 4294967296; };
}
