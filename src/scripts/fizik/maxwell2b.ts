// İki boyutlu Yee ızgarası FDTD Maxwell çözücüsü (TM_z kip: E_z, H_x, H_y; c = 1, dx = dy = 1, dt = 0,5).
// Kenarlarda bölünmüş alanlı (split-field) eşleştirilmiş soğurucu katman (PML) bulunur.
// Bütün alan dizileri Float32Array olarak bir kez ayrılır.

export const MALZEME_BOS = 0;
export const MALZEME_CAM = 1;
export const MALZEME_METAL = 2;
export const MALZEME_SOGURUCU = 3;

export type KaynakTuru = 'nokta' | 'duz-dalga' | 'darbe';

export interface Kaynak {
  tur: KaynakTuru;
  /** Hücre koordinatı (duz-dalga için x kolonu) */
  x: number;
  y: number;
  /** Dalga boyu (hücre cinsinden, c = 1 olduğundan T = dalgaBoyu) */
  dalgaBoyu: number;
  /** Faz (radyan) */
  faz: number;
  /** Genlik */
  genlik: number;
  /** Düz dalga için y aralığı [y0, y1] (verilmezse iç alanın tamamı) */
  y0?: number;
  y1?: number;
  /** Darbe merkezi adımı (darbe türü için) */
  t0?: number;
  /** Darbe genişliği (darbe türü için, adım cinsinden) */
  genislik?: number;
}

export interface MaxwellAyar {
  nx?: number;
  ny?: number;
  /** Kenar soğurucu katman kalınlığı (hücre, en az 16) */
  katman?: number;
  /** Çeyrek dalga/PML en büyük iletkenliği */
  pmlSigma?: number;
  /** E_z² zaman ortalaması sönüm katsayısı */
  ortAlfa?: number;
}

export interface MaxwellDurum {
  readonly nx: number;
  readonly ny: number;
  readonly n: number;
  readonly dt: number;
  readonly katman: number;
  adimSayisi: number;
  zaman: number;

  // Alanlar (bir kez ayrılır)
  readonly ez: Float32Array;
  readonly ezx: Float32Array;
  readonly ezy: Float32Array;
  readonly hx: Float32Array;
  readonly hy: Float32Array;
  readonly ortEz2: Float32Array;

  // Malzeme haritası
  readonly malzeme: Uint8Array;
  /** Bağıl dielektrik sabiti ε = n² */
  readonly eps: Float32Array;
  /** Kullanıcı soğurucusu iletkenliği σ_m */
  readonly sigmaM: Float32Array;

  // Kenar PML 1B profilleri (uzunluk nx ve ny)
  readonly pmlExA: Float32Array;
  readonly pmlExB: Float32Array;
  readonly pmlEyA: Float32Array;
  readonly pmlEyB: Float32Array;
  readonly pmlHxA: Float32Array;
  readonly pmlHxB: Float32Array;
  readonly pmlHyA: Float32Array;
  readonly pmlHyB: Float32Array;
  readonly pmlSigX: Float32Array;
  readonly pmlSigY: Float32Array;

  ortAlfa: number;
}

const DT = 0.5;

/** 1B PML profili: kenarlarda kübik artış, iç bölgede 0. */
function pmlProfilDoldur(boy: number, katman: number, sigmaMaks: number, cikti: Float32Array): void {
  cikti.fill(0);
  const w = Math.min(katman, Math.floor(boy / 3));
  if (w <= 0) return;
  for (let i = 0; i < w; i++) {
    const u = (w - i) / w;
    const s = sigmaMaks * u * u * u;
    cikti[i] = s;
    cikti[boy - 1 - i] = s;
  }
}

