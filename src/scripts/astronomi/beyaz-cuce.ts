// Beyaz cüce iç yapısı ve Chandrasekhar sınırı (SI; sıfır sıcaklık, dönmeyen, Newton çekimi).
// Dejenere elektron gazı: ρ = B x³, P = A [x(2x² - 3)√(1 + x²) + 3 arsinh(x)].

export const H_PLANCK = 6.62607015e-34;
export const HBAR = H_PLANCK / (2 * Math.PI);
export const C_ISIK = 299792458;
export const M_ELEKTRON = 9.1093837015e-31;
export const M_U = 1.66053907e-27;
export const G_SI = 6.6743e-11;
export const M_GUNES = 1.98841e30;
export const R_DUNYA_KM = 6371;

/** Basınç katsayısı A = π m_e⁴ c⁵ / (3 h³) (Pa). */
export const KATSAYI_A = (Math.PI * M_ELEKTRON ** 4 * C_ISIK ** 5) / (3 * H_PLANCK ** 3);

/** Yoğunluk katsayısı B(μ_e) = 8π (m_e c)³ μ_e m_u / (3 h³) (kg/m³). */
export function katsayiB(muE = 2): number {
  return (8 * Math.PI * (M_ELEKTRON * C_ISIK) ** 3 * muE * M_U) / (3 * H_PLANCK ** 3);
}

/** Chandrasekhar kütle sınırı (Güneş kütlesi cinsinden). */
export function chandrasekharSiniri(muE = 2): number {
  const mKg = 2.01824 * (Math.sqrt(3 * Math.PI) / 2) * Math.pow((HBAR * C_ISIK) / G_SI, 1.5) / (muE * M_U) ** 2;
  return mKg / M_GUNES;
}

/** Dejenere elektron basıncı P(x) (Pa). Küçük x'te yuvarlama bozulmasını önlemek için seri kullanır. */
export function basincP(x: number): number {
  if (x <= 0) return 0;
  if (x < 0.02) {
    const x2 = x * x;
    const x5 = x2 * x2 * x;
    return KATSAYI_A * x5 * (8 / 5 - (4 / 7) * x2 + (1 / 3) * x2 * x2);
  }
  return KATSAYI_A * (x * (2 * x * x - 3) * Math.sqrt(1 + x * x) + 3 * Math.asinh(x));
}

/** dP / dx = 8 A x⁴ / √(1 + x²). */
export function dPdx(x: number): number {
  return (8 * KATSAYI_A * x * x * x * x) / Math.sqrt(1 + x * x);
}

/** Elektron Fermi hızı v_F / c = x / √(1 + x²). */
export function elektronHizOrani(x: number): number {
  if (x <= 0) return 0;
  return x / Math.sqrt(1 + x * x);
}

export interface ProfilNokta {
  /** Yarıçap oranı r / R */
  rOran: number;
  /** Yoğunluk oranı ρ / ρ_c */
  rhoOran: number;
  /** Göreli Fermi hızı v_F / c */
  vOran: number;
}

export interface BeyazCuceSonuc {
  /** Merkez yoğunluğu (kg/m³) */
  merkezRho: number;
  /** Merkez görelilik parametresi x_c = p_F / (m_e c) */
  merkezX: number;
  /** Merkez elektron hızı v_F / c */
  merkezVOran: number;
  /** Toplam kütle (Güneş kütlesi) */
  kutleGunes: number;
  /** Yarıçap (km) */
  yaricapKm: number;
  /** İçten dışa kesit profili */
  profil: ProfilNokta[];
}

/**
 * Verilen merkez yoğunluğu ρ_c (kg/m³) için hidrostatik dengeyi RK4 ile çözer.
 * x, merkezdekinin milyonda birine inince yüzeyde durur.
 */
