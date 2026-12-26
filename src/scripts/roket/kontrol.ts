// KONTROLCÜLER: PID (art arda bağlı döngüler) ve LQR (durum geri beslemesi). İkisi de aynı iniş profilini izler.
//
// Düşey kanal: iniş profili v_ref(h) = −clip( √(2 a_ref (h − h_td)⁺ + v_td²), v_td, v_seyir ); a_ref = aFren · (T_maks/m − g).
//   Hız hatasından istenen ivme çıkar, T = m (g + a_istek)/cos θ.
// Yatay kanal (doğrusallaştırılmış, havada asılı durma civarı):  x'' = g (θ + δ),  θ'' = −k δ,  k = m g ℓ / I.
//   PID: konum → hedef hız → hedef eğim → gimbal (δ = Kp(θ − θ_ref) + Kd ω + Ki ∫(θ − θ_ref)).
//   LQR: z = [∫x, x, v_x, θ, ω], δ = −K z; K, kütleye göre çizelgelenmiş (kütle azalınca k büyür).
import type { AracTanimi } from './tanim.ts';
import { G, kisitla, itkiIste, itkiSiniri, kutleOzellik } from './fizik.ts';
import type { Tahmin } from './kalman.ts';
import { lqr, type M } from './matris.ts';
import { durmaMesafesi } from './kurtarilamaz.ts';

/** Sabit itkili motorda ateşleme kararı: kesme için hedef varış hızı (m/s) ve ateşleme payları. Sayısal durma mesafesine
 *  oransal (PAYF), sabit (PAY0) ve hızla orantılı (PAYV, s) pay eklenir; pencere dardır, bu yüzden değerler deneysel ayarlıdır. */
const VKES = 1.4;
const PAY0 = 0.3;
const PAYV = 0.03;
const PAYF = 0.055;

export interface PidKazanc {
  /** Düşey: hız hatası → ivme (1/s), integral (1/s²). */
  Kpv: number;
  Kiv: number;
  /** Yatay: konum → hedef hız (1/s); hız → hedef ivme (1/s). */
  Kpx: number;
  Kvx: number;
  /** Eğim döngüsü: δ = Kth (θ − θ_ref) + Kdth ω + Kith ∫. */
  Kth: number;
  Kdth: number;
  Kith: number;
}
export const pidVarsayilan = (): PidKazanc => ({ Kpv: 1.6, Kiv: 0.5, Kpx: 0.22, Kvx: 0.9, Kth: 1.6, Kdth: 0.38, Kith: 0.3 });

export interface LqrAyar {
  /** Q köşegeni: ∫x, x, v_x, θ, ω için ağırlıklar; R: gimbal. */
  qi: number;
  qx: number;
  qv: number;
  qth: number;
  qw: number;
  r: number;
  /** Elle verilen K (5 sayı): doluysa çizelgeleme yerine bu kullanılır. */
  Kmanuel?: number[];
}
export const lqrVarsayilan = (): LqrAyar => ({ qi: 0.02, qx: 0.4, qv: 2, qth: 20, qw: 2, r: 4000 });

export interface Komut {
  /** İstenen itki (N, motor mantığından geçmiş) ve gimbal (rad). */
  T: number;
  delta: number;
  /** Telemetri: iniş profili hızı, hedef eğim, istenen ivme. */
  vRef: number;
  thRef: number;
  aIstek: number;
}

export interface Profil {
  vSeyir: number;
  vTemas: number;
  aFren: number;
}

export function vRefHesap(a: AracTanimi, h: number, m: number): { v: number; aff: number } {
  const p = a.profil;
  const aRef = Math.max(0.3, p.aFren * (a.motor.itkiMaks / m - G));
  const v = Math.sqrt(2 * aRef * Math.max(h - 0.15, 0) + p.vTemas * p.vTemas);
  // frenleme bölgesinde profilin kendi ivmesi ileri besleme olarak eklenir (hız hatası beklemeden)
  return { v: -kisitla(v, p.vTemas, p.vSeyir), aff: v < p.vSeyir && v > p.vTemas ? aRef : 0 };
}