export function maxwellKur(ayar: MaxwellAyar = {}): MaxwellDurum {
  const nx = ayar.nx ?? 420;
  const ny = ayar.ny ?? 220;
  const n = nx * ny;
  const katman = Math.max(16, ayar.katman ?? 20);
  const pmlSigma = ayar.pmlSigma ?? 0.85;
  const ortAlfa = ayar.ortAlfa ?? 0.018;

  const eps = new Float32Array(n);
  eps.fill(1);

  const pmlSigX = new Float32Array(nx);
  const pmlSigY = new Float32Array(ny);
  pmlProfilDoldur(nx, katman, pmlSigma, pmlSigX);
  pmlProfilDoldur(ny, katman, pmlSigma, pmlSigY);

  // Yarım hücre kayık H profilleri
  const pmlHxA = new Float32Array(ny);
  const pmlHxB = new Float32Array(ny);
  const pmlHyA = new Float32Array(nx);
  const pmlHyB = new Float32Array(nx);
  const pmlExA = new Float32Array(nx);
  const pmlExB = new Float32Array(nx);
  const pmlEyA = new Float32Array(ny);
  const pmlEyB = new Float32Array(ny);

  for (let i = 0; i < nx; i++) {
    const sE = pmlSigX[i];
    const aE = 0.5 * DT * sE;
    pmlExA[i] = (1 - aE) / (1 + aE);
    pmlExB[i] = DT / (1 + aE);

    const sH = i + 1 < nx ? 0.5 * (pmlSigX[i] + pmlSigX[i + 1]) : pmlSigX[i];
    const aH = 0.5 * DT * sH;
    pmlHyA[i] = (1 - aH) / (1 + aH);
    pmlHyB[i] = DT / (1 + aH);
  }
  for (let j = 0; j < ny; j++) {
    const sE = pmlSigY[j];
    const aE = 0.5 * DT * sE;
    pmlEyA[j] = (1 - aE) / (1 + aE);
    pmlEyB[j] = DT / (1 + aE);

    const sH = j + 1 < ny ? 0.5 * (pmlSigY[j] + pmlSigY[j + 1]) : pmlSigY[j];
    const aH = 0.5 * DT * sH;
    pmlHxA[j] = (1 - aH) / (1 + aH);
    pmlHxB[j] = DT / (1 + aH);
  }

  return {
    nx,
    ny,
    n,
    dt: DT,
    katman,
    adimSayisi: 0,
    zaman: 0,
    ez: new Float32Array(n),
    ezx: new Float32Array(n),
    ezy: new Float32Array(n),
    hx: new Float32Array(n),
    hy: new Float32Array(n),
    ortEz2: new Float32Array(n),
    malzeme: new Uint8Array(n),
    eps,
    sigmaM: new Float32Array(n),
    pmlExA,
    pmlExB,
    pmlEyA,
    pmlEyB,
    pmlHxA,
    pmlHxB,
    pmlHyA,
    pmlHyB,
    pmlSigX,
    pmlSigY,
    ortAlfa,
  };
}

/** Alanları ve ortalamayı sıfırlar (malzeme haritası kalır). */
export function alanlariTemizle(d: MaxwellDurum): void {
  d.ez.fill(0);
  d.ezx.fill(0);
  d.ezy.fill(0);
  d.hx.fill(0);
  d.hy.fill(0);
  d.ortEz2.fill(0);
  d.adimSayisi = 0;
  d.zaman = 0;
}

/** Bütün malzemeleri boşaltır (alanlar kalır). */
export function malzemeleriTemizle(d: MaxwellDurum): void {
  d.malzeme.fill(MALZEME_BOS);
  d.eps.fill(1);
  d.sigmaM.fill(0);
}

/** Tek bir hücreye malzeme yazar. */
export function hucreKoy(d: MaxwellDurum, x: number, y: number, tur: number, nIndis = 1.5, sigma = 0.18): void {
  if (x < 0 || x >= d.nx || y < 0 || y >= d.ny) return;
  const idx = y * d.nx + x;
  d.malzeme[idx] = tur;
  if (tur === MALZEME_CAM) {
    d.eps[idx] = nIndis * nIndis;
    d.sigmaM[idx] = 0;
  } else if (tur === MALZEME_METAL) {
    d.eps[idx] = 1;
    d.sigmaM[idx] = 0;
    d.ez[idx] = 0;
    d.ezx[idx] = 0;
    d.ezy[idx] = 0;
  } else if (tur === MALZEME_SOGURUCU) {
    d.eps[idx] = 1;
    d.sigmaM[idx] = sigma;
  } else {
    d.eps[idx] = 1;
    d.sigmaM[idx] = 0;
  }
}

