// RAFIN YENİ PARÇALARI (v0.85.0): Zener, Schottky, DC motor, röle, aktif/pasif buzzer, NE555.
// Saf hesap; DOM, Three ve sahne yok. Her parça Eleman[] döndürür (yariIletken biçimi) ve çözümden durumunu okur.
import type { Eleman, Olay } from './cozucu.ts';

const TAU = 2 * Math.PI;

// ================================================================ ZENER & SCHOTTKY
/**
 * 1N4733A (Zener, 5,1 V): datasheet'in iki satırından — 5,1 V @ 49 mA ve dinamik direnç 7 Ω.
 * Bu 7 Ω'un 5 Ω'unu gövde direncine (rs) vermek kabul.
 * 1N5819 (Schottky): datasheet'in iki ileri noktasından (0,34 V @ 0,1 A; 0,9 V @ 3 A);
 * ters kaçağı bu modelde yoktur.
 */
export interface RafDiyotParam {
  is: number;
  n: number;
  rs: number;
  bv?: number;
  ibv?: number;
  nbv?: number;
}

export const RAF_DIYOT = {
  '1N4733A': { is: 1e-9, n: 1.7, rs: 5, bv: 4.855, ibv: 0.049, nbv: 3.79 },
  '1N5819': { is: 1.126e-6, n: 1.1, rs: 0.16 },
} as const satisfies Record<string, RafDiyotParam>;

export type RafDiyotTur = keyof typeof RAF_DIYOT;

/** Zener veya Schottky diyodu için çözücü elemanı (b: [anot, katot]). */
export function diyotEleman(tur: RafDiyotTur, b: readonly number[]): Eleman[] {
  const p: RafDiyotParam = RAF_DIYOT[tur];
  return [{ t: 'D', a: b[0], b: b[1], ...p }];
}

// ================================================================ DC MOTOR
/**
 * Mabuchi FA-130RA-2270 (datasheet, 1,5 V anma): yüksüz 9100 devir/dk ve 0,20 A; duruş akımı 2,20 A,
 * duruş torku 2,55 mN·m; çalışma aralığı 1,5–3,0 V.
 * Kabuller: rotor eylemsizliği J = 1e-7 kg·m² (130 boyu motor için büyüklük mertebesi),
 * sargı endüktansı L = 0,2 mH, mekanik sürtünme hızla orantılı (Rs = 6,82 Ω).
 */
const MOTOR_R = 1.5 / 2.2; // 0,6818… Ω
const MOTOR_W0 = (9100 * TAU) / 60;
const MOTOR_KE = (1.5 - 0.2 * MOTOR_R) / MOTOR_W0; // 1,431e-3 V·s
const MOTOR_J = 1e-7;
const MOTOR_RS = (1.5 - 0.2 * MOTOR_R) / 0.2; // 6,818… Ω

export const MOTOR = {
  ad: 'Mabuchi FA-130RA-2270',
  Vn: 1.5,
  Vmin: 1.5,
  Vmax: 3,
  rpm0: 9100,
  I0: 0.2,
  Idur: 2.2,
  Tdur: 2.55e-3,
  R: MOTOR_R,
  L: 0.2e-3,
  J: MOTOR_J,
  ke: MOTOR_KE,
  C: MOTOR_J / (MOTOR_KE * MOTOR_KE),
  Rs: MOTOR_RS,
  Rtutulu: 1e-3,
} as const;

export interface MotorDurum {
  /** Milin dönüş hızı (devir/dakika, büyüklük). */
  devir: number;
  /** Dönüş yönü: +1 ileri, −1 geri, 0 durgun (< 1 devir/dk). */
  yon: -1 | 0 | 1;
  /** Açısal hız (rad/s, işaretli). */
  w: number;
  /** Geri-EMK (V). */
  emk: number;
  /** Sargı akımı (A). */
  akim: number;
  /** Net mil torku (N·m): sürtünme akımı düşüldükten sonra yüke ve eylemsizliğe kalan tork. */
  tork: number;
}

