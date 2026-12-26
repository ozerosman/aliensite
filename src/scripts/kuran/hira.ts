// HİRA'DAN BAKIŞ (v0.43.0): Kuran dünyasının zemini. Nur Dağı'nın tepesinden gerçek arazi (SRTM), o anki Güneş ya da Ay ile aydınlanır.
// Bakış verisi önceden hesaplanır (araclar/kuran/hira-bakis.mjs): her yön için yüzeyin eğimi ve uzaklığı. Burada yalnız ışık hesaplanır.
// Bugünkü şehir çizilmez. Yakın kayanın ince dokusu ve gece Mekke'deki kandiller temsilîdir. Saf boyama: tests/hira.test.ts
import bilgi from '../../data/kuran/hira-bakis.json' with { type: 'json' };

const D = Math.PI / 180;
export const HIRA = bilgi;
export interface Bakis { w: number; h: number; d: Uint8ClampedArray }
export type RGB = [number, number, number];
export interface Isik { gunes: [number, number, number]; gunesYuk: number; ay: [number, number, number]; ayYuk: number; ayAydin: number; ufuk: number[]; gok: number[] }

export const uzaklik = (b: number) => 10 * Math.exp((b / 250) * Math.log(bilgi.enUzak / 10));
/** Yön vektörü [doğu, kuzey, yukarı] */
export const yonV = (yuk: number, az: number): [number, number, number] => [Math.cos(yuk * D) * Math.sin(az * D), Math.cos(yuk * D) * Math.cos(az * D), Math.sin(yuk * D)];

/** İzdüşümün tersi (gok.ts › izdusum): birim ekran konumundan [yükseklik, azimut] */
export function tersIzdusum(X: number, Y: number, az0: number, al0: number): [number, number] {
  const r = Math.hypot(X, Y); if (r < 1e-9) return [al0, az0];
  const C = 2 * Math.atan(r / 2), s = Math.sin(C), c = Math.cos(C), s0 = Math.sin(al0 * D), c0 = Math.cos(al0 * D);
  return [Math.asin(Math.max(-1, Math.min(1, c * s0 + (Y * s * c0) / r))) / D, az0 + Math.atan2(X * s, r * c0 * c - Y * s0 * s) / D];
}

const kar = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function doku(x: number, y: number) { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (kar(i, j) * (1 - a) + kar(i + 1, j) * a) * (1 - b) + (kar(i, j + 1) * (1 - a) + kar(i + 1, j + 1) * a) * b; }

/** Bir yüzey parçasının ekrandaki rengi (0–255). n: normal, u: uzaklık (m), leke: 0..1 doku */
export function boya(n: [number, number, number], u: number, leke: number, o: Isik): RGB {
  const duz = Math.max(0, Math.min(1, (n[2] - 0.9) / 0.09)), k = 0.72 + 0.56 * leke; // düzlük kum, yamaç koyu kaya
  const tas = [0.36 + 0.26 * duz, 0.28 + 0.23 * duz, 0.23 + 0.17 * duz].map((v) => v * k);
  const nokta = (v: number[]) => Math.max(0, n[0] * v[0] + n[1] * v[1] + n[2] * v[2]);
  const gs = Math.max(0, Math.min(1, (o.gunesYuk + 0.8) / 4)) * nokta(o.gunes), al = Math.max(0, Math.min(1, o.gunesYuk / 24)); // alçak Güneş turuncu
  const as = Math.max(0, Math.min(1, o.ayYuk / 8)) * o.ayAydin * nokta(o.ay) * (1 - Math.max(0, Math.min(1, (o.gunesYuk + 12) / 10)));
  const G = [255, 150 + 85 * al, 78 + 130 * al], A = [96, 116, 160], sis = 1 - Math.exp(-u / 17000);
  return [0, 1, 2].map((i) => { const y = tas[i] * (0.62 * gs * G[i] + 0.95 * as * A[i] + (0.35 + 0.25 * n[2]) * o.gok[i]); return y * (1 - sis) + o.ufuk[i] * sis; }) as RGB;
}

let soz: Promise<Bakis | null> | null = null;
export function bakisYukle(yol: string): Promise<Bakis | null> {
  return (soz ??= (async () => {
    try {
      const im = new Image(); im.src = yol; await im.decode();
      const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(im, 0, 0);
      return { w: im.width, h: im.height, d: x.getImageData(0, 0, im.width, im.height).data };
    } catch { soz = null; return null; }
  })());
}

/** Son boyanan arazi. Işık yavaş değişir: aynı boyutta iki dakikadan yakın anlarda yeniden boyanmaz. */
let onbellek: { w: number; h: number; jd: number; az0: number; ust: number; adim: number; t: HTMLCanvasElement } | null = null;

