// Galaksiler çarpışınca: Andromeda ve Samanyolu. Ölçümden iki cisim yörüngesi + dinamik sürtünme; aynı ölçümün belirsizliği içinden başlangıçlar seçilip kaçının birleştiği sayılır.
// Model Sawala vd. 2025'in (Nature Astronomy, arXiv:2408.00064) iki cisimli durumunu izler: NFW haleler (c = 10 ± 2), M200 kütleleri,
// 20 kpc yumuşatmalı çekim, 1 Myr'lik sıçrayan kurbağa adımı, Chandrasekhar sürtünmesi (r200 içinde), birleşme = ayrım ilk kez 20 kpc'in altı.
// Bu bizim hesabımızdır; makalelerin verdiği olasılık değildir. M33 ve Büyük Macellan Bulutu yoktur.
import { G } from './ikicisim.ts';
import { rastgele, normal } from './rastgele.ts';

const DER = Math.PI / 180;
/** 1 km/s = kaç kpc/Myr (1 km/s = 1,0227e-3 kpc/Myr). */
export const KMS_KPC_MYR = 1.0227121650537077e-3;
/** Yıllık kaç mikroyay saniyesi → km/s: 4,74047 × 1e-3 × D(kpc). */
export const K_PM = 4.740470446;

export type Vek3 = [number, number, number];

// ---------- Gökyüzünden Samanyolu merkezli çerçeveye ----------

/** ICRS → Galaktik dönüşüm matrisi (Hipparcos/Gaia belgeleri). */
const A_G = [
  [-0.0548755604162154, -0.8734370902348850, -0.4838350155487132],
  [+0.4941094278755837, -0.4448296299600112, +0.7469822444972189],
  [-0.8676661490190047, -0.1980763734312015, +0.4559837761750669],
];
const mat = (v: Vek3): Vek3 => [0, 1, 2].map((i) => A_G[i][0] * v[0] + A_G[i][1] * v[1] + A_G[i][2] * v[2]) as Vek3;

export const M31_RA = 10.6847083;
export const M31_DEC = 41.26875;
/** Güneş'in Galaktik merkezden uzaklığı ve hızı (Sawala vd. 2025): kpc, km/s (U, V, W). */
export const GUNES = { R0: 8.122, v: [12.9, 245.6, 7.78] as Vek3 };

export interface Olcum {
  ad: string;
  /** µα* ve µδ, µas/yıl (heliosentrik); iki yanlı (bölünmüş normal) hata: [aşağı, yukarı]. */
  mua: number; muaS: [number, number];
  mud: number; mudS: [number, number];
  /** Uzaklık (kpc) ve hata. */
  D: number; sD: number;
  /** Işın doğrultusunda hız, km/s ve hata. */
  vr: number; svr: number;
}

/** Heliosentrik ölçümden Samanyolu merkezine göre M31'in konumu ve hızı (km/s ve kpc). */
export function galaktosentrik(o: { mua: number; mud: number; D: number; vr: number }): { r: Vek3; v: Vek3; vt: number; vrad: number } {
  const a = M31_RA * DER, d = M31_DEC * DER;
  const rh: Vek3 = [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)];
  const ah: Vek3 = [-Math.sin(a), Math.cos(a), 0];
  const dh: Vek3 = [-Math.sin(d) * Math.cos(a), -Math.sin(d) * Math.sin(a), Math.cos(d)];
  const ka = K_PM * 1e-3 * o.D; // µas/yıl → km/s
  const v: Vek3 = [0, 1, 2].map((i) => o.vr * rh[i] + ka * o.mua * ah[i] + ka * o.mud * dh[i]) as Vek3;
  const p: Vek3 = [0, 1, 2].map((i) => o.D * rh[i]) as Vek3;
  const pg = mat(p), vg = mat(v);
  const r: Vek3 = [pg[0] - GUNES.R0, pg[1], pg[2]];
  const vv: Vek3 = [vg[0] + GUNES.v[0], vg[1] + GUNES.v[1], vg[2] + GUNES.v[2]];
  const R = Math.hypot(...r);
  const vrad = (r[0] * vv[0] + r[1] * vv[1] + r[2] * vv[2]) / R;
  const vt = Math.sqrt(Math.max(0, vv[0] ** 2 + vv[1] ** 2 + vv[2] ** 2 - vrad ** 2));
  return { r, v: vv, vt, vrad };
}