/**
 * DC motor elektrik eşdeğeri: b = [+, −], yeni() geri-EMK iç düğümünü açar.
 * Seri R ve L'nin ardından paralel C = J/ke² ve sürtünme direnci Rs.
 * yuk: 0…1 arası mil yükü (kabul: paralel direnç R / (2·yuk)); tutulu: mil elle tutulursa 1 mΩ.
 * İlk eleman (L+R) sargı akımını, ikinci eleman (C) geri-EMK uçlarını taşır.
 */
export function motorEleman(b: readonly number[], yeni: () => number, yuk = 0, tutulu = false): Eleman[] {
  const ic = yeni();
  const el: Eleman[] = [
    { t: 'L', a: b[0], b: ic, l: MOTOR.L, rs: MOTOR.R },
    { t: 'C', a: ic, b: b[1], c: MOTOR.C },
    { t: 'R', a: ic, b: b[1], r: MOTOR.Rs },
  ];
  if (tutulu) {
    el.push({ t: 'R', a: ic, b: b[1], r: MOTOR.Rtutulu });
  } else if (yuk > 0) {
    const y = Math.min(1, Math.max(0, yuk));
    el.push({ t: 'R', a: ic, b: b[1], r: MOTOR.R / (2 * y) });
  }
  return el;
}

/** Çözümden motor durumunu okur. baslangic: motorEleman()'ın devre listesindeki ilk indeksi. */
export function motorDurum(v: ArrayLike<number>, akim: ArrayLike<number>, el: readonly Eleman[], baslangic: number): MotorDurum {
  const cEl = el[baslangic + 1];
  const emk = cEl ? (v[cEl.a] ?? 0) - (v[cEl.b] ?? 0) : 0;
  const i = akim[baslangic] ?? 0;
  const w = emk / MOTOR.ke;
  const rpm = (w * 60) / TAU;
  const devir = Math.abs(rpm);
  const yon: -1 | 0 | 1 = devir < 1 ? 0 : rpm > 0 ? 1 : -1;
  const tork = MOTOR.ke * (i - emk / MOTOR.Rs);
  return { devir, yon, w, emk, akim: i, tork };
}

// ================================================================ RÖLE
/**
 * Songle SRD-05VDC-SL-C (datasheet: 5 V anma, bobin 70 Ω ±%10, çekme ≤ %75 = 53,6 mA, bırakma ≥ %10 = 7,14 mA).
 * Bobin endüktansı 58 mH (tipik kabul).
 * Not: Armatürün yolda geçen mekanik süresi (çalışma/bırakma gecikmesi) bu hesapta yoktur;
 * kontaklar bobin akımı çekme veya bırakma eşiğine vardığı anda değişir.
 */
export const ROLE = {
  ad: 'Songle SRD-05VDC-SL-C',
  Vanma: 5,
  R: 70,
  L: 0.058,
  cek: (0.75 * 5) / 70,
  birak: (0.1 * 5) / 70,
} as const;

export interface RoleDurum {
  cekili: boolean;
  bobinAkimi: number;
}

/**
 * Röle elemanları: b = [bobin1, bobin2, COM, NO, NC].
 * bobinIndeks: bu işlevin döndürdüğü elemanların devre listesindeki başlangıç indeksi (bobinin indeksi).
 */
export function roleEleman(b: readonly number[], bobinIndeks: number): Eleman[] {
  return [
    { t: 'L', a: b[0], b: b[1], l: ROLE.L, rs: ROLE.R },
    { t: 'K', a: b[2], b: b[3], bobin: bobinIndeks, cek: ROLE.cek, birak: ROLE.birak, kapaliyken: true },
    { t: 'K', a: b[2], b: b[4], bobin: bobinIndeks, cek: ROLE.cek, birak: ROLE.birak, kapaliyken: false },
  ];
}

