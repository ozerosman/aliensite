// Lojistik harita x_{n+1} = r · x_n · (1 − x_n): yörünge, periyot, Lyapunov üssü,
// süper kararlı kökler, Feigenbaum oranları, çatallanma sütunu ve Mandelbrot omurgası dönüşümü.

export const R_MIN = 0;
export const R_MAX = 4;
/** Isınma başlangıcı. 0,5 olmaz: r = 4'te 0,5 → 1 → 0 diye sıfıra düşer ve kaos görünmez. */
const X_BASLANGIC = 0.3141592653589793;
export const FEIGENBAUM_DELTA = 4.66920160910299;
/** Çift duyarlık (IEEE-754 float64) yakınlaştırma üst sınırı (yaklaşık 10^13 kat). */
export const CIFT_DUYARLIK_MAKS_BUYUTME = 1e13;

/** Tek adım: f_r(x) = r · x · (1 − x). */
export function lojistikAdim(r: number, x: number): number {
  return r * x * (1 - x);
}

/** x_0'dan başlayarak n adım boyunca yörüngeyi (n + 1 eleman) döndürür. */
export function yorunge(r: number, x0: number, n: number): Float64Array {
  const adim = Math.max(0, Math.floor(n));
  const out = new Float64Array(adim + 1);
  let x = x0;
  out[0] = x;
  for (let i = 1; i <= adim; i++) {
    x = r * x * (1 - x);
    out[i] = x;
  }
  return out;
}

/**
 * Verilen r değerinde yörüngenin oturduğu periyodu bulur (en çok 64; 1e-9 içinde tekrar).
 * Periyot bulunamazsa (kaos ya da > 64) 0 döner.
 */
export function periyot(r: number, enCok = 64, tol = 1e-9, isinma = 6000): number {
  let x = X_BASLANGIC;
  for (let i = 0; i < isinma; i++) {
    x = r * x * (1 - x);
  }
  const ref = x;
  for (let p = 1; p <= enCok; p++) {
    x = r * x * (1 - x);
    if (Math.abs(x - ref) <= tol) return p;
  }
  return 0;
}

/** Periyodik yörüngenin oturduğu sıralı benzersiz değerler (kaosta boş dizi). */
export function oturduguYerler(r: number, enCok = 64, tol = 1e-9, isinma = 8000): number[] {
  let x = X_BASLANGIC;
  for (let i = 0; i < isinma; i++) {
    x = r * x * (1 - x);
  }
  const ref = x;
  const noktalar: number[] = [];
  for (let p = 1; p <= enCok; p++) {
    noktalar.push(x);
    x = r * x * (1 - x);
    if (Math.abs(x - ref) <= tol) {
      noktalar.sort((a, b) => a - b);
      return noktalar;
    }
  }
  return [];
}

/**
 * Lyapunov üssü λ(r) = ⟨ln |r(1 − 2x)|⟩.
 * İrrasyonel başlangıç noktası r = 4'teki rasyonel ön-periyodik tuzaklardan (0,5 → 1 → 0) kaçınır.
 */
export function lyapunov(r: number, ornek = 12000, isinma = 2000): number {
  if (r <= 0) return -Infinity;
  let x = X_BASLANGIC;
  for (let i = 0; i < isinma; i++) {
    x = r * x * (1 - x);
  }
  let top = 0;
  for (let i = 0; i < ornek; i++) {
    const turev = Math.abs(r * (1 - 2 * x));
    top += Math.log(turev > 1e-300 ? turev : 1e-300);
    x = r * x * (1 - x);
  }
  return top / ornek;
}

/** f_r^{m}(0,5) − 0,5 değeri (süper kararlı nokta denklemi). */
function superKararliFark(r: number, m: number): number {
  let x = 0.5;
  for (let i = 0; i < m; i++) {
    x = r * x * (1 - x);
  }
  return x - 0.5;
}

function ikiyeBol(f: (r: number) => number, a: number, b: number, adim = 70): number {
  let sol = a;
  let sag = b;
  let fSol = f(sol);
  for (let i = 0; i < adim; i++) {
    const orta = 0.5 * (sol + sag);
    const fOrta = f(orta);
    if (fOrta === 0 || sag - sol < 1e-15) return orta;
    if ((fSol < 0 && fOrta < 0) || (fSol > 0 && fOrta > 0)) {
      sol = orta;
      fSol = fOrta;
    } else {
      sag = orta;
    }
  }
  return 0.5 * (sol + sag);
}

/**
 * Süper kararlı periyot-2^k köklerini (f_r^{2^k}(1/2) = 1/2) sayısal olarak bulur.
 * k = 0 → 2 · k = 1 → 3,236068 · k = 2 → 3,498562 · k = 3 → 3,554641 · k = 4 → 3,566667.
 */