// ---------- NFW halesi ----------

const mNFW = (x: number) => Math.log(1 + x) - x / (1 + x);

export interface Hale { M200: number; c: number; r200: number; rs: number; rhos: number; sigNorm: number }

/** Kritik yoğunluk, M☉/kpc³: 3 H0² / (8π G); H0 km/s/kpc cinsinden. */
export const rhoKritik = (H0 = 70) => (3 * (H0 / 1000) ** 2) / (8 * Math.PI * G);

export function haleKur(M200: number, c: number, H0 = 70): Hale {
  const r200 = Math.cbrt((3 * M200) / (4 * Math.PI * 200 * rhoKritik(H0)));
  const rs = r200 / c;
  const rhos = M200 / (4 * Math.PI * rs ** 3 * mNFW(c));
  return { M200, c, r200, rs, rhos, sigNorm: (G * M200) / (rs * mNFW(c)) };
}

export const nfwYogunluk = (h: Hale, r: number) => { const x = r / h.rs; return h.rhos / (x * (1 + x) * (1 + x)); };
export const nfwKutle = (h: Hale, r: number) => h.M200 * mNFW(r / h.rs) / mNFW(h.c);

// Eş yönlü (izotropik) Jeans denklemi: σ²(x) = (G M200 / (rs m(c))) F(x), F(x) = x (1+x)² ∫_x^∞ m(x') / (x'³ (1+x')²) dx'.
// F yalnız x'e bağlıdır; bir kez, günlük ızgarada, dıştan içe tablolanır.
const TABLO_N = 800, X_MIN = 1e-4, X_MAX = 1e6;
const LN_AR = (Math.log(X_MAX) - Math.log(X_MIN)) / (TABLO_N - 1);
const F_TABLO = (() => {
  const f = (x: number) => (mNFW(x) / (x * x * x * (1 + x) * (1 + x))) * x; // dx = x du
  const I = new Float64Array(TABLO_N);
  I[TABLO_N - 1] = 0;
  for (let k = TABLO_N - 2; k >= 0; k--) {
    const x0 = X_MIN * Math.exp(LN_AR * k), x1 = x0 * Math.exp(LN_AR), xm = Math.sqrt(x0 * x1);
    I[k] = I[k + 1] + (LN_AR / 6) * (f(x0) + 4 * f(xm) + f(x1));
  }
  const F = new Float64Array(TABLO_N);
  for (let k = 0; k < TABLO_N; k++) { const x = X_MIN * Math.exp(LN_AR * k); F[k] = x * (1 + x) * (1 + x) * I[k]; }
  return F;
})();

/** F(x), tablodan günlük ara değerle. */
export function Fjeans(x: number): number {
  const u = (Math.log(Math.max(x, X_MIN)) - Math.log(X_MIN)) / LN_AR;
  const k = Math.min(TABLO_N - 2, Math.max(0, Math.floor(u)));
  const w = u - k;
  return F_TABLO[k] * (1 - w) + F_TABLO[k + 1] * w;
}

/** Hız yayılımı (tek boyutlu) σ(r), km/s. */
export const sigmaNFW = (h: Hale, r: number) => Math.sqrt(h.sigNorm * Fjeans(r / h.rs));

// ---------- Dinamik sürtünme ----------

/** Hata işlevi (Abramowitz–Stegun 7.1.26, |hata| < 1,5e-7). */
export function erf(x: number): number {
  const s = Math.sign(x), a = Math.abs(x), t = 1 / (1 + 0.3275911 * a);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a);
  return s * y;
}

/** Uydunun yarıçapından sürtünme uzunluk ölçeği ε (kpc): r_s ≥ 8 ise 2,2 r_s − 14, değilse 0,45 r_s (Sawala vd. 2025, Denk. 2). */
export const sonumEps = (rs: number) => (rs >= 8 ? 2.2 * rs - 14 : 0.45 * rs);

