// Çift sarkaç: ağırlıksız çubuklar, sürtünmesiz, sabit adımlı RK4 çözücü.

export interface CiftSarkacParam {
  m1: number;
  m2: number;
  l1: number;
  l2: number;
  g: number;
}

export interface CiftSarkacDurum {
  t1: number;
  w1: number;
  t2: number;
  w2: number;
}

export const VARSAYILAN_PARAM: CiftSarkacParam = {
  m1: 1,
  m2: 1,
  l1: 1,
  l2: 1,
  g: 9.81,
};

/** Sabit integrasyon adımı (s): 1 ms. */
export const SABIT_DT = 0.001;

export const DER_RAD = Math.PI / 180;
export const RAD_DER = 180 / Math.PI;

/** Açısal ivmeler [t1'', t2'']. */
export function ivmeler(
  t1: number,
  w1: number,
  t2: number,
  w2: number,
  p: CiftSarkacParam = VARSAYILAN_PARAM,
): [number, number] {
  const { m1, m2, l1, l2, g } = p;
  const delta = t1 - t2;
  const sinD = Math.sin(delta);
  const cosD = Math.cos(delta);
  const payda = 2 * m1 + m2 - m2 * Math.cos(2 * delta);

  const a1 =
    (-g * (2 * m1 + m2) * Math.sin(t1) -
      m2 * g * Math.sin(t1 - 2 * t2) -
      2 * sinD * m2 * (w2 * w2 * l2 + w1 * w1 * l1 * cosD)) /
    (l1 * payda);

  const a2 =
    (2 * sinD * (w1 * w1 * l1 * (m1 + m2) + g * (m1 + m2) * Math.cos(t1) + w2 * w2 * l2 * m2 * cosD)) /
    (l2 * payda);

  return [a1, a2];
}

/** 4. derece Runge–Kutta ile tek adım ilerler. */
export function rk4Adim(
  d: CiftSarkacDurum,
  dt: number = SABIT_DT,
  p: CiftSarkacParam = VARSAYILAN_PARAM,
): CiftSarkacDurum {
  const { t1, w1, t2, w2 } = d;

  const [k1w1, k1w2] = ivmeler(t1, w1, t2, w2, p);
  const k1t1 = w1;
  const k1t2 = w2;

  const h2 = 0.5 * dt;
  const t1_2 = t1 + h2 * k1t1;
  const w1_2 = w1 + h2 * k1w1;
  const t2_2 = t2 + h2 * k1t2;
  const w2_2 = w2 + h2 * k1w2;
  const [k2w1, k2w2] = ivmeler(t1_2, w1_2, t2_2, w2_2, p);
  const k2t1 = w1_2;
  const k2t2 = w2_2;

  const t1_3 = t1 + h2 * k2t1;
  const w1_3 = w1 + h2 * k2w1;
  const t2_3 = t2 + h2 * k2t2;
  const w2_3 = w2 + h2 * k2w2;
  const [k3w1, k3w2] = ivmeler(t1_3, w1_3, t2_3, w2_3, p);
  const k3t1 = w1_3;
  const k3t2 = w2_3;

  const t1_4 = t1 + dt * k3t1;
  const w1_4 = w1 + dt * k3w1;
  const t2_4 = t2 + dt * k3t2;
  const w2_4 = w2 + dt * k3w2;
  const [k4w1, k4w2] = ivmeler(t1_4, w1_4, t2_4, w2_4, p);
  const k4t1 = w1_4;
  const k4t2 = w2_4;

  const c = dt / 6;
  return {
    t1: t1 + c * (k1t1 + 2 * k2t1 + 2 * k3t1 + k4t1),
    w1: w1 + c * (k1w1 + 2 * k2w1 + 2 * k3w1 + k4w1),
    t2: t2 + c * (k1t2 + 2 * k2t2 + 2 * k3t2 + k4t2),
    w2: w2 + c * (k1w2 + 2 * k2w2 + 2 * k3w2 + k4w2),
  };
}

/** Verilen süre kadar sabit 1 ms adımla ilerler; artan zamanı döndürür. */
export function ilerlet(
  d: CiftSarkacDurum,
  sure: number,
  birikim = 0,
  dt: number = SABIT_DT,
  p: CiftSarkacParam = VARSAYILAN_PARAM,
): { durum: CiftSarkacDurum; birikim: number; adim: number } {
  let toplam = birikim + sure;
  let simdi = d;
  let adim = 0;
  // Küçük kayan nokta taşmaları için 1e-12 pay
  while (toplam + 1e-12 >= dt) {
    simdi = rk4Adim(simdi, dt, p);
    toplam = Math.max(0, toplam - dt);
    adim++;
  }
  return { durum: simdi, birikim: toplam, adim };
}

/** Toplam mekanik enerji (J); en alt durgun konumda 0. */
export function enerji(d: CiftSarkacDurum, p: CiftSarkacParam = VARSAYILAN_PARAM): number {
  const { m1, m2, l1, l2, g } = p;
  const { t1, w1, t2, w2 } = d;
  const kinetik =
    0.5 * m1 * l1 * l1 * w1 * w1 +
    0.5 * m2 * (l1 * l1 * w1 * w1 + l2 * l2 * w2 * w2 + 2 * l1 * l2 * w1 * w2 * Math.cos(t1 - t2));
  const potansiyel = (m1 + m2) * g * l1 * (1 - Math.cos(t1)) + m2 * g * l2 * (1 - Math.cos(t2));
  return kinetik + potansiyel;
}

/** İki kütlenin askıya göre (x, y) konumu (m; y aşağı doğru pozitif). */
export function konumlar(
  d: CiftSarkacDurum,
  p: CiftSarkacParam = VARSAYILAN_PARAM,
): { x1: number; y1: number; x2: number; y2: number } {
  const x1 = p.l1 * Math.sin(d.t1);
  const y1 = p.l1 * Math.cos(d.t1);
  const x2 = x1 + p.l2 * Math.sin(d.t2);
  const y2 = y1 + p.l2 * Math.cos(d.t2);
  return { x1, y1, x2, y2 };
}

/** İki çift sarkaç arasındaki açı farkı (rad): Öklid açı uzaklığı. */
export function aciFarki(a: CiftSarkacDurum, b: CiftSarkacDurum): number {
  const d1 = a.t1 - b.t1;
  const d2 = a.t2 - b.t2;
  return Math.hypot(d1, d2);
}

/** Eşit kütle ve eşit uzunlukta küçük salınımın iki açısal frekansı (rad/s). */
export function kucukSalinimFrekanslari(l = 1, g = 9.81): [number, number] {
  const k2 = Math.SQRT2;
  return [Math.sqrt((g * (2 - k2)) / l), Math.sqrt((g * (2 + k2)) / l)];
}