export function superKararliKokler(adet = 5): number[] {
  const kokler: number[] = [];
  if (adet <= 0) return kokler;
  kokler.push(2.0); // k = 0: r/4 = 1/2 → r = 2

  for (let k = 1; k < adet; k++) {
    const m = 1 << k;
    const f = (r: number) => superKararliFark(r, m);
    let a: number;
    let b: number;
    if (k === 1) {
      a = 3.05;
      b = 3.4;
    } else {
      const prev = kokler[k - 1];
      const delta = prev - kokler[k - 2];
      // 1/δ ≈ 0,214; [0,15·Δ, 0,30·Δ] aralığı alt ve üst kökleri dışlayarak tek kökü çerçeveler
      a = prev + 0.15 * delta;
      b = prev + 0.3 * delta;
    }

    // İşaret değişimini tara ve ikiye bölme ile 1e-14 duyarlığa indir
    const parca = 64;
    let sol = a;
    let fSol = f(sol);
    let bulundu = false;
    for (let i = 1; i <= parca; i++) {
      const sag = a + ((b - a) * i) / parca;
      const fSag = f(sag);
      if (fSol === 0) {
        kokler.push(sol);
        bulundu = true;
        break;
      }
      if ((fSol < 0 && fSag > 0) || (fSol > 0 && fSag < 0)) {
        kokler.push(ikiyeBol(f, sol, sag));
        bulundu = true;
        break;
      }
      sol = sag;
      fSol = fSag;
    }
    if (!bulundu) break;
  }
  return kokler;
}

export interface FeigenbaumSonuc {
  /** Süper kararlı kökler r_0, r_1, ... */
  readonly kokler: number[];
  /** Ardışık aralık oranları δ_k = (r_k − r_{k−1}) / (r_{k+1} − r_k) */
  readonly oranlar: number[];
  /** En son oranın kestirimi */
  readonly sonOran: number;
}

/** Süper kararlı köklerden Feigenbaum δ oranlarını hesaplar. */
export function feigenbaum(kokAdet = 5): FeigenbaumSonuc {
  const kokler = superKararliKokler(kokAdet);
  const oranlar: number[] = [];
  for (let k = 1; k + 1 < kokler.length; k++) {
    const ust = kokler[k] - kokler[k - 1];
    const alt = kokler[k + 1] - kokler[k];
    if (alt > 0) oranlar.push(ust / alt);
  }
  return {
    kokler,
    oranlar,
    sonOran: oranlar[oranlar.length - 1] ?? FEIGENBAUM_DELTA,
  };
}

/** Lojistik haritadan Mandelbrot gerçek eksenine tam eşlenik dönüşümü: c = r/2 − r²/4. */
export function mandelbrotC(r: number): number {
  return 0.5 * r - 0.25 * r * r;
}

/** Mandelbrot kümesi kaçış adımı (z → z² + c); küme içindeyse maksAdim döner. */
export function mandelbrotKacis(cr: number, ci: number, maksAdim = 64): number {
  let zr = 0;
  let zi = 0;
  for (let i = 0; i < maksAdim; i++) {
    const zr2 = zr * zr;
    const zi2 = zi * zi;
    if (zr2 + zi2 > 4) return i;
    zi = 2 * zr * zi + ci;
    zr = zr2 - zi2 + cr;
  }
  return maksAdim;
}

/**
 * Çatallanma haritasının tek r sütunu için dikey [xMin, xMax] kutu sayılarını doldurur.
 * Dönen değer sütundaki en yüksek sayım (logaritmik parlaklık normalleştirme için).
 */
export function haritaSutunDoldur(
  r: number,
  xMin: number,
  xMax: number,
  sayim: Uint32Array,
  isinma: number,
  ornek: number,
): number {
  sayim.fill(0);
  const yukseklik = sayim.length;
  const span = xMax - xMin;
  if (yukseklik === 0 || span <= 0 || r < 0 || r > 4) return 0;

  let x = X_BASLANGIC;
  for (let i = 0; i < isinma; i++) {
    x = r * x * (1 - x);
  }
  const invSpan = yukseklik / span;
  let enCok = 0;
  for (let i = 0; i < ornek; i++) {
    x = r * x * (1 - x);
    if (x >= xMin && x <= xMax) {
      // xMax üstte (satır 0), xMin altta (satır yukseklik - 1)
      let row = Math.floor((xMax - x) * invSpan);
      if (row < 0) row = 0;
      else if (row >= yukseklik) row = yukseklik - 1;
      const v = sayim[row] + 1;
      sayim[row] = v;
      if (v > enCok) enCok = v;
    }
  }
  return enCok;
}