export type XTanimi = 'chandrasekhar' | 'sawala';

/**
 * Chandrasekhar sürtünmesinin büyüklüğü (kpc/Myr²) — hız yönünün tersine:
 * a = 4π G² M ρ lnΛ / v² · [erf(X) − (2X/√π) e^(−X²)],  X = v / (√2 σ).
 * @param v göreli hız büyüklüğü, km/s
 */
export function surtunmeIvmesi(host: Hale, sat: Hale, r: number, v: number, x: XTanimi = 'chandrasekhar'): number {
  if (r >= host.r200 || v <= 0) return 0;
  const lnL = Math.log(r / sonumEps(sat.rs));
  if (!(lnL > 0)) return 0;
  const sig = sigmaNFW(host, r);
  const X = x === 'chandrasekhar' ? v / (Math.SQRT2 * sig) : v / (2 * sig);
  const rho = nfwYogunluk(host, r);
  // G² M ρ / v²: kpc³/(M☉ km² s⁻²)… birimler: G [kpc (km/s)²/M☉] → a [kpc (km/s)² / kpc = (km/s)²/kpc]
  const aKmsKpc = (4 * Math.PI * G * G * sat.M200 * rho * lnL) / (v * v) * (erf(X) - (2 * X / Math.sqrt(Math.PI)) * Math.exp(-X * X));
  // (km/s)²/kpc → kpc/Myr²: v biriminden: (km/s)² = (1,0227e-3 kpc/Myr)²
  return aKmsKpc * KMS_KPC_MYR * KMS_KPC_MYR;
}

// ---------- Yörünge ----------

export interface YorungeAyar {
  /** Adım, Myr. */
  dt: number;
  /** Süre, Myr. */
  sure: number;
  /** Çekim yumuşatması, kpc. */
  eps: number;
  /** Birleşme eşiği, kpc. */
  esik: number;
  surtunme: boolean;
  x: XTanimi;
  /** Her kaç Myr'de bir ayrım kaydedilsin (0 = kaydetme). */
  kayitAralik: number;
  /** true ise her adımın göreli konumunu (kpc) ve hızını (kpc/Myr) da döndür: gökyüzü benzetimi için çekirdek yolu. */
  yol?: boolean;
}

export const YORUNGE_VARSAYILAN: YorungeAyar = { dt: 1, sure: 10000, eps: 20, esik: 20, surtunme: true, x: 'chandrasekhar', kayitAralik: 25 };

export interface YorungeSonuc {
  birlesti: boolean;
  /** İlk kez eşiğin altına inilen zaman, Myr. */
  tBirlesme: number | null;
  /** Ayrım (kpc), kayitAralik adımla. */
  ayrim: Float32Array;
  /** Son durum (kpc, kpc/Myr). */
  r: Vek3; v: Vek3;
  /** İstenirse: her adım için [x, y, z] göreli konum (kpc), (N + 1) × 3 sayı; adım dt Myr. */
  yol?: Float32Array; yolV?: Float32Array;
  /** Özgül enerji ve açısal momentum, başı ve sonu (kpc/Myr birimi; çekimin yumuşatmalı potansiyeliyle). */
  E0: number; E1: number; L0: number; L1: number;
}

/**
 * İki cismin göreli yörüngesi. r (kpc), v (km/s) Samanyolu merkezine göre M31'in durumu.
 * Çekim: a = −G (M1 + M2) r / (r² + ε²)^{3/2}; sürtünme, uydunun kütlesiyle (M kütleli olan "ev sahibi") orantılı bölüşümde göreli ivmeye tam a_DF katkı yapar.
 */
