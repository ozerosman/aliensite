// Kısıtlı üç cisim problemi (birlikte dönen çerçeve): beş Lagrange noktası, Jacobi sabiti ve RK4 yörünge.
// Birimler: iki cisim arası = 1, açısal hız = 1, toplam kütle = 1.
// Büyük cisim (-mu, 0), küçük cisim (1 - mu, 0).

export interface LagrangeCifti {
  id: 'dunya-ay' | 'gunes-jupiter' | 'gunes-dunya';
  ad: string;
  buyukAd: string;
  kucukAd: string;
  mu: number;
  r1: number; // büyük cisim çarpışma yarıçapı (birimsiz)
  r2: number; // küçük cisim çarpışma yarıçapı (birimsiz)
  turSuresi: string;
}

export const LAGRANGE_CIFTLERI: readonly LagrangeCifti[] = [
  {
    id: 'dunya-ay',
    ad: 'Dünya–Ay',
    buyukAd: 'Dünya',
    kucukAd: 'Ay',
    mu: 0.0121505856,
    r1: 6371 / 384400,
    r2: 1737.4 / 384400,
    turSuresi: '27,3 gün',
  },
  {
    id: 'gunes-jupiter',
    ad: 'Güneş–Jüpiter',
    buyukAd: 'Güneş',
    kucukAd: 'Jüpiter',
    mu: 9.537e-4,
    r1: 695700 / 778_479_000,
    r2: 69911 / 778_479_000,
    turSuresi: '11,86 yıl',
  },
  {
    id: 'gunes-dunya',
    ad: 'Güneş–Dünya',
    buyukAd: 'Güneş',
    kucukAd: 'Dünya',
    mu: 3.0035e-6,
    r1: 695700 / 149_597_870.7,
    r2: 6371 / 149_597_870.7,
    turSuresi: '365,25 gün',
  },
];

export interface Nokta2B {
  x: number;
  y: number;
}

export interface LagrangeNoktalari {
  L1: Nokta2B;
  L2: Nokta2B;
  L3: Nokta2B;
  L4: Nokta2B;
  L5: Nokta2B;
}

export interface TasDurum {
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
  carpti: boolean;
}

/** x eksenindeki net kuvvet (y = 0, durgun). */
function xKuvvet(x: number, mu: number): number {
  const d1 = x + mu;
  const d2 = x - (1 - mu);
  return x - ((1 - mu) * d1) / (Math.abs(d1) ** 3) - (mu * d2) / (Math.abs(d2) ** 3);
}

/** İkiye bölme ile kök bulur (f(a) < 0 < f(b)). */
function ikiyeBol(f: (x: number) => number, a: number, b: number, adim = 90): number {
  let sol = a;
  let sag = b;
  let fSol = f(sol);
  for (let i = 0; i < adim; i++) {
    const orta = 0.5 * (sol + sag);
    const fOrta = f(orta);
    if (fOrta === 0 || sag - sol < 1e-15) return orta;
    if ((fSol < 0 && fOrta < 0) || (fSol > 0 && fOrta > 0)) {
      sol = orta;
      fSol = fOrta;
    } else {
      sag = orta;
    }
  }
  return 0.5 * (sol + sag);
}

/** Beş Lagrange noktasının birlikte dönen çerçevedeki konumları. */
export function lagrangeNoktalari(mu: number): LagrangeNoktalari {
  const f = (x: number) => xKuvvet(x, mu);
  const eps = 1e-11;
  const xL1 = ikiyeBol(f, -mu + eps, 1 - mu - eps);
  const xL2 = ikiyeBol(f, 1 - mu + eps, 2.5);
  const xL3 = ikiyeBol(f, -2.5, -mu - eps);
  const yUcgen = Math.sqrt(3) * 0.5;
  return {
    L1: { x: xL1, y: 0 },
    L2: { x: xL2, y: 0 },
    L3: { x: xL3, y: 0 },
    L4: { x: 0.5 - mu, y: yUcgen },
    L5: { x: 0.5 - mu, y: -yUcgen },
  };
}

/** Jacobi sabiti C = x² + y² + 2(1-mu)/r1 + 2mu/r2 - vx² - vy². */
export function jacobiC(x: number, y: number, vx: number, vy: number, mu: number): number {
  const r1 = Math.hypot(x + mu, y);
  const r2 = Math.hypot(x - 1 + mu, y);
  return x * x + y * y + (2 * (1 - mu)) / r1 + (2 * mu) / r2 - vx * vx - vy * vy;
}