/** LQR kazançlarını verilen kütle noktalarında hesaplar. */
export function lqrCizelge(a: AracTanimi, ay: LqrAyar, nokta = 5): { mp: number; K: number[] }[] {
  const Q: M = [
    [ay.qi, 0, 0, 0, 0],
    [0, ay.qx, 0, 0, 0],
    [0, 0, ay.qv, 0, 0],
    [0, 0, 0, ay.qth, 0],
    [0, 0, 0, 0, ay.qw],
  ];
  const cikti: { mp: number; K: number[] }[] = [];
  for (let i = 0; i < nokta; i++) {
    const mp = (a.yakit.kutle * (nokta - 1 - i)) / (nokta - 1 || 1);
    const km = kutleOzellik(a, mp);
    const k = (km.m * G * km.l) / km.I;
    const A: M = [
      [0, 1, 0, 0, 0],
      [0, 0, 1, 0, 0],
      [0, 0, 0, G, 0],
      [0, 0, 0, 0, 1],
      [0, 0, 0, 0, 0],
    ];
    const B: M = [[0], [0], [G], [0], [-k]];
    const s = lqr(A, B, Q, [[ay.r]]);
    cikti.push({ mp, K: s.K[0] });
  }
  return cikti;
}

export class Kontrolcu {
  readonly a: AracTanimi;
  tur: 'pid' | 'lqr';
  pid: PidKazanc;
  lqrAy: LqrAyar;
  private cizelge: { mp: number; K: number[] }[] = [];
  private Kvert: number[] = [0, 0];
  private ith = 0;
  private iv = 0;
  private iXl = 0;
  private yanik = false;
  private yanikBitti = false;
  private durmaOnbellek = { t: -1, v: 0, d: 0 };
  /** Son hesaplanan (telemetri) değerler. */
  son: Komut = { T: 0, delta: 0, vRef: 0, thRef: 0, aIstek: 0 };
  /** Etkin LQR K'si (5 sayı), arayüzde gösterilir. */
  Ketkin: number[] = [0, 0, 0, 0, 0];

  constructor(a: AracTanimi, tur: 'pid' | 'lqr', pid = pidVarsayilan(), lqrAy = lqrVarsayilan()) {
    this.a = a;
    this.tur = tur;
    this.pid = pid;
    this.lqrAy = lqrAy;
    this.yenidenHesapla();
  }

  /** Q, R ya da araç değişince çizelgeyi yeniden kurar. */
  yenidenHesapla(): void {
    if (this.tur === 'lqr') this.cizelge = lqrCizelge(this.a, this.lqrAy);
    // düşey LQI: z = [∫e, e], u = a_istek, çift integratör (kütleden bağımsız)
    const s = lqr([[0, 1], [0, 0]], [[0], [1]], [[0.6, 0], [0, 3]], [[1]]);
    this.Kvert = s.K[0];
  }

  private Kcizelgeli(mp: number): number[] {
    const c = this.cizelge;
    if (this.lqrAy.Kmanuel && this.lqrAy.Kmanuel.length === 5) return this.lqrAy.Kmanuel;
    // c[0] en dolu, sonuncu boş; mp azalan sırada
    const mpTop = this.a.yakit.kutle || 1;
    const f = kisitla((1 - mp / mpTop) * (c.length - 1), 0, c.length - 1);
    const i = Math.min(Math.floor(f), c.length - 2);
    const u = f - i;
    return c[i].K.map((v, j) => v + u * (c[i + 1].K[j] - v));
  }

  sifirla(): void {
    this.ith = this.iv = this.iXl = 0;
    this.yanik = this.yanikBitti = false;
    this.durmaOnbellek.t = -1;
  }