export function yorungeKos(r0: Vek3, v0kms: Vek3, hA: Hale, hB: Hale, ayar: YorungeAyar = YORUNGE_VARSAYILAN): YorungeSonuc {
  const [host, sat] = hA.M200 >= hB.M200 ? [hA, hB] : [hB, hA];
  const gm = G * (hA.M200 + hB.M200) * (KMS_KPC_MYR * KMS_KPC_MYR); // kpc³/Myr²
  const e2 = ayar.eps * ayar.eps;
  let x = r0[0], y = r0[1], z = r0[2];
  let vx = v0kms[0] * KMS_KPC_MYR, vy = v0kms[1] * KMS_KPC_MYR, vz = v0kms[2] * KMS_KPC_MYR;
  const dt = ayar.dt, N = Math.round(ayar.sure / dt);
  const ac = (px: number, py: number, pz: number, ux: number, uy: number, uz: number): Vek3 => {
    const r2 = px * px + py * py + pz * pz, s = r2 + e2, w = gm / (s * Math.sqrt(s));
    let ax = -w * px, ay = -w * py, az = -w * pz;
    if (ayar.surtunme) {
      const r = Math.sqrt(r2), v = Math.sqrt(ux * ux + uy * uy + uz * uz);
      if (r < host.r200 && v > 0) {
        const a = surtunmeIvmesi(host, sat, r, v / KMS_KPC_MYR, ayar.x);
        ax -= a * ux / v; ay -= a * uy / v; az -= a * uz / v;
      }
    }
    return [ax, ay, az];
  };
  const enerji = () => 0.5 * (vx * vx + vy * vy + vz * vz) - gm / Math.sqrt(x * x + y * y + z * z + e2);
  const mom = () => Math.hypot(y * vz - z * vy, z * vx - x * vz, x * vy - y * vx);
  const E0 = enerji(), L0 = mom();
  const kayitAdim = ayar.kayitAralik > 0 ? Math.max(1, Math.round(ayar.kayitAralik / dt)) : 0;
  const ayrim = new Float32Array(kayitAdim ? Math.floor(N / kayitAdim) + 1 : 0);
  if (kayitAdim) ayrim[0] = Math.hypot(x, y, z);
  let tB: number | null = null;
  const yol = ayar.yol ? new Float32Array(3 * (N + 1)) : undefined, yolV = ayar.yol ? new Float32Array(3 * (N + 1)) : undefined;
  if (yol && yolV) { yol[0] = x; yol[1] = y; yol[2] = z; yolV[0] = vx; yolV[1] = vy; yolV[2] = vz; }
  let a = ac(x, y, z, vx, vy, vz);
  for (let i = 1; i <= N; i++) {
    vx += 0.5 * dt * a[0]; vy += 0.5 * dt * a[1]; vz += 0.5 * dt * a[2];
    x += dt * vx; y += dt * vy; z += dt * vz;
    a = ac(x, y, z, vx, vy, vz);
    vx += 0.5 * dt * a[0]; vy += 0.5 * dt * a[1]; vz += 0.5 * dt * a[2];
    const R = Math.sqrt(x * x + y * y + z * z);
    if (yol && yolV) { yol[3 * i] = x; yol[3 * i + 1] = y; yol[3 * i + 2] = z; yolV[3 * i] = vx; yolV[3 * i + 1] = vy; yolV[3 * i + 2] = vz; }
    if (tB === null && R < ayar.esik) tB = i * dt;
    if (kayitAdim && i % kayitAdim === 0) ayrim[i / kayitAdim] = R;
  }
  return { birlesti: tB !== null, tBirlesme: tB, ayrim, r: [x, y, z], v: [vx / KMS_KPC_MYR, vy / KMS_KPC_MYR, vz / KMS_KPC_MYR], E0, E1: enerji(), L0, L1: mom(), yol, yolV };
}

// ---------- Ölçümler ve topluluk ----------

/** Sawala vd. 2025: M200 kütleleri (M☉), Gauss, ±2σ'de kesilmiş; c = 10 ± 2. */
export const KUTLE = { MW: [1.0e12, 0.2e12], M31: [1.3e12, 0.4e12], c: [10, 2] } as const;

const M31_UZAK = Math.pow(10, (24.407 + 5) / 5) / 1000; // kpc: modülden (24,407 ± 0,032) ≈ 760 kpc

