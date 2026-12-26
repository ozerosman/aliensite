// Galaksiler çarpışınca: iki cisim yörüngesi (Kepler çözümü) ve sayısal tümlev.
// Birimler: uzaklık kpc, hız km/s, kütle M☉, zaman Myr. Yerçekimi sabiti G = 4,30091e-6 kpc (km/s)² / M☉.
// Çalıştırmak için: npm test

/** Yerçekimi sabiti, kpc (km/s)² / M☉. */
export const G = 4.30091e-6;
/** 1 kpc/(km/s) kaç milyon yıl (Myr) eder. */
export const MYR_BIRIM = 977.792;

export type Vek2 = [number, number];

export interface Yorunge {
  /** Eksantriklik: e < 1 elips, e = 1 parabol, e > 1 hiperbol. */
  e: number;
  /** Yakın nokta (pericentre) uzaklığı, kpc. */
  rp: number;
  /** Toplam kütle GM, kpc (km/s)². */
  gm: number;
}

/** Yarı-dik uzunluk p = rp (1 + e). */
export const yariDik = (y: Yorunge) => y.rp * (1 + y.e);

/** Yörüngenin özgül enerjisi (enerji / indirgenmiş kütle): E = GM (e − 1) / (2 rp). */
export const ozgulEnerji = (y: Yorunge) => (y.gm * (y.e - 1)) / (2 * y.rp);

/** Özgül açısal momentum h = √(GM p). */
export const ozgulMomentum = (y: Yorunge) => Math.sqrt(y.gm * yariDik(y));

/**
 * Yaklaşma hızı çarpanı f: başlangıç uzaklığı r0'da hızın, aynı uzaklıktaki parabolik kaçış hızına oranı.
 * Enerji E = (f² − 1) GM / r0 ve E = GM (e − 1) / (2 rp) olduğundan  e = 1 + 2 (rp / r0)(f² − 1).
 */
export function eksantriklikHizdan(f: number, rp: number, r0: number): number {
  return 1 + 2 * (rp / r0) * (f * f - 1);
}

/** Verilen gerçek açıklıkta (true anomaly) ν yakın noktadan geçen zaman, Myr olmadan (kpc/(km/s)). */
export function zamanAcidan(y: Yorunge, nu: number): number {
  const { e } = y;
  if (Math.abs(e - 1) < 1e-9) {
    const p = yariDik(y);
    const D = Math.tan(nu / 2);
    return 0.5 * Math.sqrt((p * p * p) / y.gm) * (D + (D * D * D) / 3);
  }
  if (e < 1) {
    const a = y.rp / (1 - e);
    const n = Math.sqrt(y.gm / (a * a * a));
    const E = 2 * Math.atan2(Math.sqrt(1 - e) * Math.sin(nu / 2), Math.sqrt(1 + e) * Math.cos(nu / 2));
    return (E - e * Math.sin(E)) / n;
  }
  const a = y.rp / (e - 1);
  const n = Math.sqrt(y.gm / (a * a * a));
  const H = 2 * Math.atanh(Math.sqrt((e - 1) / (e + 1)) * Math.tan(nu / 2));
  return (e * Math.sinh(H) - H) / n;
}

/** Verilen uzaklıktaki (yaklaşırken, ν < 0) gerçek açıklık. */
export function acidanUzaklik(y: Yorunge, r: number): number {
  const c = (yariDik(y) / r - 1) / y.e;
  return -Math.acos(Math.max(-1, Math.min(1, c)));
}