  adim(tah: Tahmin, mpTah: number, dt: number, t: number, gecikenMotor: boolean): Komut {
    const a = this.a;
    const km = kutleOzellik(a, mpTah);
    const m = km.m;
    const h = tah.h;
    const cth = Math.max(Math.cos(tah.th), 0.5);
    const vp = vRefHesap(a, h, m);
    const vRef = vp.v;

    // ---- düşey ----
    let aIstek: number;
    let T: number;
    if (a.motor.tip === 'sabit') {
      T = this.ateslemeKarari(a, mpTah, tah, t, gecikenMotor);
      aIstek = 0;
    } else {
      const e = vRef - tah.v;
      if (this.tur === 'pid') {
        const P = this.pid;
        const onTop = kisitla(this.iv + P.Kiv * e * dt, -4, 4);
        aIstek = P.Kpv * e + onTop + vp.aff;
        const Td = (m * (G + aIstek)) / cth;
        T = itkiIste(a, Td);
        const sinir = itkiSiniri(a);
        // integrasyonu yalnız itki doymadığında sürdür (anti-windup)
        if (T > 0 && T < sinir.ust) this.iv = onTop;
        else if (T === 0 && e > 0) this.iv = onTop;
      } else {
        const K = this.Kvert;
        this.iv = kisitla(this.iv + e * dt, -6, 6);
        aIstek = K[0] * this.iv + K[1] * e + vp.aff;
        T = itkiIste(a, (m * (G + aIstek)) / cth);
      }
    }

    // ---- yatay ----
    const gm = a.gimbal;
    let delta = 0;
    let thRef = 0;
    if (gm && a.kontrolTuru === 'gimbal') {
      const thLim = ((3 + 0.12 * Math.max(h, 0)) * Math.PI) / 180;
      const xLim = 1.5 + 0.25 * Math.max(h, 0);
      if (this.tur === 'pid') {
        const P = this.pid;
        const xe = kisitla(tah.x, -xLim * 3, xLim * 3);
        const vxRef = kisitla(-P.Kpx * xe, -3, 3);
        const aX = P.Kvx * (vxRef - tah.vx);
        thRef = kisitla(aX / G, -thLim, thLim);
        const e = tah.th - thRef;
        const onTop = kisitla(this.ith + P.Kith * e * dt, -gm.maks, gm.maks);
        const d = P.Kth * e + P.Kdth * tah.w + onTop;
        delta = kisitla(d, -gm.maks, gm.maks);
        if (Math.abs(d) < gm.maks) this.ith = onTop;
      } else {
        const K = this.Kcizelgeli(mpTah);
        this.Ketkin = K;
        const xe = kisitla(tah.x, -xLim, xLim);
        this.iXl = kisitla(this.iXl + xe * dt, -8, 8);
        const d = -(K[0] * this.iXl + K[1] * xe + K[2] * tah.vx + K[3] * tah.th + K[4] * tah.w);
        delta = kisitla(d, -gm.maks, gm.maks);
        thRef = 0;
      }
    }
    // Gimbalin etkisi itkiyle orantılıdır (k ∝ T): kazançlar havada asılı durma itkisine (m g) göre kurulduğundan,
    // itki farklıysa δ ters orantıyla ölçeklenir. İtki yoksa gimbal hiçbir şey yapamaz.
    if (T > 1) delta *= kisitla((m * G) / T, 0.3, 1.5);
    else delta = 0;
    this.son = { T, delta, vRef, thRef, aIstek };
    return this.son;
  }

  /** Sabit itkili motor: tek karar ateşleme anı. Sayısal durma mesafesi + güvenlik payı; hedef hıza inince keser. */
  private ateslemeKarari(a: AracTanimi, mp: number, tah: Tahmin, t: number, geciken: boolean): number {
    const vDown = -tah.v;
    if (this.yanikBitti) return 0;
    if (this.yanik) {
      // kes: şimdi kesilirse serbest düşüşle yere varış hızı yeterince küçükse (itki sönümü payı dahil)
      if (Math.sqrt(Math.max(vDown, 0) ** 2 + 2 * G * Math.max(tah.h, 0)) <= VKES || vDown <= 0 || mp <= 0) {
        this.yanik = false;
        this.yanikBitti = true;
        return 0;
      }
      return a.motor.itkiMaks;
    }
    if (vDown <= 0) return 0;
    const oc = this.durmaOnbellek;
    if (t - oc.t >= 0.02) {
      oc.t = t;
      oc.v = vDown;
      oc.d = durmaMesafesi(a, mp, vDown, geciken, VKES);
    }
    if (tah.h <= oc.d * (1 + PAYF) + PAY0 + PAYV * vDown) {
      this.yanik = true;
      return a.motor.itkiMaks;
    }
    return 0;
  }
}
