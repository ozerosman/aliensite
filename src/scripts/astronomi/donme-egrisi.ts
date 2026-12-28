// Galaksi dönme eğrisi: Freeman üstel diski, sözde-izotermal karanlık madde halesi, MOND ve leapfrog yörüngeleri.
// Birimler: uzaklık kpc, hız km/s, kütle M_☉ (Güneş kütlesi).
import { mulberry32 } from '../kimya/gaz.ts';

/** G = 4,30091e-6 kpc · (km/s)² / M_☉ */
export const G_GAL = 4.30091e-6;
/** 1 kpc (metre) */
const KPC_M = 3.0856775814913673e19;
/** Milgrom ivmesi a_0 = 1,2e-10 m/s² → (km/s)² / kpc */
export const A0_MS2 = 1.2e-10;
export const A0_GAL = (A0_MS2 * KPC_M) / 1e6; // ≈ 3702,8131 (km/s)²/kpc
/** 1 (km/s) · Myr cinsinden kpc: 1 km/s = 1,022712e-3 kpc/Myr */
export const KMS_KPC_MYR = (1000 * 365.25 * 86400 * 1e6) / KPC_M;
/** Euler-Mascheroni sabiti γ */
const GAMMA_E = 0.5772156649015329;

export type YercekimiModeli = 'hale' | 'mond';

export interface GalaksiParam {
  /** Disk toplam kütlesi (M_☉) */
  M: number;
  /** Disk ölçek uzunluğu R_d (kpc) */
  Rd: number;
  /** Hale asimptotik hızı v_∞ (km/s) */
  vInf: number;
  /** Hale çekirdek yarıçapı r_c (kpc) */
  rc: number;
  /** Seçili model: karanlık madde halesi ya da MOND */
  model: YercekimiModeli;
}

export interface OlcumNoktasi {
  R: number;
  v: number;
  hata: number;
}

export interface YildizKumesi {
  readonly n: number;
  readonly x: Float64Array;
  readonly y: Float64Array;
  readonly vx: Float64Array;
  readonly vy: Float64Array;
  /** Başlangıç yarıçapı (renk/izleme için) */
  readonly r0: Float64Array;
  zamanMyr: number;
}

// ============================================================================
//  Değiştirilmiş Bessel işlevleri: I_0, I_1, K_0, K_1 (seri + asimptotik)
// ============================================================================

/** e^(-x) I_0(x) ölçekli Bessel işlevi (büyük x'te taşmaz). */
export function besselI0Olcekli(x: number): number {
  const ax = Math.abs(x);
  if (ax <= 12) {
    const t = 0.25 * ax * ax;
    let terim = 1;
    let top = 1;
    for (let k = 1; k <= 40; k++) {
      terim *= t / (k * k);
      top += terim;
      if (terim <= 1e-16 * top) break;
    }
    return top * Math.exp(-ax);
  }
  // Hankel asimptotik serisi: e^-x I_0(x) ~ (1/√(2πx)) ∑ ((2k-1)!!)^2 / (k! (8x)^k)
  let terim = 1;
  let top = 1;
  const inv8x = 1 / (8 * ax);
  for (let k = 1; k <= 16; k++) {
    const c = 2 * k - 1;
    const yeni = (terim * c * c * inv8x) / k;
    if (Math.abs(yeni) > Math.abs(terim)) break;
    terim = yeni;
    top += terim;
    if (Math.abs(terim) <= 1e-15 * Math.abs(top)) break;
  }
  return top / Math.sqrt(2 * Math.PI * ax);
}

/** e^(-x) I_1(x) ölçekli Bessel işlevi (büyük x'te taşmaz). */
export function besselI1Olcekli(x: number): number {
  const ax = Math.abs(x);
  if (ax === 0) return 0;
  const isaret = x < 0 ? -1 : 1;
  if (ax <= 12) {
    const t = 0.25 * ax * ax;
    let terim = 0.5 * ax;
    let top = terim;
    for (let k = 1; k <= 40; k++) {
      terim *= t / (k * (k + 1));
      top += terim;
      if (terim <= 1e-16 * top) break;
    }
    return isaret * top * Math.exp(-ax);
  }
  // Hankel asimptotik serisi: e^-x I_1(x) ~ (1/√(2πx)) ∑ a_k / (8x)^k, a_k = a_{k-1} * (4 - (2k-1)²) / (k)
  let terim = 1;
  let top = 1;
  const inv8x = 1 / (8 * ax);
  for (let k = 1; k <= 16; k++) {
    const c = 2 * k - 1;
    const yeni = (terim * (4 - c * c) * inv8x) / k;
    if (Math.abs(yeni) > Math.abs(terim)) break;
    terim = yeni;
    top += terim;
    if (Math.abs(terim) <= 1e-15 * Math.abs(top)) break;
  }
  return (isaret * top) / Math.sqrt(2 * Math.PI * ax);
}

