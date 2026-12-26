// DURUM KESTİRİMİ: düşey kanal için 4 durumlu Kalman süzgeci, yatay kanal için 4 durumlu genişletilmiş Kalman (EKF).
//
// Düşey: durum [h, v, b_a, b_baro]. Girdi: ivmeölçerin okuduğu özgül kuvvetin düşey bileşeni (tahmin edilen eğimle döndürülmüş).
//   h' = v,  v' = f_z − g − b_a,  b_a' ≈ 0,  b_baro' ≈ 0.  Barometre h + b_baro ölçer; lazer h'yi (sapmasız) ölçer; GNSS v'yi.
//   Ölçümler tek tek (skaler) işlenir: matris tersi gerekmez.
// Yatay: durum [x, v_x, θ, b_g]. Girdi: jiro ω ve ivmeölçer (f_u, f_n). θ' = ω − b_g,  v_x' = f_u sin θ + f_n cos θ.
//   İtki varken ivmeölçer yerçekimini değil itkiyi ölçer; bu yüzden eğim ivmeölçerle düzeltilemez, GNSS konum/hızından
//   (itkinin yönü v_x'i belirlediği için) dolaylı olarak düzelir.
// Bilinen sınırlama: gecikmeli ölçümler (barometre 52 ms, GNSS 150 ms) gecikmesiz kabul edilir.
import { G } from './fizik.ts';
import { sifir, birim, carp, devrik, topla, olcekle, type M } from './matris.ts';

export interface Tahmin {
  h: number;
  v: number;
  ba: number;
  bb: number;
  x: number;
  vx: number;
  th: number;
  bg: number;
  /** Sapması düşülmüş dönme hızı (rad/s). */
  w: number;
  /** Yaklaşık 1σ belirsizlikler. */
  sH: number;
  sV: number;
  sX: number;
  sTh: number;
}

/** Skaler ölçüm güncellemesi: z = H x + gürültü(R). Joseph biçimi (simetri ve pozitiflik korunur). */
export function skalerGuncelle(x: number[], P: M, H: number[], z: number, R: number): void {
  const n = x.length;
  const PHt = P.map((r) => r.reduce((s, v, j) => s + v * H[j], 0));
  const S = H.reduce((s, v, i) => s + v * PHt[i], 0) + R;
  const K = PHt.map((v) => v / S);
  const inov = z - H.reduce((s, v, i) => s + v * x[i], 0);
  for (let i = 0; i < n; i++) x[i] += K[i] * inov;
  const IKH = birim(n).map((r, i) => r.map((v, j) => v - K[i] * H[j]));
  const Pn = topla(carp(carp(IKH, P), devrik(IKH)), carp(K.map((v) => [v]), [K].map((r) => r.map((v) => v * R))));
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) P[i][j] = 0.5 * (Pn[i][j] + Pn[j][i]);
}

export interface SuzgecAyar {
  /** Süreç gürültüsü yoğunlukları. */
  qAccel: number;
  qBa: number;
  qBb: number;
  qGyro: number;
  qBg: number;
}
export const suzgecVarsayilan: SuzgecAyar = { qAccel: 0.05, qBa: 1e-5, qBb: 1e-4, qGyro: 0.003, qBg: 1e-7 };

export class DusayKalman {
  x: number[];
  P: M;
  constructor(h0: number, v0: number, sig = { h: 0.5, v: 0.3, ba: 0.25, bb: 0.7 }) {
    this.x = [h0, v0, 0, 0];
    this.P = sifir(4);
    this.P[0][0] = sig.h ** 2;
    this.P[1][1] = sig.v ** 2;
    this.P[2][2] = sig.ba ** 2;
    this.P[3][3] = sig.bb ** 2;
  }
  /** fz: ölçülen düşey özgül kuvvet (ivmeölçer, döndürülmüş). */
  tahmin(fz: number, dt: number, q: SuzgecAyar): void {
    const [h, v, ba] = this.x;
    const a = fz - G - ba;
    this.x[0] = h + v * dt + 0.5 * a * dt * dt;
    this.x[1] = v + a * dt;
    const F = birim(4);
    F[0][1] = dt;
    F[0][2] = -0.5 * dt * dt;
    F[1][2] = -dt;
    const Q = sifir(4);
    Q[0][0] = 0.25 * dt ** 4 * q.qAccel ** 2;
    Q[0][1] = Q[1][0] = 0.5 * dt ** 3 * q.qAccel ** 2;
    Q[1][1] = dt * dt * q.qAccel ** 2;
    Q[2][2] = q.qBa ** 2 * dt;
    Q[3][3] = q.qBb ** 2 * dt;
    this.P = topla(carp(carp(F, this.P), devrik(F)), Q);
  }
  baro(z: number, R: number): void {
    skalerGuncelle(this.x, this.P, [1, 0, 0, 1], z, R);
  }
  lazer(z: number, R: number): void {
    skalerGuncelle(this.x, this.P, [1, 0, 0, 0], z, R);
  }
  hiz(z: number, R: number): void {
    skalerGuncelle(this.x, this.P, [0, 1, 0, 0], z, R);
  }
}

export class YatayEKF {
  x: number[];
  P: M;
  constructor(x0: number, vx0: number, th0: number, sig = { x: 1.2, v: 0.3, th: (1.5 * Math.PI) / 180, bg: (0.5 * Math.PI) / 180 }) {
    this.x = [x0, vx0, th0, 0];
    this.P = sifir(4);
    this.P[0][0] = sig.x ** 2;
    this.P[1][1] = sig.v ** 2;
    this.P[2][2] = sig.th ** 2;
    this.P[3][3] = sig.bg ** 2;
  }
  tahmin(w: number, fU: number, fN: number, dt: number, q: SuzgecAyar): void {
    const [x, vx, th, bg] = this.x;
    const s = Math.sin(th);
    const c = Math.cos(th);
    const ax = fU * s + fN * c;
    const dax = fU * c - fN * s;
    this.x[0] = x + vx * dt + 0.5 * ax * dt * dt;
    this.x[1] = vx + ax * dt;
    this.x[2] = th + (w - bg) * dt;
    const F = birim(4);
    F[0][1] = dt;
    F[0][2] = 0.5 * dt * dt * dax;
    F[1][2] = dt * dax;
    F[2][3] = -dt;
    const Q = sifir(4);
    Q[1][1] = (q.qAccel * dt) ** 2;
    Q[0][0] = (0.5 * q.qAccel * dt * dt) ** 2;
    Q[2][2] = (q.qGyro * dt) ** 2;
    Q[3][3] = q.qBg ** 2 * dt;
    this.P = topla(carp(carp(F, this.P), devrik(F)), Q);
  }
  konum(z: number, R: number): void {
    skalerGuncelle(this.x, this.P, [1, 0, 0, 0], z, R);
  }
  hiz(z: number, R: number): void {
    skalerGuncelle(this.x, this.P, [0, 1, 0, 0], z, R);
  }
}
void olcekle;
