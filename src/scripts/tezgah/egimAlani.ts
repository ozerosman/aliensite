// Diferansiyel denklem (y' = f(x, y)) ve eğim alanı hesabı: Euler ve RK4.
// İfadeler src/scripts/mat ile ayrıştırılır ve derlenir; eval kullanılmaz.
import { derle, MatHata } from '../mat/index.ts';

export type EgimFonksiyonu = (x: number, y: number) => number;
export type Yontem = 'rk4' | 'euler';

export interface CozumSinir {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
}

export interface Nokta {
  x: number;
  y: number;
}

export interface HazirDenklem {
  id: string;
  ifade: string;
  etiket: string;
  gorunum: [number, number, number, number]; // xMin, xMax, yMin, yMax
  baslangic: [number, number];
}

export const HAZIR_DENKLEMLER: readonly HazirDenklem[] = [
  { id: 'ustel', ifade: 'y', etiket: 'y', gorunum: [-3, 3, -3, 5], baslangic: [0, 1] },
  { id: 'dogrusal', ifade: 'x - y', etiket: 'x − y', gorunum: [-3, 5, -3, 5], baslangic: [0, 1] },
  { id: 'lojistik', ifade: 'y*(1-y)', etiket: 'y(1 − y)', gorunum: [-1, 6, -0.5, 1.6], baslangic: [0, 0.1] },
  { id: 'salinim', ifade: 'sin(x)*y', etiket: 'sin(x)·y', gorunum: [-6, 6, -3, 3], baslangic: [0, 1] },
  { id: 'sert', ifade: '-20*y', etiket: '−20y', gorunum: [-0.2, 1.4, -2, 3], baslangic: [0, 1] },
];

/** Kullanıcı ifadesini y' = f(x, y) fonksiyonuna derler (eval yok). */
export function denklemDerle(kaynak: string): { f: EgimFonksiyonu; kaynak: string } {
  const temiz = kaynak.trim();
  if (!temiz) throw new MatHata('Denklem boş bırakılamaz.', 0, 0, kaynak);
  const d = derle(temiz, { degiskenler: ['x', 'y'] });
  const f: EgimFonksiyonu = (x: number, y: number) => {
    try {
      const sonuc = d.hesapla({ x, y });
      return typeof sonuc === 'number' && Number.isFinite(sonuc) ? sonuc : NaN;
    } catch {
      return NaN;
    }
  };
  return { f, kaynak: temiz };
}

/** Tek Euler adımı. */
export function eulerAdim(f: EgimFonksiyonu, x: number, y: number, h: number): number {
  const k1 = f(x, y);
  if (!Number.isFinite(k1)) return NaN;
  return y + h * k1;
}

/** Tek 4. derece Runge–Kutta adımı. */
export function rk4Adim(f: EgimFonksiyonu, x: number, y: number, h: number): number {
  const k1 = f(x, y);
  if (!Number.isFinite(k1)) return NaN;
  const k2 = f(x + 0.5 * h, y + 0.5 * h * k1);
  if (!Number.isFinite(k2)) return NaN;
  const k3 = f(x + 0.5 * h, y + 0.5 * h * k2);
  if (!Number.isFinite(k3)) return NaN;
  const k4 = f(x + h, y + h * k3);
  if (!Number.isFinite(k4)) return NaN;
  return y + (h / 6) * (k1 + 2 * k2 + 2 * k3 + k4);
}

/**
 * (x0, y0) noktasından `yon` (+1 sağa, -1 sola) yönünde y' = f(x, y) denklemini çözer.
 * Değer sonsuza giderse, tanımsızsa ya da sınırın dışına çıkarsa orada durur.
 */
export function cozum(
  f: EgimFonksiyonu,
  x0: number,
  y0: number,
  h: number,
  sinir: CozumSinir,
  yon: 1 | -1,
  yontem: Yontem = 'rk4',
  maksAdim = 20_000,
): Nokta[] {
  const adimBoyu = Math.abs(h);
  if (!(adimBoyu > 0) || !Number.isFinite(x0) || !Number.isFinite(y0)) return [];
  if (y0 < sinir.yMin || y0 > sinir.yMax) return [];

  const noktalar: Nokta[] = [{ x: x0, y: y0 }];
  const xHedef = yon > 0 ? sinir.xMax : sinir.xMin;
  if ((yon > 0 && x0 >= xHedef) || (yon < 0 && x0 <= xHedef)) return noktalar;

  const tek = yontem === 'euler' ? eulerAdim : rk4Adim;
  let x = x0;
  let y = y0;

  for (let i = 1; i <= maksAdim; i++) {
    const kalan = Math.abs(xHedef - x);
    if (kalan <= 1e-12 * Math.max(1, adimBoyu)) break;

    const buH = kalan < adimBoyu * (1 - 1e-9) ? kalan : adimBoyu;
    const s = yon * buH;
    const xYeni = kalan <= adimBoyu * (1 + 1e-9) ? xHedef : x0 + yon * i * adimBoyu;
    const yYeni = tek(f, x, y, s);

    if (!Number.isFinite(yYeni) || yYeni < sinir.yMin || yYeni > sinir.yMax) {
      break;
    }

    // Patlama/dik asimptot koruması: tek adımda türev aşırı büyüyorsa sınırı aşma
    const egimYeni = f(xYeni, yYeni);
    if (!Number.isFinite(egimYeni) || Math.abs(egimYeni) > 1e8) {
      break;
    }

    noktalar.push({ x: xYeni, y: yYeni });
    x = xYeni;
    y = yYeni;

    if (x === xHedef) break;
  }

  return noktalar;
}

/** İki yönü birleştirip soldan sağa sıralı tam eğri döndürür. */
export function ikiYonluCozum(
  f: EgimFonksiyonu,
  x0: number,
  y0: number,
  h: number,
  sinir: CozumSinir,
  yontem: Yontem = 'rk4',
): { sol: Nokta[]; sag: Nokta[] } {
  const sol = cozum(f, x0, y0, h, sinir, -1, yontem);
  const sag = cozum(f, x0, y0, h, sinir, 1, yontem);
  return { sol, sag };
}