/** e^(x) K_0(x) ölçekli Bessel işlevi (x > 0). */
export function besselK0Olcekli(x: number): number {
  if (x <= 0) return Infinity;
  if (x <= 12) {
    const t = 0.25 * x * x;
    let i0Terim = 1;
    let i0Top = 1;
    let harm = 0;
    let sTop = 0;
    for (let k = 1; k <= 45; k++) {
      i0Terim *= t / (k * k);
      i0Top += i0Terim;
      harm += 1 / k;
      const katki = i0Terim * harm;
      sTop += katki;
      if (Math.abs(katki) <= 1e-16 * Math.abs(sTop + i0Top)) break;
    }
    const k0 = -(Math.log(0.5 * x) + GAMMA_E) * i0Top + sTop;
    return k0 * Math.exp(x);
  }
  // Asimptotik seri: e^x K_0(x) ~ √(π/(2x)) ∑ (-1)^k ((2k-1)!!)^2 / (k! (8x)^k)
  let terim = 1;
  let top = 1;
  const inv8x = 1 / (8 * x);
  for (let k = 1; k <= 16; k++) {
    const c = 2 * k - 1;
    const yeni = (-terim * c * c * inv8x) / k;
    if (Math.abs(yeni) > Math.abs(terim)) break;
    terim = yeni;
    top += terim;
    if (Math.abs(terim) <= 1e-15 * Math.abs(top)) break;
  }
  return top * Math.sqrt(Math.PI / (2 * x));
}

/** e^(x) K_1(x) ölçekli Bessel işlevi (x > 0). */
export function besselK1Olcekli(x: number): number {
  if (x <= 0) return Infinity;
  if (x <= 12) {
    const t = 0.25 * x * x;
    let i1Terim = 0.5 * x;
    let i1Top = i1Terim;
    let harm = 0;
    // k = 0 terimi: (ψ(1) + ψ(2)) = -2γ + 1 → burada -2γ'yi log terimiyle birleştirip H_k + H_{k+1} = 2 H_k + 1/(k+1) yazıyoruz
    let sTerim = 0.5 * x;
    let sTop = sTerim * 1; // k = 0: H_0 + H_1 = 0 + 1 = 1
    for (let k = 1; k <= 45; k++) {
      i1Terim *= t / (k * (k + 1));
      i1Top += i1Terim;
      harm += 1 / k;
      sTerim = i1Terim;
      const katki = sTerim * (2 * harm + 1 / (k + 1));
      sTop += katki;
      if (Math.abs(katki) <= 1e-16 * Math.abs(sTop + i1Top)) break;
    }
    const k1 = 1 / x + (Math.log(0.5 * x) + GAMMA_E) * i1Top - 0.5 * sTop;
    return k1 * Math.exp(x);
  }
  // Asimptotik seri: e^x K_1(x) ~ √(π/(2x)) ∑ (-1)^k Π(4 - (2m-1)²) / (k! (8x)^k)
  let terim = 1;
  let top = 1;
  const inv8x = 1 / (8 * x);
  for (let k = 1; k <= 16; k++) {
    const c = 2 * k - 1;
    const yeni = (-terim * (4 - c * c) * inv8x) / k;
    if (Math.abs(yeni) > Math.abs(terim)) break;
    terim = yeni;
    top += terim;
    if (Math.abs(terim) <= 1e-15 * Math.abs(top)) break;
  }
  return top * Math.sqrt(Math.PI / (2 * x));
}

export const besselI0 = (x: number) => besselI0Olcekli(x) * Math.exp(Math.abs(x));
export const besselI1 = (x: number) => besselI1Olcekli(x) * Math.exp(Math.abs(x));
export const besselK0 = (x: number) => besselK0Olcekli(x) * Math.exp(-x);
export const besselK1 = (x: number) => besselK1Olcekli(x) * Math.exp(-x);

// ============================================================================
//  Dönme eğrileri, kütleler ve MOND
// ============================================================================

/** Freeman üstel diski: v_d² (km/s)². */
export function diskHizKare(R: number, M: number, Rd: number): number {
  if (R <= 0 || M <= 0 || Rd <= 0) return 0;
  const y = R / (2 * Rd);
  if (y > 40) {
    // Çok uzakta nokta kütle + 1/y² düzeltmesi: y²(I_0 K_0 - I_1 K_1) = 1/(4y) + 9/(32 y³) + ...
    const invY = 1 / y;
    const b = 0.25 * invY * (1 + 1.125 * invY * invY);
    return ((2 * G_GAL * M) / Rd) * b;
  }
  const b = besselI0Olcekli(y) * besselK0Olcekli(y) - besselI1Olcekli(y) * besselK1Olcekli(y);
  return Math.max(0, ((2 * G_GAL * M) / Rd) * y * y * b);
}

