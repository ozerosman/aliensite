// MEMS ivmeölçer hesabı: yaylı kütle dinamiği, özgül kuvvet, eğim kestirimi ve beyaz gürültü.
// Saf SI birimleri (m, s, rad, Hz, m/s²); DOM ve Three.js yok.

export interface Vek3 {
  x: number;
  y: number;
  z: number;
}

export interface IvmeDurum {
  /** Kütlenin denge konumundan kayması (m). */
  x: number;
  /** Kütlenin hızı (m/s). */
  v: number;
}

export const IVME = {
  /** Standart yerçekimi ivmesi (m/s²). */
  g: 9.80665,
  /** Yaylı kütlenin öz frekansı (Hz) — kabul. */
  f0: 2000,
  /** Açısal öz frekans ω₀ = 2πf₀ (rad/s) — kabul. */
  omega0: 2 * Math.PI * 2000,
  /** Mekanik kalite katsayısı Q — kabul. */
  q: 0.7,
  /** Kapasitif tarak aralığı (m) — kabul. */
  tarakAraligi: 2e-6,
  /** Spektral gürültü yoğunluğu: 100 µg/√Hz ((m/s²)/√Hz) — kabul. */
  gurultuYogunlugu: 100e-6 * 9.80665,
  /** Varsayılan gürültü bant genişliği (Hz) — kabul. */
  bantGenisligi: 100,
} as const;

/** Box-Muller ile standart normal N(0, 1) örnek; dışarıdan verilen tekdüze [0, 1) rng kullanır. */
function gauss(rng: () => number): number {
  const u1 = Math.max(rng(), 1e-12);
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

/** Durağan kayma x = a / ω₀² (m). */
export function duraganKayma(ivme: number, f0: number = IVME.f0): number {
  if (!(f0 > 0)) return NaN;
  const w = 2 * Math.PI * f0;
  return ivme / (w * w);
}

/** Kaymanın kapasitif tarak aralığına oranı (birimsiz). */
export function aralikOrani(kayma: number, tarakAraligi: number = IVME.tarakAraligi): number {
  return kayma / tarakAraligi;
}

/** İkinci derece basamak cevabında kuramsal aşım oranı (birimsiz; ζ ≥ 1 ise 0). */
export function asimOrani(q: number = IVME.q): number {
  if (!(q > 0)) return NaN;
  const zeta = 1 / (2 * q);
  if (zeta >= 1) return 0;
  return Math.exp((-Math.PI * zeta) / Math.sqrt(1 - zeta * zeta));
}

/** Basamak cevabının ilk tepeye ulaşma süresi (s; ζ ≥ 1 ise Infinity). */
export function tepeZamani(f0: number = IVME.f0, q: number = IVME.q): number {
  if (!(f0 > 0) || !(q > 0)) return NaN;
  const zeta = 1 / (2 * q);
  if (zeta >= 1) return Infinity;
  const wd = 2 * Math.PI * f0 * Math.sqrt(1 - zeta * zeta);
  return Math.PI / wd;
}

/**
 * Yaylı kütlenin dt sonundaki durumu (kesin analitik çözüm; dt = 1/60 s için kararlı ve doğrudur).
 * Denklem: x'' + (ω₀/Q)x' + ω₀²x = a.
 */
export function adim(durum: IvmeDurum, girdi: number, dt: number, f0: number = IVME.f0, q: number = IVME.q): IvmeDurum {
  if (!(dt > 0) || !(f0 > 0) || !(q > 0)) return { x: durum.x, v: durum.v };
  const w0 = 2 * Math.PI * f0;
  const zeta = 1 / (2 * q);
  const xEq = girdi / (w0 * w0);
  const u0 = durum.x - xEq;
  const v0 = durum.v;

  if (zeta < 1 - 1e-9) {
    const wd = w0 * Math.sqrt(1 - zeta * zeta);
    const e = Math.exp(-zeta * w0 * dt);
    const c = Math.cos(wd * dt);
    const s = Math.sin(wd * dt);
    const u = e * (u0 * c + ((v0 + zeta * w0 * u0) / wd) * s);
    const v = e * (v0 * c - ((zeta * w0 * v0 + w0 * w0 * u0) / wd) * s);
    return { x: xEq + u, v };
  }
  if (zeta <= 1 + 1e-9) {
    const e = Math.exp(-w0 * dt);
    const k = v0 + w0 * u0;
    return { x: xEq + e * (u0 + k * dt), v: e * (v0 - w0 * k * dt) };
  }
  const alpha = w0 * Math.sqrt(zeta * zeta - 1);
  const r1 = -zeta * w0 + alpha;
  const r2 = -zeta * w0 - alpha;
  const c1 = (v0 - r2 * u0) / (r1 - r2);
  const c2 = (r1 * u0 - v0) / (r1 - r2);
  const e1 = Math.exp(r1 * dt);
  const e2 = Math.exp(r2 * dt);
  return { x: xEq + c1 * e1 + c2 * e2, v: c1 * r1 * e1 + c2 * r2 * e2 };
}

/** Özgül kuvvet: f = a − g (m/s²). Eksenler: x ileri, y sola, z yukarı. */
export function ozgulKuvvet(ivme: Vek3, yercekimi: Vek3): Vek3 {
  return { x: ivme.x - yercekimi.x, y: ivme.y - yercekimi.y, z: ivme.z - yercekimi.z };
}

/**
 * Durağan sensörün (a = 0) yatış (roll, rad) ve yunuslama (pitch, rad) açılarında ölçtüğü özgül kuvvet (m/s²).
 * Eksenler: x ileri, y sola, z yukarı. Düz dururken (0, 0, +g).
 */
export function duraganOzgulKuvvet(yatis: number, yunuslama: number, g: number = IVME.g): Vek3 {
  const cy = Math.cos(yunuslama);
  return {
    x: -g * Math.sin(yunuslama),
    y: g * cy * Math.sin(yatis),
    z: g * cy * Math.cos(yatis),
  };
}

/** Ölçülen üç eksen özgül kuvvetten yatış ve yunuslama açıları (rad). */
export function egimBul(f: Vek3): { yatis: number; yunuslama: number } {
  return {
    yatis: Math.atan2(f.y, f.z),
    yunuslama: Math.atan2(-f.x, Math.hypot(f.y, f.z)),
  };
}

/** Verilen bant genişliğinde (Hz) etkin (rms) ivme gürültüsü (m/s²). */
export function gurultuRms(bantGenisligi: number = IVME.bantGenisligi, yogunluk: number = IVME.gurultuYogunlugu): number {
  return yogunluk * Math.sqrt(Math.max(0, bantGenisligi));
}

/** Üç eksen özgül kuvvete verilen bant genişliğine uygun beyaz Gauss gürültüsü ekler (m/s²). */
export function gurultuluOlcum(
  f: Vek3,
  bantGenisligi: number,
  rng: () => number,
  yogunluk: number = IVME.gurultuYogunlugu,
): Vek3 {
  const sigma = gurultuRms(bantGenisligi, yogunluk);
  return {
    x: f.x + sigma * gauss(rng),
    y: f.y + sigma * gauss(rng),
    z: f.z + sigma * gauss(rng),
  };
}
