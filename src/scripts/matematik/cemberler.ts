// Düzlemde kapalı eğriler için karmaşık Fourier serisi (dönen çemberler / episikller).
// Yay uzunluğuna göre eşit N = 1024 örnekleme, 2'nin kuvveti kendi FFT'i, Parseval hatası ve işaretli alan.

export interface Nokta2B {
  x: number;
  y: number;
}

export interface CemberTerim {
  /** Frekans indeksi n ∈ [-N/2, N/2 - 1] */
  n: number;
  /** Gerçel kısım Re(c_n) */
  re: number;
  /** Sanal kısım Im(c_n) */
  im: number;
  /** Genlik |c_n| */
  genlik: number;
  /** Başlangıç açısı arg(c_n) (radyan) */
  faz: number;
}

export type HazirSekilId = 'kare' | 'yildiz' | 'kalp' | 'harf';

/**
 * Verilen noktaları uçları düz çizgiyle kapatarak yay uzunluğuna göre eşit aralıkla N noktaya örnekler.
 * Dönüş: [re, im] uzunluğu N olan iki Float64Array.
 */
export function yayOrnekle(noktalar: readonly Nokta2B[], N = 1024): { re: Float64Array; im: Float64Array } {
  const re = new Float64Array(N);
  const im = new Float64Array(N);
  const m = noktalar.length;
  if (m === 0) return { re, im };
  if (m === 1) {
    re.fill(noktalar[0].x);
    im.fill(noktalar[0].y);
    return { re, im };
  }

  // Kapalı çokgenin birikimli yay uzunluğu (son noktadan ilk noktaya düz kapanış dahil)
  const birikim = new Float64Array(m + 1);
  let toplam = 0;
  for (let i = 0; i < m; i++) {
    const p0 = noktalar[i];
    const p1 = noktalar[(i + 1) % m];
    toplam += Math.hypot(p1.x - p0.x, p1.y - p0.y);
    birikim[i + 1] = toplam;
  }

  if (toplam <= 1e-12) {
    re.fill(noktalar[0].x);
    im.fill(noktalar[0].y);
    return { re, im };
  }

  let seg = 0;
  for (let k = 0; k < N; k++) {
    const hedef = (toplam * k) / N;
    while (seg + 1 < m && birikim[seg + 1] < hedef) seg++;
    const s0 = birikim[seg];
    const s1 = birikim[seg + 1];
    const oran = s1 > s0 ? (hedef - s0) / (s1 - s0) : 0;
    const p0 = noktalar[seg];
    const p1 = noktalar[(seg + 1) % m];
    re[k] = p0.x + (p1.x - p0.x) * oran;
    im[k] = p0.y + (p1.y - p0.y) * oran;
  }

  return { re, im };
}

/**
 * Yerinde (in-place) 2'nin kuvveti radix-2 Cooley-Tukey FFT.
 * ters = false: X[m] = ∑ z_k e^{-2π i m k / N} (ileri).
 * ters = true : z[k] = (1/N) ∑ X_m e^{+2π i m k / N} (ters).
 */
export function fft(re: Float64Array, im: Float64Array, ters = false): void {
  const N = re.length;
  if (N <= 1 || (N & (N - 1)) !== 0) {
    throw new RangeError('FFT uzunluğu 2 nin kuvveti olmalıdır.');
  }

  // Bit tersleme permütasyonu
  for (let i = 1, j = 0; i < N; i++) {
    let bit = N >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const tr = re[i];
      re[i] = re[j];
      re[j] = tr;
      const ti = im[i];
      im[i] = im[j];
      im[j] = ti;
    }
  }

  const yon = ters ? 1 : -1;
  for (let boy = 2; boy <= N; boy <<= 1) {
    const yari = boy >> 1;
    const aciAdim = (yon * 2 * Math.PI) / boy;
    const wAdimRe = Math.cos(aciAdim);
    const wAdimIm = Math.sin(aciAdim);
    for (let bas = 0; bas < N; bas += boy) {
      let wRe = 1;
      let wIm = 0;
      for (let k = 0; k < yari; k++) {
        const u = bas + k;
        const v = u + yari;
        const vr = re[v] * wRe - im[v] * wIm;
        const vi = re[v] * wIm + im[v] * wRe;
        re[v] = re[u] - vr;
        im[v] = im[u] - vi;
        re[u] += vr;
        im[u] += vi;
        const yeniWRe = wRe * wAdimRe - wIm * wAdimIm;
        wIm = wRe * wAdimIm + wIm * wAdimRe;
        wRe = yeniWRe;
      }
    }
  }

  if (ters) {
    const invN = 1 / N;
    for (let i = 0; i < N; i++) {
      re[i] *= invN;
      im[i] *= invN;
    }
  }
}