/**
 * Çözümden röle durumunu okur.
 * Zaman benzetiminde olaylar verilirse son NO kontağı olayından çekili hâli okunur;
 * DC çözümünde (olaylar verilmezse) bobin akımının çekme eşiğine göre durumu belirlenir.
 */
export function roleDurum(akim: ArrayLike<number>, bobinIndeks: number, olaylar?: readonly Olay[]): RoleDurum {
  const bobinAkimi = akim[bobinIndeks] ?? 0;
  let cekili = false;
  if (olaylar) {
    const noIndeks = bobinIndeks + 1;
    for (let i = olaylar.length - 1; i >= 0; i--) {
      if (olaylar[i].el === noIndeks) { cekili = olaylar[i].hal; break; }
    }
  } else {
    cekili = Math.abs(bobinAkimi) >= ROLE.cek;
  }
  return { cekili, bobinAkimi };
}

// ================================================================ BUZZER (AKTİF VE PASİF)
/** Aktif 5 V buzzer: 167 Ω (kabul, ≈ 30 mA @ 5 V), 3 V üstünde öter, 2,3 kHz (kabul). */
export const AKTIF_BUZZER = {
  R: 167,
  Vesik: 3,
  f: 2300,
} as const;

export interface AktifBuzzerDurum {
  otuyor: boolean;
  frekans: number;
  gerilim: number;
  akim: number;
}

/** Aktif buzzer çözücü elemanı: b = [+, −]. */
export function aktifBuzzerEleman(b: readonly number[]): Eleman[] {
  return [{ t: 'R', a: b[0], b: b[1], r: AKTIF_BUZZER.R }];
}

/** Çözümden aktif buzzer durumunu okur (b: [+, −]). */
export function aktifBuzzerDurum(v: ArrayLike<number>, b: readonly number[]): AktifBuzzerDurum {
  const gerilim = (v[b[0]] ?? 0) - (v[b[1]] ?? 0);
  const otuyor = gerilim > AKTIF_BUZZER.Vesik;
  return { otuyor, frekans: otuyor ? AKTIF_BUZZER.f : 0, gerilim, akim: gerilim / AKTIF_BUZZER.R };
}

/**
 * Pasif piezo buzzer — Murata PKM13EPYH4000-A0 (datasheet): ø12,6 mm, 4 kHz rezonans,
 * sığa 5,5 nF, 70 dB (10 cm'de, 1,5 V tepe sinyalle), gerilim sınırı 25 V.
 * Q = 8 datasheet'te yok, temsilî kabul.
 */
export const PASIF_BUZZER = {
  ad: 'Murata PKM13EPYH4000-A0',
  f0: 4000,
  C: 5.5e-9,
  SPL0: 70,
  V0: 1.5,
  uzak: 0.1,
  Q: 8,
  Vmax: 25,
} as const;

/** Diyafram genliği, rezonansta 1 olacak biçimde: (1/Q) / √((1 − r²)² + (r/Q)²), r = f/f0. */
export function buzzerGenlik(f: number, Q: number = PASIF_BUZZER.Q): number {
  const r = f / PASIF_BUZZER.f0;
  return 1 / Q / Math.sqrt((1 - r * r) ** 2 + (r / Q) ** 2);
}

/** Ses basıncı yaklaşığı (dB SPL @ 10 cm): rezonansta datasheet değeri, gerilim ve diyafram genliğiyle ölçekli. */
export function buzzerSPL(f: number, Vtepe: number, Q: number = PASIF_BUZZER.Q): number {
  return PASIF_BUZZER.SPL0 + 20 * Math.log10(Vtepe / PASIF_BUZZER.V0) + 20 * Math.log10(buzzerGenlik(f, Q));
}

/** Pasif piezo buzzer çözücü elemanı: b = [a, b]. */
export function pasifBuzzerEleman(b: readonly number[]): Eleman[] {
  return [{ t: 'C', a: b[0], b: b[1], c: PASIF_BUZZER.C }];
}

