// Birbirine düşen ikili yıldız / kara delik sistemi için en düşük mertebe (Newtonsal / dört kutuplu)
// kütleçekim dalgası hesabı. Birleşmenin kendisi bu yaklaşımda yoktur; hesap ISCO'da (r = 6GM/c²) durur.

/** Güneş kütlesi çarpı G (m³/s²). */
export const GM_GUNES = 1.32712440018e20;
/** Işık hızı (m/s). */
export const C_ISIK = 299792458;
/** 1 megaparsek (m). */
export const MPC = 3.0856775814913673e22;
/** G·M_☉ / c³ (s). */
export const T_GUNES = GM_GUNES / (C_ISIK * C_ISIK * C_ISIK);
/** G·M_☉ / c² (m). */
export const R_GUNES = GM_GUNES / (C_ISIK * C_ISIK);
/** Evrensel kütleçekim sabiti G (kg girişli Peters formülü için; SI CODATA). */
export const G_SI = 6.6743e-11;
/** Güneş kütlesi (kg). */
export const M_GUNES_KG = GM_GUNES / G_SI;

/** Cıvıltı kütlesi M_c = (m1 m2)^(3/5) / (m1 + m2)^(1/5). Giriş birimi neyse çıkış aynı birimdir. */
export function civiltiKutlesi(m1: number, m2: number): number {
  if (!(m1 > 0 && m2 > 0)) return 0;
  return Math.pow(m1 * m2, 0.6) / Math.pow(m1 + m2, 0.2);
}

/** Verilen kütleçekim dalgası frekansından (Hz) birleşmeye kalan süre τ (s). m1, m2 Güneş kütlesi. */
export function kalanSure(m1: number, m2: number, fHz: number): number {
  if (!(fHz > 0)) return Infinity;
  const mc = civiltiKutlesi(m1, m2);
  if (!(mc > 0)) return Infinity;
  const tMc = mc * T_GUNES;
  return (5 / 256) * Math.pow(Math.PI * fHz, -8 / 3) * Math.pow(tMc, -5 / 3);
}

/** Birleşmeye τ saniye kala kütleçekim dalgası frekansı f(τ) (Hz). m1, m2 Güneş kütlesi. */
export function frekans(m1: number, m2: number, tau: number): number {
  if (!(tau > 0)) return Infinity;
  const mc = civiltiKutlesi(m1, m2);
  if (!(mc > 0)) return 0;
  const tMc = mc * T_GUNES;
  return (1 / Math.PI) * Math.pow(5 / (256 * tau), 3 / 8) * Math.pow(tMc, -5 / 8);
}

/** En iç kararlı dairesel yörünge (ISCO, r = 6GM/c²) dalga frekansı f_son (Hz). m1, m2 Güneş kütlesi. */
export function sonFrekans(m1: number, m2: number): number {
  const M = m1 + m2;
  if (!(M > 0)) return 0;
  return 1 / (Math.pow(6, 1.5) * Math.PI * M * T_GUNES);
}

/** ISCO'ya (r = 6GM/c²) karşılık gelen kalan süre τ_son (s). */
export function sonTau(m1: number, m2: number): number {
  return kalanSure(m1, m2, sonFrekans(m1, m2));
}

/**
 * Kütleçekim dalgası genliği h (boyutsuz).
 * m1, m2: Güneş kütlesi; fHz: dalga frekansı (Hz); uzaklikMpc: uzaklık (milyon parsek).
 */
export function genlik(m1: number, m2: number, fHz: number, uzaklikMpc: number): number {
  if (!(fHz > 0 && uzaklikMpc > 0)) return 0;
  const mc = civiltiKutlesi(m1, m2);
  if (!(mc > 0)) return 0;
  const D = uzaklikMpc * MPC;
  return (4 / D) * Math.pow(mc * R_GUNES, 5 / 3) * Math.pow((Math.PI * fHz) / C_ISIK, 2 / 3);
}

/** Dalga fazı φ(τ) = −2 (5 G M_c / c³)^(−5/8) τ^(5/8). Zaman türevi dφ/dt = −dφ/dτ = 2π f(τ). */
export function faz(m1: number, m2: number, tau: number): number {
  if (!(tau > 0)) return 0;
  const mc = civiltiKutlesi(m1, m2);
  if (!(mc > 0)) return 0;
  return -2 * Math.pow(5 * mc * T_GUNES, -5 / 8) * Math.pow(tau, 5 / 8);
}