/** Yakın noktadan t zamanı sonraki konum (yörünge düzleminde, yakın nokta +x yönünde) ve hız. */
export function konumHiz(y: Yorunge, t: number): { r: Vek2; v: Vek2 } {
  const { e, gm } = y;
  const p = yariDik(y);
  let nu: number;
  if (Math.abs(e - 1) < 1e-9) {
    // Barker denklemi: D + D³/3 = 2 t √(GM/p³), kübik denklemin kapalı çözümü.
    const W = 3 * t * Math.sqrt(gm / (p * p * p));
    const w = Math.cbrt(W + Math.sqrt(W * W + 1));
    const D = w - 1 / w;
    nu = 2 * Math.atan(D);
  } else if (e < 1) {
    const a = y.rp / (1 - e);
    const n = Math.sqrt(gm / (a * a * a));
    let M = (n * t) % (2 * Math.PI);
    if (M > Math.PI) M -= 2 * Math.PI;
    if (M < -Math.PI) M += 2 * Math.PI;
    let E = e < 0.8 ? M : Math.PI * Math.sign(M || 1);
    for (let i = 0; i < 60; i++) {
      const d = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
      E -= d;
      if (Math.abs(d) < 1e-14) break;
    }
    nu = 2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(E / 2), Math.sqrt(1 - e) * Math.cos(E / 2));
  } else {
    const a = y.rp / (e - 1);
    const n = Math.sqrt(gm / (a * a * a));
    const M = n * t;
    let H = Math.asinh(M / e);
    for (let i = 0; i < 80; i++) {
      const d = (e * Math.sinh(H) - H - M) / (e * Math.cosh(H) - 1);
      H -= d;
      if (Math.abs(d) < 1e-14) break;
    }
    nu = 2 * Math.atan(Math.sqrt((e + 1) / (e - 1)) * Math.tanh(H / 2));
  }
  const r = p / (1 + e * Math.cos(nu));
  const k = Math.sqrt(gm / p);
  // Yarıçap ve dik bileşen: v_r = k e sin ν, v_t = k (1 + e cos ν)
  const vr = k * e * Math.sin(nu);
  const vt = k * (1 + e * Math.cos(nu));
  const c = Math.cos(nu), s = Math.sin(nu);
  return { r: [r * c, r * s], v: [vr * c - vt * s, vr * s + vt * c] };
}

/** Elips için dönem (kpc/(km/s) biriminde); aksi halde sonsuz. */
export function donem(y: Yorunge): number {
  if (y.e >= 1) return Infinity;
  const a = y.rp / (1 - y.e);
  return 2 * Math.PI * Math.sqrt((a * a * a) / y.gm);
}

/** İki çekirdeğin konumları: kütle merkezi başlangıçta. rel = çekirdek 2 − çekirdek 1. */
export function cekirdekler(rel: Vek2, m1: number, m2: number): { c1: Vek2; c2: Vek2 } {
  const M = m1 + m2;
  return { c1: [(-m2 / M) * rel[0], (-m2 / M) * rel[1]], c2: [(m1 / M) * rel[0], (m1 / M) * rel[1]] };
}

// ---------- Sayısal tümlev (testler ve Andromeda modeli için) ----------

export interface Durum { r: Vek2; v: Vek2 }

/** Yumuşatılmış çekim ivmesi (iki nokta kütle, ε yumuşatma): a = −GM r / (r² + ε²)^{3/2}. */
export function cekimIvmesi(r: Vek2, gm: number, eps = 0): Vek2 {
  const d = Math.pow(r[0] * r[0] + r[1] * r[1] + eps * eps, 1.5);
  return [(-gm * r[0]) / d, (-gm * r[1]) / d];
}

export type IvmeFn = (r: Vek2, v: Vek2, t: number) => Vek2;

/** Sıçrayan kurbağa (leapfrog, KDK) tek adım. */
export function kdkAdim(d: Durum, dt: number, a: IvmeFn, t = 0): Durum {
  let ac = a(d.r, d.v, t);
  const vy: Vek2 = [d.v[0] + 0.5 * dt * ac[0], d.v[1] + 0.5 * dt * ac[1]];
  const r: Vek2 = [d.r[0] + dt * vy[0], d.r[1] + dt * vy[1]];
  ac = a(r, vy, t + dt);
  return { r, v: [vy[0] + 0.5 * dt * ac[0], vy[1] + 0.5 * dt * ac[1]] };
}

/** Özgül enerji: v²/2 − GM/√(r²+ε²) (yumuşatmayla uyumlu potansiyel). */
export function enerji(d: Durum, gm: number, eps = 0): number {
  return 0.5 * (d.v[0] * d.v[0] + d.v[1] * d.v[1]) - gm / Math.sqrt(d.r[0] * d.r[0] + d.r[1] * d.r[1] + eps * eps);
}

/** Özgül açısal momentum (z bileşeni). */
export const momentum = (d: Durum) => d.r[0] * d.v[1] - d.r[1] * d.v[0];