/** Üstel disk dairesel hızı v_d (km/s). */
export function diskHizi(R: number, M: number, Rd: number): number {
  return Math.sqrt(diskHizKare(R, M, Rd));
}

/** Sözde-izotermal karanlık madde halesi: v_h² (km/s)². */
export function haleHizKare(R: number, vInf: number, rc: number): number {
  if (R <= 0 || vInf <= 0) return 0;
  if (rc <= 0) return vInf * vInf;
  const u = R / rc;
  if (u < 1e-4) {
    const u2 = u * u;
    return vInf * vInf * (u2 / 3 - (u2 * u2) / 5);
  }
  return vInf * vInf * (1 - Math.atan(u) / u);
}

/** Karanlık madde halesi dairesel hızı v_h (km/s). */
export function haleHizi(R: number, vInf: number, rc: number): number {
  return Math.sqrt(haleHizKare(R, vInf, rc));
}

/** MOND etkin ivmesi: g = (g_N / 2)(1 + √(1 + 4 a_0 / g_N)), g_N yalnız diskten ((km/s)²/kpc). */
export function mondIvme(R: number, M: number, Rd: number): number {
  if (R <= 0 || M <= 0 || Rd <= 0) return 0;
  const gN = diskHizKare(R, M, Rd) / R;
  if (gN <= 0) return 0;
  return 0.5 * gN * (1 + Math.sqrt(1 + (4 * A0_GAL) / gN));
}

/** MOND dairesel hızı (km/s). */
export function mondHizi(R: number, M: number, Rd: number): number {
  return Math.sqrt(R * mondIvme(R, M, Rd));
}

/** Seçili modele göre toplam dairesel hız (km/s). */
export function toplamHiz(R: number, p: GalaksiParam): number {
  if (p.model === 'mond') {
    return mondHizi(R, p.M, p.Rd);
  }
  return Math.sqrt(diskHizKare(R, p.M, p.Rd) + haleHizKare(R, p.vInf, p.rc));
}

/** Seçili modele göre merkezi çekim ivmesi g(R) > 0, (km/s)²/kpc cinsinden. */
export function merkeziIvme(R: number, p: GalaksiParam): number {
  if (R <= 1e-6) return 0;
  if (p.model === 'mond') return mondIvme(R, p.M, p.Rd);
  return (diskHizKare(R, p.M, p.Rd) + haleHizKare(R, p.vInf, p.rc)) / R;
}

/** R yarıçapı içinde kalan disk kütlesi M_d(<R) (M_☉). */
export function diskKutlesiIc(R: number, M: number, Rd: number): number {
  if (R <= 0 || M <= 0 || Rd <= 0) return 0;
  const x = R / Rd;
  return M * (1 - (1 + x) * Math.exp(-x));
}

/** R yarıçapı içinde kalan hale kütlesi M_h(<R) = v_h² R / G (M_☉). */
export function haleKutlesiIc(R: number, vInf: number, rc: number): number {
  if (R <= 0 || vInf <= 0) return 0;
  return (haleHizKare(R, vInf, rc) * R) / G_GAL;
}

/**
 * Sayısal potansiyel Φ(R) = ∫_{rRef}^R g(r) dr (Simpson kuralı, (km/s)²).
 * Enerji korunumu denetimi için kullanılır.
 */
export function potansiyel(R: number, p: GalaksiParam, rRef = 1.0): number {
  if (Math.abs(R - rRef) < 1e-12) return 0;
  const n = 200; // çift
  const h = (R - rRef) / n;
  let top = merkeziIvme(rRef, p) + merkeziIvme(R, p);
  for (let i = 1; i < n; i++) {
    top += (i & 1 ? 4 : 2) * merkeziIvme(rRef + i * h, p);
  }
  return (top * h) / 3;
}

/**
 * Örnek bir galaksi için sentetik "ölçülen" dönme eğrisi noktaları üretir (gerçek gözlem değildir).
 * Referans model: M = 5e10 M_☉, R_d = 3 kpc, v_∞ = 200 km/s, r_c = 5 kpc; küçük tohumlu sapma ile.
 */
export const REFERANS_PARAM: GalaksiParam = {
  M: 5e10,
  Rd: 3,
  vInf: 200,
  rc: 5,
  model: 'hale',
};

export function ornekNoktalar(tohum = 2401): OlcumNoktasi[] {
  const rng = mulberry32(tohum);
  const yaricaplar = [1.5, 3, 4.5, 6.6, 8.5, 10, 12.5, 15, 18, 21, 24, 27, 30];
  return yaricaplar.map((R) => {
    const gercek = toplamHiz(R, REFERANS_PARAM);
    // Yaklaşık ±5 km/s tohumlu sapma
    const sapma = (rng() + rng() - 1) * 6.5;
    return { R, v: gercek + sapma, hata: 5.5 };
  });
}

