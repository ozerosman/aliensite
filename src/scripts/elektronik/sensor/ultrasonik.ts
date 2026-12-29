// Ultrasonik mesafe sensörü hesabı: sıcaklığa bağlı ses hızı, gidiş-dönüş süresi, eğik duvar yankı gücü ve darbe konumu.
// Saf SI birimleri (K, m, s, m/s, rad); DOM ve Three.js yok.

const RAD = Math.PI / 180;

export type DarbeAsama = 'beklemede' | 'gidis' | 'yanki' | 'alindi' | 'yankiYok';

export interface DarbeKonumu {
  /** Darbenin anlık aşaması. */
  asama: DarbeAsama;
  /** Dalga cephesinin x konumu (m; sensör 0'da, duvar +mesafe'de). */
  x: number;
  /** Dalga cephesinin yanal y konumu (m; dik duvarda 0, eğik duvarda 2θ sapar). */
  y: number;
  /** Darbe çıkışından bu yana geçen süre (s). */
  t: number;
  /** Yansıyan yankının göreli güç oranı (0..1). */
  guc: number;
  /** Yankı gücü algılama eşiğinin üstünde mi? */
  yankiVar: boolean;
  /** Yankının yansıma sapma açısı 2θ (rad). */
  sapma: number;
}

export interface UltrasonikOlcum {
  /** Yankı algılandı mı? Eşik altında false ("yankı yok"). */
  yankiVar: boolean;
  /** Göreli yankı gücü (0..1). */
  guc: number;
  /** Gerçek gidiş-dönüş süresi (s); yankı yoksa null. */
  sure: number | null;
  /** Varsayılan ses hızıyla okunan mesafe (m); yankı yoksa null. */
  okunan: number | null;
  /** Yankı sapma açısı 2θ (rad). */
  sapma: number;
}

export interface UltrasonikGirdi {
  /** Sensör ile duvar arasındaki mesafe (m). */
  mesafe: number;
  /** Duvarın normalden eğim açısı θ (rad; 0 dik duvar). */
  duvarAcisi?: number;
  /** Hava sıcaklığı (K). */
  sicaklik?: number;
  /** Algılama güç eşiği (birimsiz). */
  esik?: number;
}

export const ULTRASONIK = {
  /** 0 °C'de kuru havada ses hızı (m/s). */
  c0: 331.3,
  /** 0 °C'nin Kelvin karşılığı (K). */
  sifirC: 273.15,
  /** Sensörün varsaydığı oda sıcaklığı: 20 °C (K) — kabul. */
  varsayilanSicaklik: 293.15,
  /** Yankı gücünün yarıya düştüğü sapma açısı 15° (rad) — kabul. */
  yariGucAci: 15 * RAD,
  /** Yankı algılama eşiği (%5 güç oranı) — kabul. */
  yankiEsigi: 0.05,
} as const;

/** Havada ses hızı c = 331,3·√(T / 273,15) (m/s; T Kelvin). */
export function sesHizi(sicaklikK: number = ULTRASONIK.varsayilanSicaklik): number {
  if (!(sicaklikK > 0)) return 0;
  return ULTRASONIK.c0 * Math.sqrt(sicaklikK / ULTRASONIK.sifirC);
}

/** Verilen mesafe (m) ve hava sıcaklığı (K) için gidiş-dönüş süresi t = 2d / c (s). */
export function gidisDonusSuresi(mesafe: number, sicaklikK: number = ULTRASONIK.varsayilanSicaklik): number {
  const c = sesHizi(sicaklikK);
  if (!(c > 0)) return Infinity;
  return (2 * Math.max(0, mesafe)) / c;
}

/** Gidiş-dönüş süresinden (s) varsayılan sıcaklıkta hesaplanan mesafe d = c·t / 2 (m). */
export function okunanMesafe(sure: number, varsayilanSicaklikK: number = ULTRASONIK.varsayilanSicaklik): number {
  return 0.5 * sesHizi(varsayilanSicaklikK) * Math.max(0, sure);
}

/** Eğik duvardan (açı θ, rad) dönen yankının göreli gücü: 2^−(2θ / 15°)² (kabul). */
export function yankiGucu(duvarAcisiRad: number, yariGucAci: number = ULTRASONIK.yariGucAci): number {
  const oran = (2 * duvarAcisiRad) / yariGucAci;
  return Math.pow(2, -(oran * oran));
}

/**
 * Tek ölçüm sonucu: gerçek sıcaklıkta gidiş-dönüş süresi, varsayılan sıcaklıkta okunan mesafe
 * ve eğik duvarda eşik kontrolü (eşik altında yankiVar = false, sure = null, okunan = null).
 */
export function olc(
  mesafe: number,
  duvarAcisiRad = 0,
  gercekSicaklikK: number = ULTRASONIK.varsayilanSicaklik,
  varsayilanSicaklikK: number = ULTRASONIK.varsayilanSicaklik,
  esik: number = ULTRASONIK.yankiEsigi,
): UltrasonikOlcum {
  const sapma = 2 * duvarAcisiRad;
  const guc = yankiGucu(duvarAcisiRad);
  const yankiVar = guc >= esik && mesafe >= 0;
  if (!yankiVar) {
    return { yankiVar: false, guc, sure: null, okunan: null, sapma };
  }
  const sure = gidisDonusSuresi(mesafe, gercekSicaklikK);
  return { yankiVar: true, guc, sure, okunan: okunanMesafe(sure, varsayilanSicaklikK), sapma };
}

/**
 * Darbenin ve yankının t (s) anındaki yeri (sahne çizimi için):
 * Sensör (0, 0), duvar (mesafe, 0). Gidişte +x boyunca ilerler, duvardan 2θ saparak geri döner.
 */
export function darbeKonumu(
  t: number,
  mesafe: number,
  duvarAcisiRad = 0,
  sicaklikK: number = ULTRASONIK.varsayilanSicaklik,
  esik: number = ULTRASONIK.yankiEsigi,
): DarbeKonumu {
  const d = Math.max(0, mesafe);
  const c = sesHizi(sicaklikK);
  const sapma = 2 * duvarAcisiRad;
  const guc = yankiGucu(duvarAcisiRad);
  const yankiVar = guc >= esik;

  if (t < 0 || !(c > 0)) {
    return { asama: 'beklemede', x: 0, y: 0, t, guc, yankiVar, sapma };
  }

  const tDuvar = d / c;
  if (t <= tDuvar) {
    return { asama: 'gidis', x: c * t, y: 0, t, guc, yankiVar, sapma };
  }

  const tDonus = 2 * tDuvar;
  if (t < tDonus) {
    const s = c * (t - tDuvar);
    return {
      asama: 'yanki',
      x: d - s * Math.cos(sapma),
      y: s * Math.sin(sapma),
      t,
      guc,
      yankiVar,
      sapma,
    };
  }

  return {
    asama: yankiVar ? 'alindi' : 'yankiYok',
    x: d * (1 - Math.cos(sapma)),
    y: d * Math.sin(sapma),
    t,
    guc,
    yankiVar,
    sapma,
  };
}

/** Darbe durumunu dt (s) kadar ilerletir (kesin kapalı biçimli çözüm; her dt için doğrudur). */
export function adim(durum: DarbeKonumu, girdi: UltrasonikGirdi, dt: number): DarbeKonumu {
  const t = durum.t + Math.max(0, dt);
  return darbeKonumu(
    t,
    girdi.mesafe,
    girdi.duvarAcisi ?? 0,
    girdi.sicaklik ?? ULTRASONIK.varsayilanSicaklik,
    girdi.esik ?? ULTRASONIK.yankiEsigi,
  );
}