export const OLCUMLER: Record<string, Olcum> = {
  gaiaDR4: { ad: 'Gaia DR4, başlık değeri (Sawala vd. 2026)', mua: 19, muaS: [7.3, 2.2], mud: -68, mudS: [17.5, 5.4], D: 761, sD: 11, vr: -301, svr: 1 },
  yildizDR4: { ad: 'Gaia DR4, üstdev yıldızlar (Wu vd. 2026)', mua: 36.57, muaS: [2.15, 2.15], mud: -24.93, mudS: [2.29, 2.29], D: 761, sD: 11, vr: -301, svr: 1 },
  salomon2021: { ad: 'Gaia EDR3, genç mavi yıldızlar (Salomon vd. 2021)', mua: 48.98, muaS: [10.47, 10.47], mud: -36.85, mudS: [8.12, 8.12], D: 761, sD: 11, vr: -301, svr: 1 },
  hstGaia: { ad: 'HST + Gaia DR2 (van der Marel vd. 2019)', mua: 49, muaS: [11, 11], mud: -38, mudS: [11, 11], D: 761, sD: 11, vr: -301, svr: 1 },
};

export { M31_UZAK };

/** Bölünmüş normal: aşağı ve yukarı yan için ayrı σ; u standart normal sapma. */
const bolunmus = (m: number, s: [number, number], z: number) => m + (z < 0 ? s[0] : s[1]) * z;

/** İki ucu kesilmiş Gauss: |z| ≤ 2. */
function kesikNormal(r: () => number): number {
  for (;;) { const z = normal(r); if (Math.abs(z) <= 2) return z; }
}

export interface Baslangic { r: Vek3; v: Vek3; vt: number; hMW: Hale; hM31: Hale }

/** Ölçümden i. başlangıç: aynı (tohum, i) çifti ölçüm değerlerini hep aynı verir; kutleBelirsiz=false ise kütleler ortancadır. */
export function baslangicOrnekle(o: Olcum, tohum: number, i: number, kutleBelirsiz = true): Baslangic {
  const r = rastgele(tohum * 100003 + i * 7919 + 13);
  const mua = bolunmus(o.mua, o.muaS, normal(r)), mud = bolunmus(o.mud, o.mudS, normal(r));
  const D = o.D + o.sD * normal(r), vr = o.vr + o.svr * normal(r);
  const rk = rastgele(tohum * 100019 + i * 104729 + 17);
  const kz = [kesikNormal(rk), kesikNormal(rk), kesikNormal(rk), kesikNormal(rk)];
  const mMW = kutleBelirsiz ? KUTLE.MW[0] + KUTLE.MW[1] * kz[0] : KUTLE.MW[0];
  const mM31 = kutleBelirsiz ? KUTLE.M31[0] + KUTLE.M31[1] * kz[1] : KUTLE.M31[0];
  const c1 = kutleBelirsiz ? KUTLE.c[0] + KUTLE.c[1] * kz[2] : KUTLE.c[0];
  const c2 = kutleBelirsiz ? KUTLE.c[0] + KUTLE.c[1] * kz[3] : KUTLE.c[0];
  const g = galaktosentrik({ mua, mud, D, vr });
  return { r: g.r, v: g.v, vt: g.vt, hMW: haleKur(mMW, c1), hM31: haleKur(mM31, c2) };
}

export interface ToplulukSonuc { n: number; birlesen: number; oran: number; tBirlesme: (number | null)[]; ayrim: Float32Array[]; vt: Float32Array }

export function topluluk(o: Olcum, n: number, tohum = 1, opt: { kutleBelirsiz?: boolean; ayar?: Partial<YorungeAyar>; kayit?: boolean } = {}): ToplulukSonuc {
  const ayar = { ...YORUNGE_VARSAYILAN, ...opt.ayar, kayitAralik: opt.kayit === false ? 0 : (opt.ayar?.kayitAralik ?? YORUNGE_VARSAYILAN.kayitAralik) };
  let birlesen = 0;
  const tB: (number | null)[] = [], ay: Float32Array[] = [], vt = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const b = baslangicOrnekle(o, tohum, i, opt.kutleBelirsiz ?? true);
    const s = yorungeKos(b.r, b.v, b.hMW, b.hM31, ayar);
    if (s.birlesti) birlesen++;
    tB.push(s.tBirlesme); ay.push(s.ayrim); vt[i] = b.vt;
  }
  return { n, birlesen, oran: birlesen / n, tBirlesme: tB, ayrim: ay, vt };
}
