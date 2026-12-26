// TÜREV SAHNESİNİN KOREOGRAFİSİ (v0.36). Saf hesap: T zamanından kamerayı, noktaları ve eğrileri verir.
//
// Perdeler: 0 kesen (Q, P'ye yaklaşır) · 1 yakınlaştır (eğri düzleşir, kesen teğete döner)
//           2 köşe (|x| hiç düzleşmez: türev yok) · 3 türev eğrisi (P kayar, eğimler iz bırakır).
// Kamera P'ye (ya da köşeye) bağlı: yakınlaştırırken P ekranda sabit kalır, eğri P'nin çevresinde büyür.
// x ve y aynı oranda büyür; bu yüzden eğimin ekrandaki görünüşü gerçek eğimle aynıdır ve düzleşme dürüsttür.
import { dilim, yumusak, lerp, logLerp } from './zaman.ts';
import type { KameraDeger } from './gorunum.ts';

export const f1 = (x: number) => x * x * x - 3 * x;
export const df1 = (x: number) => 3 * x * x - 3;
export const PX = 1.2;
export const PY = f1(PX);
/** Başlangıç ölçeği: birim başına piksel. Karelerin 26 px'i 0,2 birim eder. */
export const SX0 = 130;
export const ZMAX = 3000;
export const ZKOSE = 2000;
/** Q'nun P'den ekrandaki yatay uzaklığı (px): yakınlaşırken sabit, matematikteki h = hpx / sx küçülür. */
export const HPX = 32.5;
export const H0 = 0.7;
export const KAYMA_A = -2.1;
export const KAYMA_B = 2.1;
/** Türev şeridi (perde 3): ekran yüksekliğine oranla sıfır çizgisi ve birim başına piksel. */
export const SERIT_Y = 0.8;
export const SERIT_OLCEK = 11;
export const KUB_FY = 0.31;
export const KUB_SX = 100;

/** P'den h uzakta Q alınınca kesenin eğimi. Fark bölümü cebirsel açılır: büyük yakınlaştırmada sayı gürültüsü olmasın. */
export const kesenEgim = (h: number) => df1(PX) + 3 * PX * h + h * h;

export interface TurevDurum {
  perde: number;
  kam: KameraDeger;
  kub: { alfa: number; kalem: number };
  mut: { alfa: number };
  p: { alfa: number };
  /** h: Q'nun P'den matematikteki uzaklığı (x yönünde). */
  kesen: { alfa: number; h: number };
  teget: number;
  /** Köşede iki yan: alfa ve ekrandaki uzaklık (px). */
  kose: { alfa: number; hpx: number; yok: number };
  kayma: { alfa: number; x: number; serit: number };
  /** Dinlenme ölçeğine göre büyütme. */
  zoom: number;
}

export function turevDurum(T: number, b: number[], _w: number, _h: number): TurevDurum {
  const perde = T >= b[3] ? 3 : T >= b[2] ? 2 : T >= b[1] ? 1 : 0;
  let ax = PX;
  let ay = PY;
  let fx = 0.4;
  let fy = 0.7;
  let sx = SX0;
  let kubAlfa = 1;
  let mutAlfa = 0;
  const kubKalem = yumusak(dilim(T, 0.2, 2.8));

  // ---- Perde 0–1: P'ye bağlı kamera
  if (T < b[2]) {
    const u1 = yumusak(dilim(T, b[1] + 0.4, b[2] - 1.0));
    const ua = yumusak(dilim(T, b[1] + 0.4, b[1] + 5));
    sx = SX0 * Math.pow(ZMAX, u1);
    fx = lerp(0.4, 0.5, ua);
    fy = lerp(0.7, 0.5, ua);
  }

  // ---- Perde 2: geri çekil, köşeye bağlan, köşeye dal
  let koseAlfa = 0;
  let koseHpx = 90;
  let yok = 0;
  if (T >= b[2] && T < b[3]) {
    const s1 = yumusak(dilim(T, b[2], b[2] + 3.0));
    const ua2 = yumusak(dilim(T, b[2] + 1.4, b[2] + 3.0));
    const s2 = yumusak(dilim(T, b[2] + 3.4, b[2] + 8.7));
    // P'den başlayan uzaklaşma ve köşeden başlayan dalış tek ölçek eğrisinde birleşir
    const ust = Math.log(SX0 * ZMAX);
    const alt = Math.log(SX0);
    sx = s2 > 0 ? SX0 * Math.pow(ZKOSE, s2) : Math.exp(lerp(ust, alt, s1));
    ax = lerp(PX, 0, ua2);
    ay = lerp(PY, 0, ua2);
    fx = 0.5;
    fy = 0.5;
    kubAlfa = 1 - dilim(T, b[2] + 0.2, b[2] + 1.4);
    mutAlfa = dilim(T, b[2] + 2.0, b[2] + 3.0);
    koseAlfa = dilim(T, b[2] + 3.1, b[2] + 3.8);
    yok = dilim(T, b[2] + 7.4, b[2] + 8.4);
  }

  // ---- Perde 3: köşeden geri çekil, kübik gelsin, P kaysın
  let kaymaAlfa = 0;
  let kaymaX = KAYMA_A;
  let serit = 0;
  if (T >= b[3]) {
    const s3 = yumusak(dilim(T, b[3], b[3] + 3.0));
    sx = Math.exp(lerp(Math.log(SX0 * ZKOSE), Math.log(KUB_SX), s3));
    ax = 0;
    ay = 0;
    fx = 0.5;
    fy = lerp(0.5, KUB_FY, s3);
    mutAlfa = 1 - dilim(T, b[3] + 0.4, b[3] + 1.8);
    kubAlfa = dilim(T, b[3] + 1.8, b[3] + 3.2);
    koseAlfa = 1 - dilim(T, b[3], b[3] + 0.8);
    kaymaAlfa = dilim(T, b[3] + 3.2, b[3] + 4.0);
    serit = dilim(T, b[3] + 3.0, b[3] + 4.0);
    kaymaX = lerp(KAYMA_A, KAYMA_B, yumusak(dilim(T, b[3] + 4.2, b[3] + 10.0)));
  }

  // ---- Kesen ve teğet
  let kesenAlfa = 0;
  let h = H0;
  let tegetAlfa = 0;
  if (T < b[2]) {
    kesenAlfa = dilim(T, 3.2, 4.0);
    const yaklas = yumusak(dilim(T, 4.4, b[1] - 0.4));
    const hMat = logLerp(H0, HPX / SX0, yaklas);
    h = T < b[1] ? hMat : HPX / sx;
    tegetAlfa = yumusak(dilim(T, b[1] + 6.2, b[1] + 7.4));
  } else if (T < b[3]) {
    tegetAlfa = 1 - dilim(T, b[2], b[2] + 0.9);
    kesenAlfa = tegetAlfa;
    h = HPX / (SX0 * ZMAX);
  }

  return {
    perde,
    kam: { ax, ay, fx, fy, sx, sy: sx },
    kub: { alfa: kubAlfa, kalem: T < b[2] ? kubKalem : 1 },
    mut: { alfa: mutAlfa },
    p: { alfa: T < b[2] ? yumusak(dilim(T, 2.4, 3.2)) : kubAlfa },
    kesen: { alfa: kesenAlfa, h },
    teget: tegetAlfa,
    kose: { alfa: koseAlfa, hpx: koseHpx, yok },
    kayma: { alfa: kaymaAlfa, x: kaymaX, serit },
    zoom: sx / SX0,
  };
}
