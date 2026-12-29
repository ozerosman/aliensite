// Işık sensörleri hesabı: LDR (fotoiletken direnç ve birinci derece dinamik) ile fotodiyot (akım ve RC kesim).
// Saf SI birimleri (lx, Ω, S, s, Hz, m, W, A, F); DOM ve Three.js yok.

export interface LdrDurum {
  /** Anlık iletkenlik G (S). */
  iletkenlik: number;
  /** Anlık direnç R = 1 / G (Ω). */
  direnc: number;
}

export interface LdrGirdi {
  /** Aydınlık şiddeti E (lx). */
  aydinlik: number;
  /** İletkenlik yükselme zaman sabiti (s). */
  tauYukselme?: number;
  /** İletkenlik düşme zaman sabiti (s). */
  tauDusme?: number;
}

export const ISIK = {
  /** Temel elektrik yükü q (C). */
  q: 1.602176634e-19,
  /** Planck sabiti h (J·s). */
  h: 6.62607015e-34,
  /** Boşluktaki ışık hızı c (m/s). */
  c: 299792458,
  /** 10 lx'te LDR durağan direnci (Ω) — kabul. */
  ldrR10: 15000,
  /** LDR referans aydınlığı (lx) — kabul. */
  ldrERef: 10,
  /** LDR güç yasası üssü γ — kabul. */
  ldrGama: 0.7,
  /** LDR iletkenlik yükselme zaman sabiti (s) — kabul. */
  ldrTauYukselme: 0.03,
  /** LDR iletkenlik düşme zaman sabiti (s) — kabul. */
  ldrTauDusme: 0.06,
  /** Fotodiyot kuantum verimi η (birimsiz) — kabul. */
  kuantumVerimi: 0.7,
  /** Referans ışık dalga boyu (m) — kabul. */
  dalgaBoyu: 650e-9,
  /** Fotodiyot yük direnci R (Ω) — kabul. */
  fotodiyotR: 100e3,
  /** Fotodiyot sığası C (F) — kabul. */
  fotodiyotC: 10e-12,
} as const;

/** LDR durağan direnci R = 15 kΩ · (E / 10 lx)^−0,7 (Ω). */
export function ldrDirenci(aydinlik: number): number {
  if (!(aydinlik > 0)) return Infinity;
  return ISIK.ldrR10 * Math.pow(aydinlik / ISIK.ldrERef, -ISIK.ldrGama);
}

/** LDR durağan iletkenliği G = 1 / R (S). */
export function ldrIletkenligi(aydinlik: number): number {
  if (!(aydinlik > 0)) return 0;
  return 1 / ldrDirenci(aydinlik);
}

/** Simetrik zaman sabitli (τ) birinci derece sistemde küçük sinüs titreşiminin genlik oranı |H(f)|. */
export function ldrTitresimGenligi(frekans: number, tau: number = ISIK.ldrTauYukselme): number {
  const x = 2 * Math.PI * frekans * tau;
  return 1 / Math.sqrt(1 + x * x);
}

/**
 * LDR iletkenliğinin dt (s) sonundaki kesin analitik adımı.
 * Aydınlık artarken (hedef ≥ mevcut) yükselme, azalırken düşme zaman sabiti kullanılır; dt = 1/60 s için kesindir.
 */
export function adim(durum: LdrDurum, girdi: LdrGirdi, dt: number): LdrDurum {
  const hedef = ldrIletkenligi(girdi.aydinlik);
  if (!(dt > 0)) {
    return {
      iletkenlik: durum.iletkenlik,
      direnc: durum.iletkenlik > 0 ? 1 / durum.iletkenlik : Infinity,
    };
  }
  const tau =
    hedef >= durum.iletkenlik
      ? (girdi.tauYukselme ?? ISIK.ldrTauYukselme)
      : (girdi.tauDusme ?? ISIK.ldrTauDusme);
  const g = tau > 0 ? hedef + (durum.iletkenlik - hedef) * Math.exp(-dt / tau) : hedef;
  return { iletkenlik: g, direnc: g > 0 ? 1 / g : Infinity };
}

/** Fotodiyot fotoakımı I = η · (q·λ / (h·c)) · P (A). */
export function fotodiyotAkimi(
  guc: number,
  dalgaBoyu: number = ISIK.dalgaBoyu,
  verim: number = ISIK.kuantumVerimi,
): number {
  if (!(guc > 0) || !(dalgaBoyu > 0)) return 0;
  return ((verim * ISIK.q * dalgaBoyu) / (ISIK.h * ISIK.c)) * guc;
}

/** Fotodiyot RC −3 dB kesim frekansı f_c = 1 / (2πRC) (Hz). */
export function fotodiyotKesim(r: number = ISIK.fotodiyotR, c: number = ISIK.fotodiyotC): number {
  return 1 / (2 * Math.PI * r * c);
}
