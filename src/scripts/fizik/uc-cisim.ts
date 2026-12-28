// Düzlemde 2–5 cisim Newton kütleçekimi (G = 1, yumuşatma yok).
// Uyarlanır adımlı 5(4) Dormand–Prince Runge–Kutta çözücüsü (bağıl hata 1e-10).

export interface CisimBaslangic {
  m: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export type HazirSistemId = 'sekiz' | 'ucgen' | 'pisagor' | 'ikili-gezegen';

export interface UcCisimDurum {
  n: number;
  /** Kütleler (uzunluk en çok 5) */
  readonly m: Float64Array;
  /** Durum vektörü y: her cisim için [x, y, vx, vy] (uzunluk 4n) */
  readonly y: Float64Array;
  t: number;
  dt: number;
  /** Yakın geçişte adım 1e-9 altına inerse true */
  carpisti: boolean;
  /** Son adımdaki en küçük çift uzaklığı (yavaşlatma ve bilgi için) */
  enYakin: number;
  /** İlk toplam enerji (enerji sapması hesabı için) */
  e0: number;
  // RK5(4) çalışma tamponları (kare başına ayırma yok)
  readonly k1: Float64Array;
  readonly k2: Float64Array;
  readonly k3: Float64Array;
  readonly k4: Float64Array;
  readonly k5: Float64Array;
  readonly k6: Float64Array;
  readonly k7: Float64Array;
  readonly yAra: Float64Array;
  readonly yYeni: Float64Array;
  k1Hazir: boolean;
}

const MAKS_N = 5;
const EN_KUCUK_DT = 1e-9;

// Dormand–Prince RK5(4) katsayıları (tam rasyonel değerler)
const A21 = 1 / 5;
const A31 = 3 / 40;
const A32 = 9 / 40;
const A41 = 44 / 45;
const A42 = -56 / 15;
const A43 = 32 / 9;
const A51 = 19372 / 6561;
const A52 = -25360 / 2187;
const A53 = 64448 / 6561;
const A54 = -212 / 729;
const A61 = 9017 / 3168;
const A62 = -355 / 33;
const A63 = 46732 / 5247;
const A64 = 49 / 176;
const A65 = -5103 / 18656;

const B1 = 35 / 384;
const B3 = 500 / 1113;
const B4 = 125 / 192;
const B5 = -2187 / 6784;
const B6 = 11 / 84;

// Hata tahmini katsayıları E_i = B_i - B*_i
const E1 = 71 / 57600;
const E3 = -71 / 16695;
const E4 = 71 / 1920;
const E5 = -17253 / 339200;
const E6 = 22 / 525;
const E7 = -1 / 40;

/** Newton kütleçekimi türevi (G = 1, yumuşatma yok). Dönüş: en küçük çift uzaklığı. */
function turev(n: number, m: Float64Array, y: Float64Array, dy: Float64Array): number {
  for (let i = 0; i < n; i++) {
    const o = i << 2;
    dy[o] = y[o + 2];
    dy[o + 1] = y[o + 3];
    dy[o + 2] = 0;
    dy[o + 3] = 0;
  }

  let enYakin2 = Infinity;
  for (let i = 0; i < n; i++) {
    const oi = i << 2;
    const xi = y[oi];
    const yi = y[oi + 1];
    const mi = m[i];
    for (let j = i + 1; j < n; j++) {
      const oj = j << 2;
      const dx = y[oj] - xi;
      const dy0 = y[oj + 1] - yi;
      const r2 = dx * dx + dy0 * dy0;
      if (r2 < enYakin2) enYakin2 = r2;
      if (r2 === 0) continue;
      const invR3 = 1 / (r2 * Math.sqrt(r2));
      const fx = dx * invR3;
      const fy = dy0 * invR3;
      const mj = m[j];
      dy[oi + 2] += mj * fx;
      dy[oi + 3] += mj * fy;
      dy[oj + 2] -= mi * fx;
      dy[oj + 3] -= mi * fy;
    }
  }
  return Math.sqrt(enYakin2);
}

export function sistemKur(cisimler: readonly CisimBaslangic[]): UcCisimDurum {
  const n = Math.max(2, Math.min(MAKS_N, cisimler.length));
  const m = new Float64Array(MAKS_N);
  const y = new Float64Array(MAKS_N * 4);
  for (let i = 0; i < n; i++) {
    const c = cisimler[i];
    m[i] = c.m;
    const o = i << 2;
    y[o] = c.x;
    y[o + 1] = c.y;
    y[o + 2] = c.vx;
    y[o + 3] = c.vy;
  }

  const d: UcCisimDurum = {
    n,
    m,
    y,
    t: 0,
    dt: 0.01,
    carpisti: false,
    enYakin: Infinity,
    e0: 0,
    k1: new Float64Array(MAKS_N * 4),
    k2: new Float64Array(MAKS_N * 4),
    k3: new Float64Array(MAKS_N * 4),
    k4: new Float64Array(MAKS_N * 4),
    k5: new Float64Array(MAKS_N * 4),
    k6: new Float64Array(MAKS_N * 4),
    k7: new Float64Array(MAKS_N * 4),
    yAra: new Float64Array(MAKS_N * 4),
    yYeni: new Float64Array(MAKS_N * 4),
    k1Hazir: false,
  };
  d.enYakin = turev(n, d.m, d.y, d.k1);
  d.k1Hazir = true;
  d.e0 = enerji(d);
  return d;
}

/** Kopya kurar (isteğe bağlı olarak 0. cismin x konumuna küçük sapma ekler). */
export function sistemKopyala(kaynak: UcCisimDurum, sapma = 0): UcCisimDurum {
  const cisimler: CisimBaslangic[] = [];
  for (let i = 0; i < kaynak.n; i++) {
    const o = i << 2;
    cisimler.push({
      m: kaynak.m[i],
      x: kaynak.y[o] + (i === 0 ? sapma : 0),
      y: kaynak.y[o + 1],
      vx: kaynak.y[o + 2],
      vy: kaynak.y[o + 3],
    });
  }
  const k = sistemKur(cisimler);
  k.t = kaynak.t;
  return k;
}

/** Toplam mekanik enerji E = K + U (G = 1). */
export function enerji(d: UcCisimDurum): number {
  const { n, m, y } = d;
  let K = 0;
  let U = 0;
  for (let i = 0; i < n; i++) {
    const oi = i << 2;
    K += 0.5 * m[i] * (y[oi + 2] * y[oi + 2] + y[oi + 3] * y[oi + 3]);
    for (let j = i + 1; j < n; j++) {
      const oj = j << 2;
      const r = Math.hypot(y[oj] - y[oi], y[oj + 1] - y[oi + 1]);
      if (r > 0) U -= (m[i] * m[j]) / r;
    }
  }
  return K + U;
}

/** Toplam çizgisel momentum P = (Px, Py). */
export function momentum(d: UcCisimDurum): { px: number; py: number } {
  const { n, m, y } = d;
  let px = 0;
  let py = 0;
  for (let i = 0; i < n; i++) {
    const o = i << 2;
    px += m[i] * y[o + 2];
    py += m[i] * y[o + 3];
  }
  return { px, py };
}

/** Toplam açısal momentum L_z = ∑ m_i (x_i vy_i - y_i vx_i). */
export function acisalMomentum(d: UcCisimDurum): number {
  const { n, m, y } = d;
  let L = 0;
  for (let i = 0; i < n; i++) {
    const o = i << 2;
    L += m[i] * (y[o] * y[o + 3] - y[o + 1] * y[o + 2]);
  }
  return L;
}

/** Kütle merkezi konumu (ve toplam kütle). */
export function kutleMerkezi(d: UcCisimDurum): { x: number; y: number; M: number } {
  const { n, m, y } = d;
  let mx = 0;
  let my = 0;
  let M = 0;
  for (let i = 0; i < n; i++) {
    const o = i << 2;
    mx += m[i] * y[o];
    my += m[i] * y[o + 1];
    M += m[i];
  }
  return M > 0 ? { x: mx / M, y: my / M, M } : { x: 0, y: 0, M: 0 };
}

/**
 * Tek bir uyarlanır Dormand–Prince 5(4) adımı atar (en çok `maksDt` kadar).
 * Adım 1e-9 altına inerse `d.carpisti = true` olur ve ilerlemez.
 */
export function rk54Adim(d: UcCisimDurum, maksDt: number, rtol = 1e-10, atol = 1e-12): number {
  if (d.carpisti || maksDt <= 0) return 0;
  const { n, m, y, k1, k2, k3, k4, k5, k6, k7, yAra, yYeni } = d;
  const dim = n << 2;

  if (!d.k1Hazir) {
    d.enYakin = turev(n, m, y, k1);
    d.k1Hazir = true;
  }

  let h = Math.min(d.dt, maksDt);
  const sinirlanan = h < d.dt;

  for (let deneme = 0; deneme < 60; deneme++) {
    if (h < EN_KUCUK_DT) {
      d.carpisti = true;
      return 0;
    }

    for (let i = 0; i < dim; i++) yAra[i] = y[i] + h * A21 * k1[i];
    turev(n, m, yAra, k2);

    for (let i = 0; i < dim; i++) yAra[i] = y[i] + h * (A31 * k1[i] + A32 * k2[i]);
    turev(n, m, yAra, k3);

    for (let i = 0; i < dim; i++) yAra[i] = y[i] + h * (A41 * k1[i] + A42 * k2[i] + A43 * k3[i]);
    turev(n, m, yAra, k4);

    for (let i = 0; i < dim; i++) {
      yAra[i] = y[i] + h * (A51 * k1[i] + A52 * k2[i] + A53 * k3[i] + A54 * k4[i]);
    }
    turev(n, m, yAra, k5);

    for (let i = 0; i < dim; i++) {
      yAra[i] = y[i] + h * (A61 * k1[i] + A62 * k2[i] + A63 * k3[i] + A64 * k4[i] + A65 * k5[i]);
    }
    turev(n, m, yAra, k6);

    for (let i = 0; i < dim; i++) {
      yYeni[i] = y[i] + h * (B1 * k1[i] + B3 * k3[i] + B4 * k4[i] + B5 * k5[i] + B6 * k6[i]);
    }
    const enYakin = turev(n, m, yYeni, k7);

    // Ölçekli RMS hata normu
    let hataTop = 0;
    for (let i = 0; i < dim; i++) {
      const err = h * (E1 * k1[i] + E3 * k3[i] + E4 * k4[i] + E5 * k5[i] + E6 * k6[i] + E7 * k7[i]);
      const olcek = atol + rtol * Math.max(Math.abs(y[i]), Math.abs(yYeni[i]));
      const r = err / olcek;
      hataTop += r * r;
    }
    const errNorm = Math.sqrt(hataTop / dim);

    if (!Number.isFinite(errNorm)) {
      h *= 0.25;
      continue;
    }

    if (errNorm <= 1) {
      // Adım kabul edildi (FSAL: k7 → k1)
      for (let i = 0; i < dim; i++) {
        y[i] = yYeni[i];
        k1[i] = k7[i];
      }
      d.t += h;
      d.enYakin = enYakin;
      d.k1Hazir = true;

      // Yeni adım önerisi (eğer maksDt ile kırpılmadıysa büyüt)
      const carpan = errNorm < 1e-16 ? 5 : Math.min(5, Math.max(0.2, 0.9 * Math.pow(errNorm, -0.2)));
      if (!sinirlanan || carpan < 1) {
        d.dt = Math.min(0.25, h * carpan);
      }
      return h;
    }

    const daralt = Math.max(0.1, Math.min(0.5, 0.9 * Math.pow(errNorm, -0.25)));
    h *= daralt;
  }

  d.carpisti = true;
  return 0;
}

/** Sistemi tam `hedefT` zamanına kadar (en çok `maksAdim` adımda) ilerletir. */
export function zamanIlerle(d: UcCisimDurum, deltaT: number, rtol = 1e-10, maksAdim = 200000): number {
  if (d.carpisti || deltaT <= 0) return 0;
  const hedef = d.t + deltaT;
  let adim = 0;
  while (!d.carpisti && d.t < hedef - 1e-14 && adim < maksAdim) {
    const kalan = hedef - d.t;
    const h = rk54Adim(d, kalan, rtol, rtol * 1e-2);
    if (h <= 0) break;
    adim++;
  }
  return adim;
}

/** İki sistem kopyası arasındaki faz-uzayı konum farkı (Öklid uzaklığı). */
export function konumFarki(a: UcCisimDurum, b: UcCisimDurum): number {
  const n = Math.min(a.n, b.n);
  let top = 0;
  for (let i = 0; i < n; i++) {
    const o = i << 2;
    const dx = a.y[o] - b.y[o];
    const dy = a.y[o + 1] - b.y[o + 1];
    top += dx * dx + dy * dy;
  }
  return Math.sqrt(top);
}

// ============================================================================
//  Hazır sistemler
// ============================================================================

export function hazirSistem(id: HazirSistemId): CisimBaslangic[] {
  if (id === 'sekiz') {
    const x1 = 0.97000436;
    const y1 = -0.24308753;
    const vx3 = -0.93240737;
    const vy3 = -0.86473146;
    return [
      { m: 1, x: x1, y: y1, vx: -vx3 / 2, vy: -vy3 / 2 },
      { m: 1, x: -x1, y: -y1, vx: -vx3 / 2, vy: -vy3 / 2 },
      { m: 1, x: 0, y: 0, vx: vx3, vy: vy3 },
    ];
  }
  if (id === 'ucgen') {
    // Eş kütle 1, kenar 1, ω = √3
    const R = 1 / Math.sqrt(3);
    const omega = Math.sqrt(3);
    const v = omega * R; // = 1
    const liste: CisimBaslangic[] = [];
    for (let i = 0; i < 3; i++) {
      const a = Math.PI * 0.5 + (i * 2 * Math.PI) / 3;
      liste.push({
        m: 1,
        x: R * Math.cos(a),
        y: R * Math.sin(a),
        vx: -v * Math.sin(a),
        vy: v * Math.cos(a),
      });
    }
    return liste;
  }
  if (id === 'pisagor') {
    // Burrau Pisagor 3 cisim problemi: kütleler 3, 4, 5; durgun
    return [
      { m: 3, x: 1, y: 3, vx: 0, vy: 0 },
      { m: 4, x: -2, y: -1, vx: 0, vy: 0 },
      { m: 5, x: 1, y: -1, vx: 0, vy: 0 },
    ];
  }
  // İki yıldız ve dışta dönen bir gezegen
  const m1 = 1;
  const m2 = 1;
  const aIkili = 0.7; // yıldızlar arası 2*aIkili = 1,4
  const vYildiz = Math.sqrt(m2 / (4 * aIkili));
  const rGez = 3.2;
  const vGez = Math.sqrt((m1 + m2) / rGez);
  return [
    { m: m1, x: -aIkili, y: 0, vx: 0, vy: -vYildiz },
    { m: m2, x: aIkili, y: 0, vx: 0, vy: vYildiz },
    { m: 0.01, x: rGez, y: 0, vx: 0, vy: vGez },
  ];
}