/** Model ile örnek noktalar arası ortalama mutlak sapma (km/s). */
export function ortalamaSapma(noktalar: readonly OlcumNoktasi[], p: GalaksiParam): number {
  if (noktalar.length === 0) return 0;
  let top = 0;
  for (let i = 0; i < noktalar.length; i++) {
    top += Math.abs(toplamHiz(noktalar[i].R, p) - noktalar[i].v);
  }
  return top / noktalar.length;
}

// ============================================================================
//  Yıldız kümesi ve leapfrog yörünge entegratörü
// ============================================================================

/**
 * Üstel disk dağılımıyla `n` yıldız kurar; başlangıç dairesel hızları `baslangicParam` modelinden alınır.
 */
export function yildizlariKur(
  n = 3000,
  baslangicParam: GalaksiParam = REFERANS_PARAM,
  rMaks = 28,
  tohum = 2402,
): YildizKumesi {
  const rng = mulberry32(tohum);
  const x = new Float64Array(n);
  const y = new Float64Array(n);
  const vx = new Float64Array(n);
  const vy = new Float64Array(n);
  const r0 = new Float64Array(n);

  // Dış yıldızların kaçışı net görünsün diye yarıçapları 1..rMaks arasında merkez ağırlıklı ama dışta da bol dağıt
  for (let i = 0; i < n; i++) {
    const u = rng();
    const R = 0.8 + (rMaks - 0.8) * Math.pow(u, 1.35);
    const aci = rng() * Math.PI * 2;
    const v = toplamHiz(R, baslangicParam);
    const ca = Math.cos(aci);
    const sa = Math.sin(aci);
    x[i] = R * ca;
    y[i] = R * sa;
    // Saat yönünün tersine dairesel yörünge
    vx[i] = -v * sa;
    vy[i] = v * ca;
    r0[i] = R;
  }

  return { n, x, y, vx, vy, r0, zamanMyr: 0 };
}

/**
 * Tek bir yıldız için merkezi alanda leapfrog (velocity-Verlet) adımı.
 * x, y (kpc); vx, vy (km/s); dtMyr (milyon yıl).
 */
export function tekYildizLeapfrog(
  durum: { x: number; y: number; vx: number; vy: number },
  dtMyr: number,
  p: GalaksiParam,
): void {
  const h = dtMyr * KMS_KPC_MYR; // kpc/(km/s) cinsinden adım
  const r1 = Math.hypot(durum.x, durum.y);
  const invR1 = r1 > 1e-4 ? merkeziIvme(r1, p) / r1 : 0;
  const ax1 = -invR1 * durum.x;
  const ay1 = -invR1 * durum.y;

  const vxh = durum.vx + 0.5 * h * ax1;
  const vyh = durum.vy + 0.5 * h * ay1;

  durum.x += h * vxh;
  durum.y += h * vyh;

  const r2 = Math.hypot(durum.x, durum.y);
  const invR2 = r2 > 1e-4 ? merkeziIvme(r2, p) / r2 : 0;
  const ax2 = -invR2 * durum.x;
  const ay2 = -invR2 * durum.y;

  durum.vx = vxh + 0.5 * h * ax2;
  durum.vy = vyh + 0.5 * h * ay2;
}

/**
 * Bütün yıldız kümesini hızlandırılmış radyal ivme tablosuyla (yoksa doğrudan) leapfrog adımında ilerletir.
 */
export function kumeLeapfrogAdim(
  kume: YildizKumesi,
  dtMyr: number,
  ivmeFn: (R: number) => number,
): void {
  const { n, x, y, vx, vy } = kume;
  const h = dtMyr * KMS_KPC_MYR;
  const yariH = 0.5 * h;
  const yumusak2 = 0.09; // (0,3 kpc)²: merkez yakınında sayısal fırlamayı önler

  for (let i = 0; i < n; i++) {
    const xi = x[i];
    const yi = y[i];
    const r1 = Math.sqrt(xi * xi + yi * yi + yumusak2);
    const k1 = ivmeFn(r1) / r1;
    const vxh = vx[i] - yariH * k1 * xi;
    const vyh = vy[i] - yariH * k1 * yi;

    const nx = xi + h * vxh;
    const ny = yi + h * vyh;
    x[i] = nx;
    y[i] = ny;

    const r2 = Math.sqrt(nx * nx + ny * ny + yumusak2);
    const k2 = ivmeFn(r2) / r2;
    vx[i] = vxh - yariH * k2 * nx;
    vy[i] = vyh - yariH * k2 * ny;
  }
  kume.zamanMyr += dtMyr;
}
