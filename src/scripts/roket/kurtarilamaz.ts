// KURTARILAMAZ BÖLGE: roket belli bir hızla düşerken motoru ŞİMDİ en büyük itkiyle yaksa, durmak için en az ne kadar yükseklik gerekir?
// Bu yüksekliğin altında, hız ne kadar azaltılmaya çalışılırsa çalışılsın çarpışma kaçınılmazdır.
//
// Basit formül v²/(2a), a = T/m − g sabit alır. Oysa m yakıtla azalır (a büyür), motor komuttan sonra ölü zaman ve gecikmeyle
// açılır (a başta yok, mesafe uzar). Burada düşey hareket 5 ms adımla sayısal olarak ilerletilir: kütle kaybı, ölü zaman ve
// birinci derece gecikme hesaba girer. Sürükleme ve eğim ihmal edilir.
import type { AracTanimi } from './tanim.ts';
import { G } from './fizik.ts';

/**
 * Aşağı doğru hızı vDown (m/s, pozitif) olan roket motoru şimdi tam itkiyle ateşlerse, aşağı hız vHedef'e düşene kadar
 * kat edeceği yükseklik. Yakıt biterse ya da itki ağırlığı yenemezse Infinity.
 */
export function durmaMesafesi(a: AracTanimi, mp0: number, vDown: number, gecikenMotor = false, vHedef = 0): number {
  const m = a.motor;
  const T = m.itkiMaks;
  const tau = gecikenMotor ? m.gecikenTau : m.tau;
  const olu = gecikenMotor ? m.gecikenOluZaman : m.oluZaman;
  const mk = a.govde.kuruKutle;
  if (vDown <= vHedef) return 0;
  if (T <= (mk + mp0) * G && mp0 > 0 && T <= (mk + mp0) * G) return Infinity;
  const dt = 0.005;
  let v = -vDown;
  let h = 0;
  let mp = mp0;
  let Ta = 0;
  for (let t = 0; t < 30; t += dt) {
    const Tk = t >= olu ? T : 0;
    Ta = tau > 1e-4 ? Ta + ((Tk - Ta) * dt) / tau : Tk;
    const Te = mp > 0 ? Ta : 0;
    const acc = Te / (mk + mp) - G;
    // yarım adım düzeltmesiyle ilerlet
    const vy = v + acc * dt;
    h += -0.5 * (v + vy) * dt;
    v = vy;
    mp = Math.max(0, mp - (Te / (m.isp * G)) * dt);
    if (v >= -vHedef) return h;
    if (mp <= 0 && Te === 0 && t > olu) return Infinity;
  }
  return Infinity;
}

/** Basit formül: v²/(2 (T/m − g)); itki ağırlığı yenemiyorsa Infinity. */
export function basitDurmaMesafesi(a: AracTanimi, mp: number, vDown: number): number {
  const m = a.govde.kuruKutle + mp;
  const aNet = a.motor.itkiMaks / m - G;
  return aNet <= 0 ? Infinity : (vDown * vDown) / (2 * aNet);
}

export interface BolgeNokta {
  v: number;
  sayisal: number;
  basit: number;
}

/** 0..vMax arası eşit aralıklı n+1 noktada iki eğri. */
export function bolgeEgrisi(a: AracTanimi, mp: number, vMax: number, gecikenMotor: boolean, n = 24): BolgeNokta[] {
  const s: BolgeNokta[] = [];
  for (let i = 0; i <= n; i++) {
    const v = (vMax * i) / n;
    s.push({ v, sayisal: durmaMesafesi(a, mp, v, gecikenMotor), basit: basitDurmaMesafesi(a, mp, v) });
  }
  return s;
}

/** Yakıtın durdurabileceği en büyük aşağı hız (ikili aramayla). Yakıt hiç yetmiyorsa 0. */
export function yakitHizSiniri(a: AracTanimi, mp: number, gecikenMotor = false): number {
  let lo = 0;
  let hi = 150;
  if (durmaMesafesi(a, mp, 1, gecikenMotor) === Infinity) return 0;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (durmaMesafesi(a, mp, mid, gecikenMotor) === Infinity) hi = mid;
    else lo = mid;
  }
  return lo;
}