export interface PasifBuzzerDurum {
  otuyor: boolean;
  frekans: number;
  vTepe: number;
  spl: number;
}

/**
 * Pasif buzzer'ın uç gerilimi zaman dizisinden (t, v) temel bileşen frekansını, tepe genliğini ve SPL düzeyini okur.
 * Sabit (DC) gerilimde pasif buzzer ses çıkarmaz.
 */
export function pasifBuzzerDurum(t: readonly number[], v: readonly number[]): PasifBuzzerDurum {
  const n = Math.min(t.length, v.length);
  if (n < 3) return { otuyor: false, frekans: 0, vTepe: 0, spl: 0 };
  const sure = t[n - 1] - t[0];
  if (sure <= 0) return { otuyor: false, frekans: 0, vTepe: 0, spl: 0 };

  // Zaman ağırlıklı ortalama (DC bileşen) ve tepeden tepeye salınım
  let alan = 0;
  let vMin = v[0], vMax = v[0];
  for (let i = 1; i < n; i++) {
    const dt = t[i] - t[i - 1];
    if (dt > 0) alan += 0.5 * (v[i - 1] + v[i]) * dt;
    if (v[i] < vMin) vMin = v[i];
    if (v[i] > vMax) vMax = v[i];
  }
  const vpp = vMax - vMin;
  if (vpp < 1e-3) return { otuyor: false, frekans: 0, vTepe: 0, spl: 0 };
  const vOrt = alan / sure;

  // Histerezisli yükselen sıfır geçişlerinden temel periyot
  const bant = 0.15 * vpp;
  let altGordu = v[0] - vOrt <= -bant;
  const gecisT: number[] = [];
  const gecisI: number[] = [];
  for (let i = 1; i < n; i++) {
    const y0 = v[i - 1] - vOrt;
    const y1 = v[i] - vOrt;
    if (y0 <= -bant) altGordu = true;
    if (altGordu && y0 <= 0 && y1 > 0) {
      const oran = -y0 / (y1 - y0);
      gecisT.push(t[i - 1] + oran * (t[i] - t[i - 1]));
      gecisI.push(i);
      altGordu = false;
    } else if (y1 >= bant) {
      altGordu = false;
    }
  }
  if (gecisT.length < 2) return { otuyor: false, frekans: 0, vTepe: 0, spl: 0 };

  const tIlk = gecisT[0];
  const tSon = gecisT[gecisT.length - 1];
  const pencere = tSon - tIlk;
  if (pencere <= 0) return { otuyor: false, frekans: 0, vTepe: 0, spl: 0 };
  const frekans = (gecisT.length - 1) / pencere;
  const w = TAU * frekans;

  // Tam periyotlar üzerinde temel Fourier bileşeni (yamuk integrali; eşit olmayan adımlara uygun)
  let cTop = 0, sTop = 0;
  const iBas = gecisI[0];
  const iBit = gecisI[gecisI.length - 1];
  const ekle = (ta: number, ya: number, tb: number, yb: number) => {
    const dt = tb - ta;
    if (dt <= 0) return;
    cTop += 0.5 * (ya * Math.cos(w * ta) + yb * Math.cos(w * tb)) * dt;
    sTop += 0.5 * (ya * Math.sin(w * ta) + yb * Math.sin(w * tb)) * dt;
  };
  ekle(tIlk, 0, t[iBas], v[iBas] - vOrt);
  for (let i = iBas + 1; i < iBit; i++) {
    ekle(t[i - 1], v[i - 1] - vOrt, t[i], v[i] - vOrt);
  }
  ekle(t[iBit - 1], v[iBit - 1] - vOrt, tSon, 0);

  const a1 = (2 / pencere) * cTop;
  const b1 = (2 / pencere) * sTop;
  const vTepe = Math.hypot(a1, b1);
  if (vTepe <= 1e-3) return { otuyor: false, frekans: 0, vTepe: 0, spl: 0 };
  const spl = buzzerSPL(frekans, vTepe);
  return { otuyor: spl > 0, frekans, vTepe, spl };
}

