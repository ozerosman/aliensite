// Yıldız önünden gezegen geçişi: düzgün ve kenar kararmalı ışık eğrisi, geçiş süresi.
// Kaynak (HD 209458 b): Torres, Winn & Holman (2008).

export const R_GUNES_KM = 695_700;
export const R_DUNYA_KM = 6_371;
export const R_JUPITER_KM = 69_911; // ortalama yarıçap
export const R_JUPITER_EKV_KM = 71_492; // ekvator yarıçapı (Torres 2008)
export const AB_KM = 149_597_870.7;

export interface GecisOrnegi {
  id: 'dunya' | 'jupiter' | 'hd209458b';
  ad: string;
  rpKm: number;
  ryKm: number;
  aAb: number;
  pGun: number;
  b: number;
  u1: number;
  u2: number;
}

export const HAZIR_GECISLER: readonly GecisOrnegi[] = [
  {
    id: 'dunya',
    ad: 'Dünya',
    rpKm: R_DUNYA_KM,
    ryKm: R_GUNES_KM,
    aAb: 1,
    pGun: 365.256,
    b: 0,
    u1: 0.4,
    u2: 0.25,
  },
  {
    id: 'jupiter',
    ad: 'Jüpiter',
    rpKm: R_JUPITER_KM,
    ryKm: R_GUNES_KM,
    aAb: 5.2038,
    pGun: 4332.59,
    b: 0,
    u1: 0.4,
    u2: 0.25,
  },
  {
    id: 'hd209458b',
    ad: 'HD 209458 b',
    rpKm: 1.359 * R_JUPITER_EKV_KM,
    ryKm: 1.155 * R_GUNES_KM,
    aAb: 0.04707,
    pGun: 3.52475,
    b: 0.507,
    u1: 0.4,
    u2: 0.25,
  },
];

/** Örtülen alanın yıldız alanına oranı (kenar kararmasız). k = Rp/R*, z = d/R*. */
export function ortuOrani(k: number, z: number): number {
  if (k <= 0) return 0;
  const zz = Math.abs(z);
  if (zz >= 1 + k) return 0;
  if (zz <= 1 - k) return k * k;
  if (k >= 1 && zz <= k - 1) return 1;

  const cos1 = Math.max(-1, Math.min(1, (1 - k * k + zz * zz) / (2 * zz)));
  const cos0 = Math.max(-1, Math.min(1, (k * k + zz * zz - 1) / (2 * k * zz)));
  const k1 = Math.acos(cos1);
  const k0 = Math.acos(cos0);
  const kokIci = Math.max(0, (1 + k - zz) * (1 - k + zz) * (k - 1 + zz) * (1 + k + zz));
  return (k1 + k * k * k0 - 0.5 * Math.sqrt(kokIci)) / Math.PI;
}

/** İkinci dereceden kenar kararması parlaklık profili I(mu). */
export function kenarParlakligi(mu: number, u1: number, u2: number): number {
  const d = 1 - mu;
  return 1 - u1 * d - u2 * d * d;
}

/**
 * [0, r] içindeki tam örtülü diskin (2 * integral_0^r x I(sqrt(1-x²)) dx) katkısı.
 * r = 1 için toplam normalleştirme sabiti: 1 - u1/3 - u2/6.
 */
function icDiskAkisi(r: number, u1: number, u2: number): number {
  if (r <= 0) return 0;
  const rc = Math.min(1, r);
  const mu = Math.sqrt(Math.max(0, 1 - rc * rc));
  // 2 * int_mu^1 t * (1 - u1*(1-t) - u2*(1-t)^2) dt
  // = 2 * [ (1 - u1 - u2) * t^2/2 + (u1 + 2u2) * t^3/3 - u2 * t^4/4 ]_mu^1
  const f = (t: number) =>
    (1 - u1 - u2) * (t * t) + ((2 * (u1 + 2 * u2)) / 3) * (t * t * t) - (u2 / 2) * (t * t * t * t);
  return f(1) - f(mu);
}

/**
 * Kenar kararmalı yıldızın bağıl akısı (1 = örtülmemiş).
 * Halka halka tek boyutlu integral; halkanın örtülen açısı kapalı formülle hesaplanır.
 */
export function akiKararmali(k: number, z: number, u1: number, u2: number): number {
  if (k <= 0) return 1;
  const zz = Math.abs(z);
  if (zz >= 1 + k) return 1;
  if (u1 === 0 && u2 === 0) return 1 - ortuOrani(k, zz);

  const toplamAki = 1 - u1 / 3 - u2 / 6;
  if (k >= 1 && zz <= k - 1) return 0;

  let ortulen = 0;

  // 1. Gezegen yıldız merkezini içine alıyorsa (k > z), [0, min(1, k - z)] tam örtülüdür
  const rTam = k > zz ? Math.min(1, k - zz) : 0;
  if (rTam > 0) {
    ortulen += icDiskAkisi(rTam, u1, u2);
  }

  // 2. Kısmen örtülen halka aralığı: [rBas, rBit]
  const rBas = Math.max(0, Math.abs(zz - k));
  const rBit = Math.min(1, zz + k);
  if (rBit > rBas) {
    // Kosinüs dönüşümü: r = orta + yari * cos(phi), uçtaki karekök tekilliklerini giderir
    const N = 96;
    const orta = 0.5 * (rBas + rBit);
    const yari = 0.5 * (rBit - rBas);
    const dPhi = Math.PI / N;
    let sum = 0;
    for (let i = 0; i < N; i++) {
      const phi = (i + 0.5) * dPhi;
      const r = orta + yari * Math.cos(phi);
      const mu = Math.sqrt(Math.max(0, 1 - r * r));
      const I = kenarParlakligi(mu, u1, u2);
      const cosT = Math.max(-1, Math.min(1, (r * r + zz * zz - k * k) / (2 * r * zz)));
      const aciOrani = Math.acos(cosT) / Math.PI;
      sum += 2 * r * I * aciOrani * Math.sin(phi);
    }
    ortulen += sum * yari * dPhi;
  }

  return Math.max(0, 1 - ortulen / toplamAki);
}

/** Toplam geçiş süresi (saat): (P / pi) * arcsin(sqrt((R* + Rp)^2 - (b R*)^2) / a). */
export function gecisSuresiSaat(rpKm: number, ryKm: number, aAb: number, pGun: number, b = 0): number {
  const ic = (ryKm + rpKm) ** 2 - (b * ryKm) ** 2;
  if (ic <= 0) return 0;
  const oran = Math.min(1, Math.sqrt(ic) / (aAb * AB_KM));
  return ((pGun * 24) / Math.PI) * Math.asin(oran);
}

/** Düşüş derinliğinden (1 - F_min) basit karekök tahminiyle gezegen yarıçapı oranı k_tahmin. */
export function derinliktenK(enKucukAki: number): number {
  return Math.sqrt(Math.max(0, 1 - enKucukAki));
}