/**
 * Doğrudan O(N²) DFT (yalnız test doğrulaması için): c_n = (1/N) ∑ z_k e^{-2π i n k / N}.
 */
export function dftDogrudan(re: Float64Array, im: Float64Array, n: number): { re: number; im: number } {
  const N = re.length;
  let rTop = 0;
  let iTop = 0;
  const k = (-2 * Math.PI * n) / N;
  for (let j = 0; j < N; j++) {
    const aci = k * j;
    const c = Math.cos(aci);
    const s = Math.sin(aci);
    rTop += re[j] * c - im[j] * s;
    iTop += re[j] * s + im[j] * c;
  }
  return { re: rTop / N, im: iTop / N };
}

/**
 * Örneklenmiş karmaşık diziden Fourier katsayılarını çıkarır (n = -N/2 .. N/2 - 1).
 * Sıra: n = 0 ilk sırada, ardından |c_n| büyükten küçüğe.
 */
export function katsayilar(reGiris: Float64Array, imGiris: Float64Array): CemberTerim[] {
  const N = reGiris.length;
  const re = reGiris.slice();
  const im = imGiris.slice();
  fft(re, im, false);

  const invN = 1 / N;
  const yari = N >> 1;
  const sonuc: CemberTerim[] = new Array(N);
  for (let m = 0; m < N; m++) {
    const n = m < yari ? m : m - N;
    const cr = re[m] * invN;
    const ci = im[m] * invN;
    sonuc[m] = {
      n,
      re: cr,
      im: ci,
      genlik: Math.hypot(cr, ci),
      faz: Math.atan2(ci, cr),
    };
  }

  // n = 0 her zaman başta, geri kalanlar |c_n| büyükten küçüğe
  sonuc.sort((a, b) => {
    if (a.n === 0) return -1;
    if (b.n === 0) return 1;
    return b.genlik - a.genlik || Math.abs(a.n) - Math.abs(b.n);
  });
  return sonuc;
}

/**
 * Seçili çemberlerle t ∈ [0, 1) anındaki uç noktayı hesaplar: z(t) = ∑ c_n e^{2π i n t}.
 * `secili` bir sayı (ilk M çember) ya da etkin indeks/frekans kümesi olabilir.
 */
export function topla(
  c: readonly CemberTerim[],
  secili: number | ReadonlySet<number>,
  t: number,
): Nokta2B {
  let x = 0;
  let y = 0;
  const ikiPiT = 2 * Math.PI * t;
  if (typeof secili === 'number') {
    const sinir = Math.min(c.length, Math.max(0, secili));
    for (let i = 0; i < sinir; i++) {
      const terim = c[i];
      const aci = ikiPiT * terim.n;
      const cs = Math.cos(aci);
      const sn = Math.sin(aci);
      x += terim.re * cs - terim.im * sn;
      y += terim.re * sn + terim.im * cs;
    }
  } else {
    for (let i = 0; i < c.length; i++) {
      const terim = c[i];
      if (!secili.has(terim.n)) continue;
      const aci = ikiPiT * terim.n;
      const cs = Math.cos(aci);
      const sn = Math.sin(aci);
      x += terim.re * cs - terim.im * sn;
      y += terim.re * sn + terim.im * cs;
    }
  }
  return { x, y };
}

