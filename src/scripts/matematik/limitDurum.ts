// LİMİT SAHNESİNİN KOREOGRAFİSİ (v0.36). Saf hesap: T zamanından kamerayı, noktaları ve eğrileri verir.
//
// Perdeler: 0 delik · 1 iki yandan yürüyüş · 2 deliğe dalış · 3 f(0)'ı sen koy · 4 sıçrama (limit yok) · 5 ε–δ oyunu.
// Yürüyüş ve dalış tek hareket: noktalar durmadan deliğe yaklaşır, kamera ikinci perdede onları izler.
// Hiçbir şey zıplamaz: her değer T'nin yumuşak bir fonksiyonu; sahneler arası kamera üstel karışır.
import { dilim, yumusak, lerp, logLerp } from './zaman.ts';
import { aralikKamera, kameraKaristir, type KameraDeger } from './gorunum.ts';

export const sinc = (x: number) => (x === 0 ? NaN : Math.sin(x) / x);
export const isaret = (x: number) => (x === 0 ? 0 : x > 0 ? 1 : -1);

/** Yürüyen iki noktanın başlangıç ve bitiş uzaklığı (a'dan). */
export const A0 = 6;
export const A1 = 0.006;
/** Dinlenme kamerasının görünen yarım genişliği. */
export const R0 = 9;
/** Dalışın sonundaki yarım aralıklar: x 400 kat, y yaklaşık 30 000 kat büyür. */
export const HX1 = A1 / 0.28;
export const HY1 = 1.5e-4;
export const SINC_ORTA_HX = 2.4;
export const ISARET_HX = 4.5;

export interface LimitDurum {
  perde: number;
  kam: KameraDeger;
  sinc: { alfa: number; kalem: number };
  isaret: { alfa: number; kalem: number };
  delik: number;
  /** a: iki noktanın a'ya uzaklığı; mod hangi eğrinin üstünde yürüdükleri. */
  nokta: { alfa: number; a: number; mod: 'sinc' | 'isaret' };
  f0: { alfa: number; c: number };
  limitCizgisi: number;
  yok: number;
  /** Perde 5'te kamera oyunun kendisinden gelir; bu, 5'e girerken karışacağımız önceki kamera. */
  kamOnce: KameraDeger;
  /** 0..1: oyun kamerasına karışma payı (perde 5). */
  oyunKarisim: number;
  oyun: number;
  epsDemo: number;
  /** Etiketli büyütme: dinlenme kamerasına göre. */
  zoomX: number;
  zoomY: number;
}

/** Piecewise yumuşak yol: [t, değer] durakları arasında yumuşak. */
function yol(t: number, d: [number, number][]): number {
  if (t <= d[0][0]) return d[0][1];
  for (let i = 1; i < d.length; i++) {
    if (t <= d[i][0]) return lerp(d[i - 1][1], d[i][1], yumusak((t - d[i - 1][0]) / (d[i][0] - d[i - 1][0])));
  }
  return d[d.length - 1][1];
}

