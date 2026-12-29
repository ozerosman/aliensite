// NTC termistör hesabı: B-denklemi (iki yönlü), birinci derece ısınma ve ölçüm akımının kendi ısıtması.
// Saf SI birimleri (K, Ω, s, W/K, A, W); DOM ve Three.js yok.

export interface TermistorDurum {
  /** Termistörün anlık sıcaklığı (K). */
  sicaklik: number;
  /** Anlık direnç R(T) (Ω). */
  direnc: number;
  /** Ölçüm akımının harcadığı anlık güç I²R(T) (W). */
  guc: number;
}

export interface TermistorGirdi {
  /** Ortam sıcaklığı (K). */
  ortam: number;
  /** Ölçüm akımı I (A). */
  akim?: number;
  /** Isıl zaman sabiti τ (s). */
  tau?: number;
  /** Isıl yayma sabiti δ (W/K). */
  yayma?: number;
}

export const TERMISTOR = {
  /** 0 °C'nin Kelvin karşılığı (K). */
  sifirC: 273.15,
  /** Referans sıcaklık T₀ = 25 °C (K) — kabul. */
  t0: 298.15,
  /** 25 °C'deki anma direnci R₀ (Ω) — kabul. */
  r0: 10000,
  /** NTC B sabiti (K) — kabul. */
  b: 3950,
  /** Isıl zaman sabiti τ (s) — kabul. */
  tau: 8,
  /** Isıl yayma sabiti δ (W/K) — kabul. */
  yayma: 2e-3,
} as const;

/** NTC direnci R(T) = R₀·exp(B·(1/T − 1/T₀)) (Ω; T Kelvin). */
export function direnc(
  sicaklikK: number,
  r0: number = TERMISTOR.r0,
  b: number = TERMISTOR.b,
  t0: number = TERMISTOR.t0,
): number {
  if (!(sicaklikK > 0)) return Infinity;
  return r0 * Math.exp(b * (1 / sicaklikK - 1 / t0));
}

/** Ters işlev: dirençten (Ω) sıcaklık T (K). */
export function sicaklik(
  r: number,
  r0: number = TERMISTOR.r0,
  b: number = TERMISTOR.b,
  t0: number = TERMISTOR.t0,
): number {
  if (!(r > 0) || !(r0 > 0) || !(b > 0) || !(t0 > 0)) return NaN;
  const ters = 1 / t0 + Math.log(r / r0) / b;
  return ters > 0 ? 1 / ters : NaN;
}

/** Sabit akımda kendi ısıtma gücü P = I²·R(T) (W). */
export function kendiIsitmaGucu(
  sicaklikK: number,
  akim: number,
  r0: number = TERMISTOR.r0,
  b: number = TERMISTOR.b,
  t0: number = TERMISTOR.t0,
): number {
  return akim * akim * direnc(sicaklikK, r0, b, t0);
}

/**
 * Sabit ölçüm akımıyla kendi ısıtma dengesindeki sıcaklık T_denge (K):
 * δ·(T − T_ortam) = I²·R(T). R(T) sıcaklıkla azaldığı için tek ve kararlı kök vardır.
 */
export function dengeSicakligi(
  ortamK: number,
  akim: number,
  yayma: number = TERMISTOR.yayma,
  r0: number = TERMISTOR.r0,
  b: number = TERMISTOR.b,
  t0: number = TERMISTOR.t0,
): number {
  const i2 = akim * akim;
  if (!(i2 > 0) || !(yayma > 0)) return ortamK;
  let alt = ortamK;
  let ust = ortamK + (i2 * direnc(ortamK, r0, b, t0)) / yayma;
  for (let k = 0; k < 64; k++) {
    const orta = 0.5 * (alt + ust);
    const fark = orta - ortamK - (i2 * direnc(orta, r0, b, t0)) / yayma;
    if (fark > 0) ust = orta;
    else alt = orta;
  }
  return 0.5 * (alt + ust);
}

/**
 * Termistörün dt (s) sonundaki ısıl adımı:
 * dT/dt = (T_ortam + I²·R(T)/δ − T) / τ. dt = 1/60 s ve büyük dt için alt adımlı RK4 kullanılır.
 */
export function adim(durum: TermistorDurum, girdi: TermistorGirdi, dt: number): TermistorDurum {
  const akim = girdi.akim ?? 0;
  const tau = girdi.tau ?? TERMISTOR.tau;
  const yayma = girdi.yayma ?? TERMISTOR.yayma;
  const ortam = girdi.ortam;

  if (!(dt > 0)) {
    const r = direnc(durum.sicaklik);
    return { sicaklik: durum.sicaklik, direnc: r, guc: akim * akim * r };
  }

  let t = durum.sicaklik;
  const i2 = akim * akim;
  if (!(tau > 0)) {
    t = dengeSicakligi(ortam, akim, yayma);
  } else if (!(i2 > 0) || !(yayma > 0)) {
    t = ortam + (t - ortam) * Math.exp(-dt / tau);
  } else {
    const maksAdim = Math.max(1e-4, tau / 16);
    const n = Math.max(1, Math.ceil(dt / maksAdim));
    const h = dt / n;
    const turev = (x: number) => (ortam + (i2 * direnc(x)) / yayma - x) / tau;
    for (let k = 0; k < n; k++) {
      const k1 = turev(t);
      const k2 = turev(t + 0.5 * h * k1);
      const k3 = turev(t + 0.5 * h * k2);
      const k4 = turev(t + h * k3);
      t += (h / 6) * (k1 + 2 * k2 + 2 * k3 + k4);
    }
  }

  const r = direnc(t);
  return { sicaklik: t, direnc: r, guc: i2 * r };
}