// ================================================================ NE555
/**
 * Texas Instruments NE555 (SLFS022): besleme 4,5–16 V, bölücü 3 × 5 kΩ, boşaltma 0,15 V / 8 mA = 18,75 Ω.
 * Bacak sırası: 1 GND, 2 TRIG, 3 OUT, 4 RESET, 5 CONT, 6 THRES, 7 DISCH, 8 VCC.
 */
export const NE555 = {
  ad: 'NE555',
  Rd: 0.15 / 0.008,
  Rbol: 5e3,
  VccMin: 4.5,
  VccMax: 16,
} as const;

export const NE555_BACAK = ['GND', 'TRIG', 'OUT', 'RESET', 'CONT', 'THRES', 'DISCH', 'VCC'] as const;

export interface Ne555Durum {
  /** Çıkışın son hâli (yüksek mi). */
  yuksek: boolean;
  /** Kararlı salınım frekansı (Hz); salınım yoksa 0. */
  frekans: number;
  /** Doluluk oranı (0…1); salınım yoksa 0. */
  doluluk: number;
  /** Son yüksek darbenin süresi (s; tek atım kipinde darbe genişliği). */
  darbe: number;
}

/** NE555 çözücü elemanı. b: [1:GND, 2:TRIG, 3:OUT, 4:RESET, 5:CONT, 6:THRES, 7:DISCH, 8:VCC]. */
export function ne555Eleman(b: readonly number[]): Eleman[] {
  return [{
    t: 'T',
    a: b[7],
    b: b[0],
    tetik: b[1],
    cikis: b[2],
    reset: b[3],
    cont: b[4],
    esik: b[5],
    bos: b[6],
  }];
}

/**
 * Çözücünün olaylar listesinden 555 durumunu okur: son çıkış hâli, kararlı frekans, doluluk ve darbe süresi.
 * İlk kalkış çevrimi (kondansatör 0 V'tan dolduğu için daha uzundur) birden çok çevrim varsa dışlanır.
 */
export function ne555Durum(olaylar: readonly Olay[], elIndeks: number): Ne555Durum {
  const ev: Olay[] = [];
  for (let i = 0; i < olaylar.length; i++) {
    if (olaylar[i].el === elIndeks) ev.push(olaylar[i]);
  }
  const yuksek = ev.length > 0 ? ev[ev.length - 1].hal : false;

  let darbe = 0;
  for (let i = ev.length - 1; i >= 1; i--) {
    if (!ev[i].hal && ev[i - 1].hal) { darbe = ev[i].t - ev[i - 1].t; break; }
  }

  const cevrimler: { tY: number; tD: number }[] = [];
  for (let i = 0; i + 2 < ev.length; i++) {
    if (ev[i].hal && !ev[i + 1].hal && ev[i + 2].hal) {
      cevrimler.push({ tY: ev[i + 1].t - ev[i].t, tD: ev[i + 2].t - ev[i + 1].t });
    }
  }
  if (cevrimler.length === 0) return { yuksek, frekans: 0, doluluk: 0, darbe };

  const bas = cevrimler.length >= 2 ? 1 : 0;
  let tYTop = 0, tDTop = 0;
  for (let i = bas; i < cevrimler.length; i++) {
    tYTop += cevrimler[i].tY;
    tDTop += cevrimler[i].tD;
  }
  const tTop = tYTop + tDTop;
  const adet = cevrimler.length - bas;
  if (tTop <= 0) return { yuksek, frekans: 0, doluluk: 0, darbe };
  return { yuksek, frekans: adet / tTop, doluluk: tYTop / tTop, darbe };
}