export function limitDurum(T: number, bas: number[], w: number, h: number): LimitDurum {
  const b = bas;
  const oran = h / w;
  const hy0 = R0 * oran;
  const dinlen = aralikKamera(w, h, 0, 0.4, R0, hy0);
  // Dalış kamerası aynı görüntüden başlasın diye deliğin (0, 1) dinlenme ekranındaki yeri
  const fy0 = dinlen.fy - (1 - 0.4) * dinlen.sy / h;
  const dalis = (u: number): KameraDeger => ({
    ax: 0,
    ay: 1,
    fx: 0.5,
    fy: lerp(fy0, 0.5, u),
    sx: logLerp(w / (2 * R0), w / (2 * HX1), u),
    sy: logLerp(h / (2 * hy0), h / (2 * HY1), u),
  });
  const dalisSon = dalis(1);
  const orta = aralikKamera(w, h, 0, 1, SINC_ORTA_HX, SINC_ORTA_HX * oran);
  const isaretKam = aralikKamera(w, h, 0, 0, ISARET_HX, ISARET_HX * oran);

  // ---- Kamera (perde 5'in oyun kamerası modülden gelir)
  let kam: KameraDeger;
  if (T < b[2]) kam = dinlen;
  else if (T < b[3]) kam = dalis(yumusak(dilim(T, b[2], b[3])));
  else if (T < b[4]) kam = kameraKaristir(dalisSon, orta, yumusak(dilim(T, b[3], b[3] + 4.2)), w, h);
  else {
    const dur4 = dilim(T, b[4], b[4] + 1.9);
    kam = kameraKaristir(orta, isaretKam, yumusak(dur4), w, h);
  }
  const kamOnce = kameraKaristir(orta, isaretKam, 1, w, h);

  // ---- sin x / x eğrisi: perde 0'da kalemle çizilir; perde 4'te silinir, perde 5'te yeniden çizilir
  const sincKalem = T < b[4] ? yumusak(dilim(T, b[0] + 0.3, b[0] + 3.0)) : yumusak(dilim(T, b[5] + 0.5, b[5] + 2.3));
  const sincAlfa = T < b[4] ? 1 : T < b[5] ? 1 - yumusak(dilim(T, b[4], b[4] + 1.4)) : 1;
  const sincKalemEff = T < b[5] && T >= b[4] ? 1 : sincKalem;
  const isaretKalem = yumusak(dilim(T, b[4] + 1.0, b[4] + 3.0));
  const isaretAlfa = T < b[5] ? yumusak(dilim(T, b[4] + 0.9, b[4] + 1.3)) : 1 - yumusak(dilim(T, b[5], b[5] + 1.0));

  // ---- Delik, limit çizgisi
  const delik = T < b[4] ? yumusak(dilim(T, b[0] + 1.7, b[0] + 2.5)) : T < b[5] ? 1 - yumusak(dilim(T, b[4], b[4] + 1.2)) : yumusak(dilim(T, b[5] + 1.6, b[5] + 2.2));
  const limitCizgisi = T < b[3] ? yumusak(dilim(T, b[1] + 3.0, b[1] + 4.0)) : T < b[4] ? 1 : 1 - yumusak(dilim(T, b[4], b[4] + 1.0));

  // ---- Yürüyen noktalar
  let nokta: LimitDurum['nokta'];
  if (T < b[4]) {
    const s = dilim(T, b[1] + 0.4, b[3] - 0.5);
    const e = s * s * (3 - 2 * s);
    nokta = { alfa: yumusak(dilim(T, b[1], b[1] + 0.8)) * (1 - yumusak(dilim(T, b[3] - 0.4, b[3] + 0.8))), a: logLerp(A0, A1, e), mod: 'sinc' };
  } else {
    const s = yumusak(dilim(T, b[4] + 3.4, b[4] + 7.6));
    nokta = { alfa: T < b[5] ? yumusak(dilim(T, b[4] + 2.6, b[4] + 3.4)) * (1 - yumusak(dilim(T, b[5], b[5] + 0.6))) : 0, a: logLerp(3.5, 0.04, s), mod: 'isaret' };
  }

  // ---- f(0) noktası (perde 3)
  const c = yol(T - b[3], [
    [0, 2.05],
    [4.4, 2.05],
    [6.2, 0.35],
    [8.0, 1.0],
  ]);
  const f0 = { alfa: T < b[4] ? yumusak(dilim(T, b[3] + 3.4, b[3] + 4.2)) : 1 - yumusak(dilim(T, b[4], b[4] + 0.8)), c };
  if (T < b[3]) f0.alfa = 0;

  // ---- "limit yok"
  const yok = yumusak(dilim(T, b[4] + 6.0, b[4] + 7.0)) * (T < b[5] ? 1 : 1 - yumusak(dilim(T, b[5], b[5] + 0.7)));

  // ---- Oyun
  const u5 = T - b[5];
  const epsDemo = u5 < 4.2 ? logLerp(0.8, 0.1, yumusak(u5 / 4.2)) : logLerp(0.1, 0.3, yumusak((u5 - 4.2) / 1.6));
  const oyun = T >= b[5] ? yumusak(dilim(T, b[5] + 0.6, b[5] + 1.6)) : 0;
  const oyunKarisim = T >= b[5] ? yumusak(dilim(T, b[5], b[5] + 1.8)) : 0;

  const zoomX = kam.sx / (w / (2 * R0));
  const zoomY = kam.sy / (h / (2 * hy0));
  const perde = bas.length - 1 - [...bas].reverse().findIndex((s) => T >= s);
  return {
    perde: T < b[0] ? 0 : perde,
    kam,
    sinc: { alfa: sincAlfa, kalem: sincKalemEff },
    isaret: { alfa: isaretAlfa, kalem: isaretKalem },
    delik,
    nokta,
    f0,
    limitCizgisi,
    yok,
    kamOnce,
    oyunKarisim,
    oyun,
    epsDemo,
    zoomX,
    zoomY,
  };
}

/**
 * Oyun kamerası: ε ve δ'ya göre, ama yalnızca kare kökü kadar. Böylece ε daralırken bant ekranda
 * gerçekten daralır (kamera tamamen telafi etmez) ve yine de ince bantlar kaybolmaz.
 * refEps, refDelta: bandın ekranda yarım yüksekliğin %55'ini kapladığı başlangıç ölçüleri.
 */
export function oyunKamera(w: number, h: number, a: number, L: number, eps: number, delta: number, refEps: number, refDelta: number): KameraDeger {
  const hy = 1.82 * Math.sqrt(eps * refEps);
  const hx = 1.82 * Math.sqrt(Math.min(delta, refDelta * 40) * refDelta);
  return aralikKamera(w, h, a, L, hx, hy);
}