export function yildizCoz(merkezRho: number, muE = 2, profilSayisi = 64): BeyazCuceSonuc {
  const B = katsayiB(muE);
  const xc = Math.cbrt(merkezRho / B);
  const xEsik = xc * 1e-6;
  const cX = (G_SI * B) / (8 * KATSAYI_A); // dx/dr = -cX * m * √(1+x²) / (r² x)
  const dortPiB = 4 * Math.PI * B;

  // Karakteristik uzunluk ölçeği (metre): L ≈ √(2 A / (π G B²)) / √(x_c (1 + x_c²)^(1/2))
  const lOlcek = Math.sqrt((2 * KATSAYI_A) / (Math.PI * G_SI * B * B)) / Math.sqrt(xc);

  // r = 0 tekilliğinden küçük Taylor adımıyla çık: m ≈ (4/3)π r³ ρ_c, x ≈ x_c - (π G B² / 12 A) x_c² √(1+x_c²) r²
  let r = lOlcek * 1e-4;
  let m = (4 / 3) * Math.PI * r * r * r * merkezRho;
  let x = xc - ((Math.PI * G_SI * B * B) / (12 * KATSAYI_A)) * xc * xc * Math.sqrt(1 + xc * xc) * r * r;

  const hamR: number[] = [0, r];
  const hamX: number[] = [xc, x];

  const turev = (rr: number, xx: number, mm: number): [number, number] => {
    if (xx <= 0 || rr <= 0) return [0, 0];
    const dxdR = (-cX * mm * Math.sqrt(1 + xx * xx)) / (rr * rr * xx);
    const dmdR = dortPiB * rr * rr * xx * xx * xx;
    return [dxdR, dmdR];
  };

  let dr = lOlcek * 1e-3;
  const maxDr = lOlcek * 0.03;
  const minDr = lOlcek * 1e-7;
  const maxAdim = 20000;

  for (let adim = 0; adim < maxAdim && x > xEsik; adim++) {
    const [k1x, k1m] = turev(r, x, m);
    // Yoğunluk (x) düşerken ve yüzeye yaklaşırken adımı daralt
    const dxOlcek = Math.abs(k1x) > 0 ? (0.04 * x) / Math.abs(k1x) : maxDr;
    dr = Math.max(minDr, Math.min(maxDr, dxOlcek, r * 0.25 + minDr));

    // Son adımda x < 0'a taşmayı engelle: gerekirse adımı yarıla
    let gecerli = false;
    let nx = x;
    let nm = m;
    for (let deneme = 0; deneme < 20; deneme++) {
      const h = dr;
      const x2 = x + 0.5 * h * k1x;
      if (x2 <= 0) {
        dr *= 0.5;
        continue;
      }
      const [k2x, k2m] = turev(r + 0.5 * h, x2, m + 0.5 * h * k1m);
      const x3 = x + 0.5 * h * k2x;
      if (x3 <= 0) {
        dr *= 0.5;
        continue;
      }
      const [k3x, k3m] = turev(r + 0.5 * h, x3, m + 0.5 * h * k2m);
      const x4 = x + h * k3x;
      if (x4 <= 0) {
        dr *= 0.5;
        continue;
      }
      const [k4x, k4m] = turev(r + h, x4, m + h * k3m);
      nx = x + (h / 6) * (k1x + 2 * k2x + 2 * k3x + k4x);
      nm = m + (h / 6) * (k1m + 2 * k2m + 2 * k3m + k4m);
      if (nx > 0) {
        gecerli = true;
        break;
      }
      dr *= 0.5;
    }

    if (!gecerli) break;
    r += dr;
    x = nx;
    m = nm;
    hamR.push(r);
    hamX.push(x);
  }

  const R = r;
  const profil: ProfilNokta[] = [];
  if (profilSayisi > 1 && hamR.length > 1) {
    let j = 0;
    for (let i = 0; i < profilSayisi; i++) {
      const hedefR = (R * i) / (profilSayisi - 1);
      while (j + 1 < hamR.length - 1 && hamR[j + 1] < hedefR) j++;
      const r0 = hamR[j];
      const r1 = hamR[j + 1];
      const t = r1 > r0 ? Math.max(0, Math.min(1, (hedefR - r0) / (r1 - r0))) : 0;
      const xi = hamX[j] * (1 - t) + hamX[j + 1] * t;
      const rhoOran = (xi / xc) ** 3;
      profil.push({
        rOran: hedefR / R,
        rhoOran,
        vOran: elektronHizOrani(xi),
      });
    }
  }

  return {
    merkezRho,
    merkezX: xc,
    merkezVOran: elektronHizOrani(xc),
    kutleGunes: m / M_GUNES,
    yaricapKm: R / 1000,
    profil,
  };
}

/**
 * Verilen kütleye (Güneş kütlesi cinsinden) karşılık gelen beyaz cüceyi
 * merkez yoğunluğu üzerinden ikiye bölme ile bulur.
 */
export function kutledenYaricap(hedefMGunes: number, muE = 2, profilSayisi = 64): BeyazCuceSonuc {
  const mCh = chandrasekharSiniri(muE);
  const clampedM = Math.max(0.005, Math.min(mCh * 0.9985, hedefMGunes));

  // log10(ρ_c) aralığı: 1e4 (çok hafif cüce) .. 1e16 (sınıra çok yakın)
  let alt = 4.0;
  let ust = 16.0;
  let iyiLogRho = 10.0;

  for (let i = 0; i < 48; i++) {
    const orta = 0.5 * (alt + ust);
    iyiLogRho = orta;
    const ortaSonuc = yildizCoz(10 ** orta, muE, 0);
    if (Math.abs(ortaSonuc.kutleGunes - clampedM) <= 1e-6 * clampedM) break;
    if (ortaSonuc.kutleGunes < clampedM) {
      alt = orta;
    } else {
      ust = orta;
    }
  }

  return yildizCoz(10 ** iyiLogRho, muE, profilSayisi);
}

/**
 * Görelilik (ışık hızı sınırı) olmasaydı: P = (8/5) A x⁵ = K ρ^(5/3), politrop n = 3/2.
 * Lane-Emden n = 3/2 sabitleri: ξ₁ = 3,65375374, ξ₁² |θ'(ξ₁)| = 2,7140551.
 * Yarıçap (km) her kütlede R ∝ M^(-1/3) gider ve hiç sıfıra inmez.
 */
export function goreliliksizYaricapKm(kutleGunes: number, muE = 2): number {
  if (kutleGunes <= 0) return Infinity;
  const B = katsayiB(muE);
  const K = (8 / 5) * KATSAYI_A * Math.pow(B, -5 / 3);
  const xi1 = 3.65375374;
  const omega = 2.7140551; // ξ₁² |θ'(ξ₁)|
  const mKg = kutleGunes * M_GUNES;
  const rMetre = xi1 * ((5 * K) / (8 * Math.PI * G_SI)) * Math.cbrt((4 * Math.PI * omega) / mKg);
  return rMetre / 1000;
}