/** Sıfır hızlı potansiyel düzeyi C0(x, y) (eş yükselti çizgileri için). */
export function potansiyelC0(x: number, y: number, mu: number): number {
  return jacobiC(x, y, 0, 0, mu);
}

/** Birlikte dönen çerçevede ivmeler [ax, ay]. */
export function ivme(x: number, y: number, vx: number, vy: number, mu: number): [number, number] {
  const dx1 = x + mu;
  const dx2 = x - (1 - mu);
  const r1_2 = dx1 * dx1 + y * y;
  const r2_2 = dx2 * dx2 + y * y;
  const inv1 = (1 - mu) / (r1_2 * Math.sqrt(r1_2));
  const inv2 = mu / (r2_2 * Math.sqrt(r2_2));
  const ax = 2 * vy + x - inv1 * dx1 - inv2 * dx2;
  const ay = -2 * vx + y - (inv1 + inv2) * y;
  return [ax, ay];
}

/** Tek RK4 adımı. */
function rk4Tek(x: number, y: number, vx: number, vy: number, dt: number, mu: number): [number, number, number, number] {
  const [a1x, a1y] = ivme(x, y, vx, vy, mu);

  const h2 = 0.5 * dt;
  const x2 = x + h2 * vx;
  const y2 = y + h2 * vy;
  const vx2 = vx + h2 * a1x;
  const vy2 = vy + h2 * a1y;
  const [a2x, a2y] = ivme(x2, y2, vx2, vy2, mu);

  const x3 = x + h2 * vx2;
  const y3 = y + h2 * vy2;
  const vx3 = vx + h2 * a2x;
  const vy3 = vy + h2 * a2y;
  const [a3x, a3y] = ivme(x3, y3, vx3, vy3, mu);

  const x4 = x + dt * vx3;
  const y4 = y + dt * vy3;
  const vx4 = vx + dt * a3x;
  const vy4 = vy + dt * a3y;
  const [a4x, a4y] = ivme(x4, y4, vx4, vy4, mu);

  const c = dt / 6;
  return [
    x + c * (vx + 2 * vx2 + 2 * vx3 + vx4),
    y + c * (vy + 2 * vy2 + 2 * vy3 + vy4),
    vx + c * (a1x + 2 * a2x + 2 * a3x + a4x),
    vy + c * (a1y + 2 * a2y + 2 * a3y + a4y),
  ];
}

/**
 * Taşı `sure` kadar ilerletir. Cisimlere yaklaşınca adımı küçültür,
 * yarıçap içine girince (çarpınca) durur.
 */
export function tasIlerlet(
  d: TasDurum,
  sure: number,
  mu: number,
  r1 = 0.005,
  r2 = 0.002,
  enBuyukDt = 0.004,
): TasDurum {
  if (d.carpti || sure <= 0) return d;

  let { x, y, vx, vy, t } = d;
  let kalan = sure;
  let guvenlik = 0;

  while (kalan > 1e-12 && guvenlik < 200_000) {
    guvenlik++;
    const d1 = Math.hypot(x + mu, y);
    const d2 = Math.hypot(x - (1 - mu), y);
    if (d1 <= r1 || d2 <= r2) {
      return { x, y, vx, vy, t, carpti: true };
    }
    const rMin = Math.min(d1, d2);
    // Yakın geçişlerde adımı küçült
    const uyarlanmis = Math.max(2e-5, Math.min(enBuyukDt, 0.012 * rMin * Math.sqrt(rMin)));
    const dt = Math.min(kalan, uyarlanmis);

    [x, y, vx, vy] = rk4Tek(x, y, vx, vy, dt, mu);
    t += dt;
    kalan -= dt;

    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      return { x: d.x, y: d.y, vx: 0, vy: 0, t, carpti: true };
    }
    const nd1 = Math.hypot(x + mu, y);
    const nd2 = Math.hypot(x - (1 - mu), y);
    if (nd1 <= r1 || nd2 <= r2) {
      return { x, y, vx, vy, t, carpti: true };
    }
  }

  return { x, y, vx, vy, t, carpti: false };
}