/** Kepler üçüncü yasasından yörünge aralığı r (m), f = 2 f_yörünge. */
export function yorungeAraligi(m1: number, m2: number, fHz: number): number {
  if (!(fHz > 0)) return Infinity;
  const M = m1 + m2;
  if (!(M > 0)) return 0;
  const w = Math.PI * fHz;
  return Math.cbrt((M * GM_GUNES) / (w * w));
}

/** Schwarzschild yarıçapı 2GM/c² (m). */
export function schwarzschildYaricapi(mGunes: number): number {
  return 2 * mGunes * R_GUNES;
}

/** Anlık dalga şekli h_+(τ) = h(τ) cos(φ(τ)). */
export function dalgaDegeri(m1: number, m2: number, tau: number, uzaklikMpc: number): number {
  const f = frekans(m1, m2, tau);
  return genlik(m1, m2, f, uzaklikMpc) * Math.cos(faz(m1, m2, tau));
}

/** Peters dışmerkezlik çarpanı F(e). */
export function petersCarpani(e: number): number {
  const e2 = e * e;
  const e4 = e2 * e2;
  return (1 + (73 / 24) * e2 + (37 / 96) * e4) / Math.pow(1 - e2, 3.5);
}

/**
 * Dışmerkezli yörüngede periyot azalma hızı dP/dt (boyutsuz, s/s; Peters 1964).
 * m1Kg, m2Kg: kg cinsinden kütleler; P: yörünge periyodu (s); e: dışmerkezlik [0, 1).
 */
export function periyotAzalmasiKg(m1Kg: number, m2Kg: number, P: number, e: number): number {
  if (!(m1Kg > 0 && m2Kg > 0 && P > 0 && e >= 0 && e < 1)) return 0;
  const on = (-192 * Math.PI) / 5;
  const carpan = Math.pow((2 * Math.PI * G_SI) / (C_ISIK * C_ISIK * C_ISIK * P), 5 / 3);
  const kutle = (m1Kg * m2Kg) / Math.cbrt(m1Kg + m2Kg);
  return on * carpan * kutle * petersCarpani(e);
}

/** Güneş kütlesi cinsinden m1, m2 ile Peters periyot azalması dP/dt (s/s). */
export function periyotAzalmasi(m1Gunes: number, m2Gunes: number, P: number, e: number): number {
  if (!(m1Gunes > 0 && m2Gunes > 0 && P > 0 && e >= 0 && e < 1)) return 0;
  const on = (-192 * Math.PI) / 5;
  const carpan = Math.pow((2 * Math.PI) / P, 5 / 3) * Math.pow(T_GUNES, 5 / 3);
  const kutle = (m1Gunes * m2Gunes) / Math.cbrt(m1Gunes + m2Gunes);
  return on * carpan * kutle * petersCarpani(e);
}

export interface PencereAyar {
  /** Pencerenin başındaki kalan süre τ_bas (s). */
  tauBas: number;
  /** Pencerenin sonundaki kalan süre τ_son (ISCO, s). */
  tauSon: number;
  /** Pencerenin gerçek süresi τ_bas − τ_son (s). */
  sure: number;
  /** Başlangıç dalga frekansı (Hz). */
  fBas: number;
  /** ISCO son frekansı (Hz). */
  fSon: number;
  /** ISCO son genliği h_son (ölçekleme için). */
  hSon: number;
}

/**
 * Gösterim ve dinleme penceresi:
 * Ağır çiftte (20 Hz'den ISCO'ya ≤ 5 s) gerçek süre (20 Hz'den başlar),
 * hafif çiftte son 5 saniye (ISCO'dan 5 s öncesi → ISCO).
 */
export function pencereHesapla(m1: number, m2: number, uzaklikMpc: number): PencereAyar {
  const fSon = sonFrekans(m1, m2);
  const tauSon = sonTau(m1, m2);
  const tau20 = kalanSure(m1, m2, 20);
  // 20 Hz'de kalan süre 5 s'den büyükse son 5 s; küçükse (veya fSon düşükse) makul başlangıç süresi
  let tauBas: number;
  if (tau20 - tauSon > 5) {
    tauBas = tauSon + 5;
  } else {
    // Çok ağır çiftlerde f_son < 20 Hz bile olsa en az 0,5 s pencere göster
    const hedefSure = Math.max(0.5, tau20 - tauSon);
    tauBas = tauSon + Math.min(5, hedefSure);
  }
  const fBas = frekans(m1, m2, tauBas);
  const hSon = genlik(m1, m2, fSon, uzaklikMpc);
  return {
    tauBas,
    tauSon,
    sure: Math.max(1e-4, tauBas - tauSon),
    fBas,
    fSon,
    hSon,
  };
}