/** Araziyi göğün üstüne çizer. proj: gok.ts'in izdüşümü; K, cx, cy: aynı izdüşümün ölçeği ve merkezi. */
export function araziCiz(ctx: CanvasRenderingContext2D, b: Bakis, w: number, h: number, o: Isik, p: { jd: number; az0: number; al0: number; K: number; cx: number; cy: number; proj: (alt: number, az: number) => number[] | null }) {
  const ust = Math.max(0, Math.floor(Math.min(...[-80, -40, 0, 40, 80].map((a) => p.proj(bilgi.al[1], p.az0 + a)?.[1] ?? h * 0.4))) - 4), adim = w > 1800 ? 4 : 3, W = Math.ceil(w / adim), H = Math.ceil((h - ust) / adim); if (H < 2) return;
  let o1 = onbellek;
  if (!o1 || o1.w !== w || o1.h !== h || Math.abs(o1.jd - p.jd) > 1 / 720 || Math.abs(o1.az0 - p.az0) > 0.6) {
  const im = new ImageData(W, H), [a0, a1] = bilgi.az, [l0, l1] = bilgi.al, ga = b.w / (a1 - a0), gl = b.h / (l1 - l0);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const [al, az_] = tersIzdusum(((i + 0.5) * adim - p.cx) / p.K, (p.cy - (ust + (j + 0.5) * adim)) / p.K, p.az0, p.al0), az = (az_ + 360) % 360;
    const x = Math.max(0, Math.min(b.w - 1.001, (az - a0) * ga - 0.5)), y = (l1 - al) * gl - 0.5; if (y < 0) continue;
    const yy = Math.min(b.h - 1.001, y), x0 = Math.floor(x), y0 = Math.floor(yy), u = x - x0, v = yy - y0; let n0 = 0, n1 = 0, ub = 0, dol = 0;
    for (const [dx, dy, g] of [[0, 0, (1 - u) * (1 - v)], [1, 0, u * (1 - v)], [0, 1, (1 - u) * v], [1, 1, u * v]]) { const q = 4 * ((y0 + dy) * b.w + x0 + dx); if (b.d[q + 2] > 252) continue; dol += g; n0 += g * b.d[q]; n1 += g * b.d[q + 1]; ub += g * b.d[q + 2]; }
    if (dol < 0.02) continue;
    const nx = n0 / dol / 126 - 1, ny = n1 / dol / 126 - 1, nz = Math.sqrt(Math.max(0.05, 1 - nx * nx - ny * ny)), r = uzaklik(ub / dol), ex = r * Math.sin(az * D), ey = r * Math.cos(az * D);
    // Kaya dokusu yere bağlıdır; uzakta pikselden küçük kalan ayrıntı söner
    const yk = Math.max(0, 1 - r / 900), lk = 0.4 * doku(ex / 160, ey / 160) + 0.3 * doku(ex / 45, ey / 45) + 0.3 * (yk * doku(az * 2.3, al * 2.9) + (1 - yk) * 0.5), eg = yk * 0.5;
    const nn: [number, number, number] = [nx + eg * (doku(az * 1.7, al * 2.1 + 9) - 0.5), ny + eg * (doku(az * 1.9 + 31, al * 2.3) - 0.5), nz], c = boya(nn, r, lk, o), q = 4 * (j * W + i);
    im.data[q] = c[0]; im.data[q + 1] = c[1]; im.data[q + 2] = c[2]; im.data[q + 3] = 255 * Math.min(1, dol);
  }
  const t = document.createElement('canvas'); t.width = W; t.height = H; t.getContext('2d')!.putImageData(im, 0, 0);
  o1 = onbellek = { w, h, jd: p.jd, az0: p.az0, ust, adim, t };
  }
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(o1.t, 0, o1.ust, o1.t.width * o1.adim, o1.t.height * o1.adim);
  // Mekke'nin yönü; gece birkaç kandil (temsilî)
  const k = p.proj(bilgi.kabe.al, bilgi.kabe.az); if (!k) return;
  const gece = Math.max(0, Math.min(1, (-o.gunesYuk - 3) / 6));
  if (gece > 0) for (let i = 0; i < 26; i++) { const a = kar(i, 3) * 6.283, r = Math.sqrt(kar(i, 7)) * 3.2, q = p.proj(bilgi.kabe.al + 0.16 * r * Math.sin(a), bilgi.kabe.az + r * Math.cos(a)); if (!q) continue; ctx.globalAlpha = gece * (0.35 + 0.5 * kar(i, 11)); ctx.fillStyle = '#ffb765'; ctx.beginPath(); ctx.arc(q[0], q[1], 0.9, 0, 7); ctx.fill(); }
  ctx.globalAlpha = 0.75; ctx.strokeStyle = ctx.fillStyle = '#e8d6ae'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(k[0], k[1] - 5); ctx.lineTo(k[0], k[1] - 20); ctx.stroke();
  ctx.font = '11px "JetBrains Mono Variable", ui-monospace, monospace'; ctx.textAlign = 'center'; ctx.shadowColor = '#000'; ctx.shadowBlur = 5; ctx.fillText(`Mekke · ${String(bilgi.kabe.km.toFixed(1)).replace('.', ',')} km`, k[0], k[1] - 25); ctx.shadowBlur = 0; ctx.globalAlpha = 1;
}