/** Dikdörtgen bölgeye malzeme koyar ([x0, x1) × [y0, y1)). */
export function dikdortgenKoy(
  d: MaxwellDurum,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  tur: number,
  nIndis = 1.5,
  sigma = 0.18,
): void {
  const ix0 = Math.max(0, Math.floor(x0));
  const ix1 = Math.min(d.nx, Math.ceil(x1));
  const iy0 = Math.max(0, Math.floor(y0));
  const iy1 = Math.min(d.ny, Math.ceil(y1));
  for (let y = iy0; y < iy1; y++) {
    for (let x = ix0; x < ix1; x++) {
      hucreKoy(d, x, y, tur, nIndis, sigma);
    }
  }
}

/** Daire fırça ile malzeme boyar. */
export function daireBoya(
  d: MaxwellDurum,
  cx: number,
  cy: number,
  yaricap: number,
  tur: number,
  nIndis = 1.5,
  sigma = 0.18,
): void {
  const r2 = yaricap * yaricap;
  const x0 = Math.max(0, Math.floor(cx - yaricap));
  const x1 = Math.min(d.nx - 1, Math.ceil(cx + yaricap));
  const y0 = Math.max(0, Math.floor(cy - yaricap));
  const y1 = Math.min(d.ny - 1, Math.ceil(cy + yaricap));
  for (let y = y0; y <= y1; y++) {
    const dy = y - cy;
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx;
      if (dx * dx + dy * dy <= r2) {
        hucreKoy(d, x, y, tur, nIndis, sigma);
      }
    }
  }
}

/** İki kesişen çemberden dışbükey cam mercek çizer. */
export function mercekKoy(
  d: MaxwellDurum,
  cx: number,
  cy: number,
  yariYukseklik: number,
  yariKalinlik: number,
  nIndis: number,
): void {
  // Yay yarıçapı: R = (h² + t²) / (2t)
  const R = (yariYukseklik * yariYukseklik + yariKalinlik * yariKalinlik) / (2 * yariKalinlik);
  const cSol = cx + (R - yariKalinlik);
  const cSag = cx - (R - yariKalinlik);
  const R2 = R * R;
  const x0 = Math.max(0, Math.floor(cx - yariKalinlik - 1));
  const x1 = Math.min(d.nx - 1, Math.ceil(cx + yariKalinlik + 1));
  const y0 = Math.max(0, Math.floor(cy - yariYukseklik - 1));
  const y1 = Math.min(d.ny - 1, Math.ceil(cy + yariYukseklik + 1));
  for (let y = y0; y <= y1; y++) {
    const dy2 = (y - cy) * (y - cy);
    for (let x = x0; x <= x1; x++) {
      const d1 = (x - cSol) * (x - cSol) + dy2;
      const d2 = (x - cSag) * (x - cSag) + dy2;
      if (d1 <= R2 && d2 <= R2) {
        hucreKoy(d, x, y, MALZEME_CAM, nIndis);
      }
    }
  }
}

/** Kaynağın anlık değerini hesaplar (yumuşak açılışlı sinüs ya da Gauss darbesi). */
export function kaynakDegeri(k: Kaynak, adim: number, t: number): number {
  if (k.tur === 'darbe') {
    const t0 = k.t0 ?? 40;
    const w = k.genislik ?? 10;
    const u = (adim - t0) / w;
    return k.genlik * Math.exp(-0.5 * u * u);
  }
  const periyot = Math.max(4, k.dalgaBoyu);
  const acilis = Math.min(1, t / (1.5 * periyot));
  // Yumuşak açılış (smoothstep) ani basamak gürültüsünü önler
  const zarf = acilis * acilis * (3 - 2 * acilis);
  return k.genlik * zarf * Math.sin((2 * Math.PI * t) / periyot + k.faz);
}