/**
 * Parseval teoreminden ortalama karekök uzaklık hatası (RMS):
 * atılan katsayıların |c_n|² toplamının karekökü.
 */
export function hata(c: readonly CemberTerim[], M: number): number {
  const sinir = Math.min(c.length, Math.max(0, M));
  let atilan = 0;
  for (let i = sinir; i < c.length; i++) {
    const t = c[i];
    atilan += t.re * t.re + t.im * t.im;
  }
  return Math.sqrt(Math.max(0, atilan));
}

/** Kapalı frekanslar hariç bırakıldığında Parseval RMS hatası. */
export function hataKapalilarla(c: readonly CemberTerim[], M: number, kapali: ReadonlySet<number>): number {
  const sinir = Math.min(c.length, Math.max(0, M));
  let atilan = 0;
  for (let i = 0; i < c.length; i++) {
    const t = c[i];
    if (i >= sinir || kapali.has(t.n)) {
      atilan += t.re * t.re + t.im * t.im;
    }
  }
  return Math.sqrt(Math.max(0, atilan));
}

/** İşaretli alan: A = π ∑ n |c_n|² (saat yönünün tersi pozitif). */
export function alan(c: readonly CemberTerim[]): number {
  let top = 0;
  for (let i = 0; i < c.length; i++) {
    const t = c[i];
    top += t.n * (t.re * t.re + t.im * t.im);
  }
  return Math.PI * top;
}

/** Bütün çemberlerle (veya sıralı diziden) ters FFT ile noktaları yeniden kurar. */
export function yenidenKur(c: readonly CemberTerim[]): { re: Float64Array; im: Float64Array } {
  const N = c.length;
  const re = new Float64Array(N);
  const im = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const t = c[i];
    const m = t.n >= 0 ? t.n : t.n + N;
    re[m] = t.re * N;
    im[m] = t.im * N;
  }
  fft(re, im, true);
  return { re, im };
}

// ============================================================================
//  Hazır eğriler (yazı tipinden alınmaz, kendi koordinatlarımız)
// ============================================================================

export function hazirSekil(id: HazirSekilId): Nokta2B[] {
  if (id === 'kare') {
    // Köşesi (1, -1)'den başlayıp saat yönünün tersine, yarı kenar 1
    return [
      { x: 1, y: -1 },
      { x: 1, y: 1 },
      { x: -1, y: 1 },
      { x: -1, y: -1 },
    ];
  }
  if (id === 'yildiz') {
    const pts: Nokta2B[] = [];
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 1.15 : 0.46;
      const aci = Math.PI * 0.5 + (i * Math.PI) / 5;
      pts.push({ x: r * Math.cos(aci), y: r * Math.sin(aci) });
    }
    return pts;
  }
  if (id === 'kalp') {
    const pts: Nokta2B[] = [];
    const M = 256;
    for (let i = 0; i < M; i++) {
      const th = (2 * Math.PI * i) / M;
      const st = Math.sin(th);
      const x = (16 * st * st * st) / 16;
      const y = (13 * Math.cos(th) - 5 * Math.cos(2 * th) - 2 * Math.cos(3 * th) - Math.cos(4 * th)) / 16 + 0.12;
      pts.push({ x, y });
    }
    return pts;
  }
  // Blok "F" harfinin kapalı çevresi (saat yönünün tersine, 10 köşe)
  return [
    { x: -0.65, y: -1.0 },
    { x: -0.22, y: -1.0 },
    { x: -0.22, y: -0.18 },
    { x: 0.48, y: -0.18 },
    { x: 0.48, y: 0.22 },
    { x: -0.22, y: 0.22 },
    { x: -0.22, y: 0.62 },
    { x: 0.68, y: 0.62 },
    { x: 0.68, y: 1.0 },
    { x: -0.65, y: 1.0 },
  ];
}
