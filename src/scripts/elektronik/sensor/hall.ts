// Hall sensörü hesabı: Hall gerilimi, silindir mıknatısın eksenindeki manyetik alan ve histerezisli anahtar kipi.
// Saf SI birimleri (A, T, m, V, C); DOM ve Three.js yok.

export interface HallAnahtarDurum {
  /** Anahtar çıkışı açık (etkin) mi? */
  acik: boolean;
}

export interface HallAnahtarGirdi {
  /** Algılanan manyetik akı yoğunluğu B (T). */
  b: number;
  /** Açılma eşiği B_op (T). */
  acmaEsigi?: number;
  /** Kapanma eşiği B_rp (T). */
  kapamaEsigi?: number;
}

export const HALL = {
  /** Temel elektrik yükü q (C). */
  q: 1.602176634e-19,
  /** Tipik Hall besleme akımı I (A) — kabul. */
  akim: 1e-3,
  /** Yarı iletken taşıyıcı yoğunluğu n (1/m³) — kabul. */
  tasiyiciYogunlugu: 1e21,
  /** Hall levhası kalınlığı t (m) — kabul. */
  kalinlik: 10e-6,
  /** Silindir mıknatıs artık akı yoğunluğu B_r (T) — kabul. */
  br: 1.2,
  /** Silindir mıknatıs yarıçapı R (m) — kabul. */
  miknatisYaricap: 5e-3,
  /** Silindir mıknatıs boyu L (m) — kabul. */
  miknatisBoy: 5e-3,
  /** Anahtar kipi açılma eşiği B_op = 10 mT (T) — kabul. */
  acmaEsigi: 10e-3,
  /** Anahtar kipi kapanma eşiği B_rp = 6 mT (T) — kabul. */
  kapamaEsigi: 6e-3,
} as const;

/** Hall gerilimi V_H = I·B / (n·q·t) (V). Alan ters dönünce gerilimin işareti ters döner. */
export function hallGerilimi(
  b: number,
  akim: number = HALL.akim,
  tasiyiciYogunlugu: number = HALL.tasiyiciYogunlugu,
  kalinlik: number = HALL.kalinlik,
): number {
  return (akim * b) / (tasiyiciYogunlugu * HALL.q * kalinlik);
}

/**
 * Eksenel mıknatıslanmış silindir mıknatısın yüzeyinden z (m) uzaklıkta eksen üzerindeki manyetik alanı (T):
 * B(z) = (B_r / 2) · [ (z + L)/√((z + L)² + R²) − z/√(z² + R²) ].
 */
export function silindirAlani(
  z: number,
  br: number = HALL.br,
  yaricap: number = HALL.miknatisYaricap,
  boy: number = HALL.miknatisBoy,
): number {
  const d = Math.max(0, z);
  return 0.5 * br * ((d + boy) / Math.hypot(d + boy, yaricap) - d / Math.hypot(d, yaricap));
}

/**
 * Histerezisli tek kutuplu Hall anahtarı adımı:
 * B ≥ açma eşiğinde açılır (10 mT), B ≤ kapama eşiğinde kapanır (6 mT), arada önceki durumunu korur.
 */
export function adim(durum: HallAnahtarDurum, girdi: HallAnahtarGirdi, _dt = 0): HallAnahtarDurum {
  const acma = girdi.acmaEsigi ?? HALL.acmaEsigi;
  const kapama = girdi.kapamaEsigi ?? HALL.kapamaEsigi;
  if (durum.acik) {
    return { acik: girdi.b > kapama };
  }
  return { acik: girdi.b >= acma };
}