/** Bir FDTD zaman adımı ilerler (Δt = 0,5). */
export function maxwellAdim(d: MaxwellDurum, kaynaklar: readonly Kaynak[] = []): void {
  const {
    nx,
    ny,
    dt,
    ez,
    ezx,
    ezy,
    hx,
    hy,
    ortEz2,
    malzeme,
    eps,
    sigmaM,
    pmlExA,
    pmlExB,
    pmlEyA,
    pmlEyB,
    pmlHxA,
    pmlHxB,
    pmlHyA,
    pmlHyB,
    pmlSigX,
    pmlSigY,
    ortAlfa,
  } = d;

  // 1) H_x güncelle: ∂t H_x = -∂y E_z - σ*_y H_x
  const ny1 = ny - 1;
  const nx1 = nx - 1;
  for (let j = 0; j < ny1; j++) {
    const satir = j * nx;
    const alt = satir + nx;
    const aH = pmlHxA[j];
    const bH = pmlHxB[j];
    for (let i = 0; i < nx; i++) {
      const idx = satir + i;
      hx[idx] = aH * hx[idx] - bH * (ez[alt + i] - ez[idx]);
    }
  }

  // 2) H_y güncelle: ∂t H_y = +∂x E_z - σ*_x H_y
  for (let j = 0; j < ny; j++) {
    const satir = j * nx;
    for (let i = 0; i < nx1; i++) {
      const idx = satir + i;
      hy[idx] = pmlHyA[i] * hy[idx] + pmlHyB[i] * (ez[idx + 1] - ez[idx]);
    }
  }

  // 3) E_z = E_zx + E_zy güncelle
  const birEksiAlfa = 1 - ortAlfa;
  for (let j = 1; j < ny1; j++) {
    const satir = j * nx;
    const ust = satir - nx;
    const eyA = pmlEyA[j];
    const eyB = pmlEyB[j];
    const sy = pmlSigY[j];
    for (let i = 1; i < nx1; i++) {
      const idx = satir + i;
      if (malzeme[idx] === MALZEME_METAL) {
        ezx[idx] = 0;
        ezy[idx] = 0;
        ez[idx] = 0;
        ortEz2[idx] *= birEksiAlfa;
        continue;
      }

      const dHy = hy[idx] - hy[idx - 1];
      const dHx = hx[idx] - hx[ust + i];
      const invEps = 1 / eps[idx];
      const sm = sigmaM[idx];

      let nxVal: number;
      let nyVal: number;
      if (sm === 0) {
        // Dielektrikte σ_pml/ε = σ*_pml seçimiyle PML empedansı korunur
        nxVal = pmlExA[i] * ezx[idx] + pmlExB[i] * invEps * dHy;
        nyVal = eyA * ezy[idx] - eyB * invEps * dHx;
      } else {
        const ax = 0.5 * dt * (pmlSigX[i] + sm * invEps);
        const ay = 0.5 * dt * (sy + sm * invEps);
        nxVal = ((1 - ax) * ezx[idx] + dt * invEps * dHy) / (1 + ax);
        nyVal = ((1 - ay) * ezy[idx] - dt * invEps * dHx) / (1 + ay);
      }

      ezx[idx] = nxVal;
      ezy[idx] = nyVal;
      const val = nxVal + nyVal;
      ez[idx] = val;
      ortEz2[idx] = birEksiAlfa * ortEz2[idx] + ortAlfa * val * val;
    }
  }

  d.adimSayisi++;
  d.zaman = d.adimSayisi * dt;

  // 4) Yumuşak kaynaklar (yansıyan dalgalar kaynaktan bozulmadan geçer)
  for (let kIdx = 0; kIdx < kaynaklar.length; kIdx++) {
    const k = kaynaklar[kIdx];
    const val = kaynakDegeri(k, d.adimSayisi, d.zaman);
    if (k.tur === 'duz-dalga' || (k.y0 !== undefined && k.y1 !== undefined)) {
      const ix = Math.max(1, Math.min(nx - 2, Math.round(k.x)));
      const iy0 = Math.max(1, Math.min(ny - 2, Math.round(k.y0 ?? d.katman)));
      const iy1 = Math.max(iy0, Math.min(ny - 2, Math.round(k.y1 ?? ny - 1 - d.katman)));
      for (let j = iy0; j <= iy1; j++) {
        const idx = j * nx + ix;
        if (malzeme[idx] === MALZEME_METAL) continue;
        ezx[idx] += 0.5 * val;
        ezy[idx] += 0.5 * val;
        ez[idx] = ezx[idx] + ezy[idx];
      }
    } else {
      const ix = Math.max(1, Math.min(nx - 2, Math.round(k.x)));
      const iy = Math.max(1, Math.min(ny - 2, Math.round(k.y)));
      const idx = iy * nx + ix;
      if (malzeme[idx] !== MALZEME_METAL) {
        ezx[idx] += 0.5 * val;
        ezy[idx] += 0.5 * val;
        ez[idx] = ezx[idx] + ezy[idx];
      }
    }
  }
}
