// KARA DELİĞE İNİŞ: Schwarzschild uzayında ışın izleme, gözlemci dörtlüleri (tetrad)
// ve ince yığılma diski (saf hesap; çizim ve WebGL yok).
// Birimler: G = c = M = 1, ufuk r_s = 2, foton küresi r = 3, ISCO r = 6.

export const UFUK_R = 2;
export const FOTON_R = 3;
export const DISK_IC = 6;
export const DISK_DIS = 20;
export const KRITIK_B = 3 * Math.sqrt(3); // 5,1961524227...

/** Fiziksel birim dönüşümleri (G·M/c² ve G·M/c³). */
export const GUNES_RG_KM = 1.476625038;
export const GUNES_TG_SN = 4.925490948e-6;
export const M87_GUNES_KUTLESI = 6.5e9; // EHT (2019) ölçümü

/** Shader'daki Float32 RK4 integratörüyle paylaşılan sabitler. */
export const SHADER_ADIM_MAX = 340;
export const SHADER_H_MAX = 0.04;

export type GozlemciKipi = 'dur' | 'yorunge' | 'dus';
export type Vek3 = [number, number, number];

export interface Gozlemci {
  kip: GozlemciKipi;
  /** Gözlemcinin yarıçapı (M biriminde). */
  r: number;
  /** Kutuptan (+z) ölçülen açı (radyan); π/2 disk düzlemi. */
  teta: number;
  /** Disk düzlemindeki azimut açısı (radyan). */
  phi: number;
}

export interface IsinBaslangic {
  /** Schwarzschild/PG korunumlu enerji E = -k_t = -k_T (yerel frekans = 1 iken). */
  E: number;
  /** Toplam açısal momentum büyüklüğü L ≥ 0. */
  L: number;
  /** Disk ekseni (+z) etrafındaki açısal momentum bileşeni L_z. */
  Lz: number;
  /** Çarpışma parametresi b = L / E (E > 0 için). */
  b: number;
  /** Ekvator bileşeni b_φ = L_z / E. */
  bPhi: number;
  /** Başlangıç u = 1 / r. */
  u0: number;
  /** Başlangıç du/dφ (geriye doğru izlerken). */
  v0: number;
  /** Geriye doğru radyal türev dr/dλ = -k^r (L = 0 radyal ışınlar için işaret). */
  drDl: number;
  /** Gözlemci birim yarıçap vektörü e_r. */
  er: Vek3;
  /** Yörünge düzlemindeki başlangıç teğet birim vektörü t_0 (geriye izlemede φ artış yönü). */
  t0: Vek3;
  /** Yerel hızdan kaynaklanan E çarpanı (Doppler kapatılınca ayrıştırmak için). */
  eHiz: number;
  /** Kütleçekimden kaynaklanan E çarpanı. */
  eCekim: number;
}

export type IsinSon = 'gok' | 'disk' | 'ufuk';

export interface IsinSonucu {
  son: IsinSon;
  /** Yörünge düzleminde kat edilen toplam φ açısı (radyan). */
  phi: number;
  /** Disk çarptıysa çarpma yarıçapı; aksi hâlde 0. */
  diskR: number;
  /** Disk çarptıysa çarpma azimut açısı (radyan). */
  diskPhi: number;
  /** Göğe kaçtıysa ışığın geldiği 3B birim yön vektörü. */
  gokYon: Vek3;
  /** Gözlenen / yayılan frekans oranı g = ν_göz / ν_yay. */
  g: number;
  /** Disk için görünen göreli sıcaklık (T_0 = 1 ölçeğinde) veya gök için 0. */
  diskSicaklik: number;
  /** İsteğe bağlı yol noktaları [x, y, z] (yandan kesit çizimi için). */
  noktalar?: Vek3[];
}

export interface IzlemeSecenekleri {
  bukulme?: boolean;
  doppler?: boolean;
  cekimKaymasi?: boolean;
  diskAcik?: boolean;
  noktali?: boolean;
  adim?: number;
}

const ic = (a: Vek3, b: Vek3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const capraz = (a: Vek3, b: Vek3): Vek3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const norm = (a: Vek3) => Math.hypot(a[0], a[1], a[2]);
const birim = (a: Vek3): Vek3 => {
  const n = norm(a);
  return n > 1e-12 ? [a[0] / n, a[1] / n, a[2] / n] : [0, 0, 1];
};

/** Gözlemcinin küresel ortonormal baz vektörleri (e_r, e_θ, e_φ). */
export function gozlemciBazi(teta: number, phi: number): { er: Vek3; et: Vek3; ep: Vek3 } {
  const st = Math.sin(teta);
  const ct = Math.cos(teta);
  const sp = Math.sin(phi);
  const cp = Math.cos(phi);
  return {
    er: [st * cp, st * sp, ct],
    et: [ct * cp, ct * sp, -st],
    ep: [-sp, cp, 0],
  };
}

/**
 * Gözlemcinin yerel dörtlüsünde (tetrad) bakış yönü d = (d_r, d_θ, d_φ) (|d| = 1)
 * verildiğinde, geriye izlenecek ışının Schwarzschild/PG korunumlu niceliklerini ve
 * yörünge düzlemi başlangıç değerlerini kurar.
 *
 * Sapma ve frekans kayması ayrıca eklenmez; doğrudan gözlemcinin dörtlüsünden çıkar:
 * k^μ = e_(0)^μ - d_r e_(r)^μ - d_θ e_(θ)^μ - d_φ e_(φ)^μ.
 */
export function tetradIsinKur(goz: Gozlemci, dYerel: Vek3): IsinBaslangic {
  const dn = norm(dYerel) || 1;
  const dr = dYerel[0] / dn;
  const dt = dYerel[1] / dn;
  const dp = dYerel[2] / dn;

  const { er, et, ep } = gozlemciBazi(goz.teta, goz.phi);
  const r = goz.r;
  const u0 = 1 / r;

  let E: number;
  let drDl: number; // -k^r
  let kTangT: number; // -r k^θ (geriye izlemede e_θ bileşeni)
  let kTangP: number; // -r sinθ k^φ (geriye izlemede e_φ bileşeni)
  let eCekim: number;
  let eHiz: number;

  if (goz.kip === 'dus') {
    // Painlevé–Gullstrand çerçevesi: β = √(2/r), ufkun içinde (r ≤ 2) de düzgün sürer.
    // e_(0) = (1, -β, 0, 0), e_(r) = (0, 1, 0, 0)
    const beta = Math.sqrt(2 / r);
    E = 1 + beta * dr;
    drDl = beta + dr;
    kTangT = dt;
    kTangP = dp;
    if (r > UFUK_R) {
      eCekim = Math.sqrt(1 - 2 / r);
      eHiz = E / eCekim;
    } else {
      eCekim = 1;
      eHiz = E;
    }
  } else if (goz.kip === 'yorunge') {
    // Dairesel jeodezik (r > 3): yerel hız v = 1/√(r-2), γ = √((r-2)/(r-3)), yön e_φ.
    const f0 = Math.sqrt(Math.max(1e-12, 1 - 2 / r));
    const vOrb = 1 / Math.sqrt(Math.max(1e-12, r - 2));
    const gam = Math.sqrt((r - 2) / Math.max(1e-12, r - 3));
    eCekim = f0;
    eHiz = gam * (1 - vOrb * dp);
    E = eCekim * eHiz;
    drDl = dr * f0;
    kTangT = dt;
    kTangP = gam * (dp - vOrb);
  } else {
    // Duran gözlemci (r > 2)
    const f0 = Math.sqrt(Math.max(1e-12, 1 - 2 / r));
    eCekim = f0;
    eHiz = 1;
    E = f0;
    drDl = dr * f0;
    kTangT = dt;
    kTangP = dp;
  }

  // Geriye izlemede teğet vektör: -r * k_tang = kTangT * e_θ + kTangP * e_φ
  const tangMag = Math.hypot(kTangT, kTangP);
  const L = r * tangMag;
  const t0: Vek3 =
    tangMag > 1e-12
      ? [
          (kTangT * et[0] + kTangP * ep[0]) / tangMag,
          (kTangT * et[1] + kTangP * ep[1]) / tangMag,
          (kTangT * et[2] + kTangP * ep[2]) / tangMag,
        ]
      : et;

  // Geleceğe dönük fotonun açısal momentum vektörü: r × k_future = -L (e_r × t_0)
  const erXt0 = capraz(er, t0);
  const Lz = -L * erXt0[2];
  const b = Math.abs(E) > 1e-12 ? L / E : Infinity;
  const bPhi = Math.abs(E) > 1e-12 ? Lz / E : 0;
  const v0 = tangMag > 1e-12 ? (-u0 * drDl) / tangMag : 0;

  return { E, L, Lz, b, bPhi, u0, v0, drDl, er, t0, eHiz, eCekim };
}

/**
 * İnce yığılma diski (r ∈ [6, 20]) için göreli sıcaklık profili:
 * T(r) / T_tepe, burada T ∝ [r^-3 (1 - √(6/r))]^(1/4).
 */
const DISK_TEPE_R = (49 / 36) * DISK_IC;
const DISK_TEPE_HAM = Math.pow(Math.pow(DISK_TEPE_R, -3) * (1 - Math.sqrt(DISK_IC / DISK_TEPE_R)), 0.25);

export function diskSicaklikProfili(r: number): number {
  if (r <= DISK_IC || r > DISK_DIS) return 0;
  const ham = Math.pow(Math.pow(r, -3) * (1 - Math.sqrt(DISK_IC / r)), 0.25);
  return ham / DISK_TEPE_HAM;
}

/**
 * Diskin r yarıçapındaki dairesel jeodezik kaynağından (Ω = r^-3/2) çıkan ışının
 * frekans kayması g = ν_göz / ν_yay.
 * Uzaktaki duran göz için (E = 1): g = √(1 - 3/r) / (1 - Ω b_φ).
 */
export function diskFrekansKaymasi(
  rDisk: number,
  bPhi: number,
  E = 1,
  { doppler = true, cekimKaymasi = true, eHiz = 1, eCekim = E } = {},
): number {
  const omega = Math.pow(rDisk, -1.5);
  const fDisk = Math.sqrt(Math.max(1e-12, 1 - 2 / rDisk));
  const fYor = Math.sqrt(Math.max(1e-12, 1 - 3 / rDisk));
  const gamDisk = fDisk / fYor; // 1 / √(1 - v_d²)

  const payCekim = cekimKaymasi ? fDisk : 1;
  const paydaCekim = cekimKaymasi ? eCekim : 1;
  const dopDisk = doppler ? 1 / (gamDisk * (1 - omega * bPhi)) : 1;
  const paydaHiz = doppler ? eHiz : 1;

  // İkisi de açıksa: (fDisk / eCekim) * (fYor / fDisk) / (1 - Ω b_φ) / eHiz = √(1-3/r) / (E (1 - Ω b_φ))
  const payda = paydaCekim * paydaHiz;
  const g = (payCekim * dopDisk) / Math.max(1e-9, payda);
  return Number.isFinite(g) && g > 0 ? g : 0;
}

/**
 * Sonsuzdan gelen ve çarpışma parametresi b (> 3√3) olan ışının toplam sapma açısı (radyan).
 * u'' = -u + 3 u² denklemi RK4 ile u = 0'dan tekrar u = 0'a kadar çözülür; α = Δφ - π.
 */
export function sapmaAcisi(b: number, adim = 0.005): number {
  if (b <= KRITIK_B) return Infinity;
  let u = 0;
  let v = 1 / b;
  let phi = 0;
  const ivme = (x: number) => -x + 3 * x * x;

  for (let i = 0; i < 60000 && phi < 16 * Math.PI; i++) {
    const h = Math.min(adim, (0.04 * (u + 0.015)) / (Math.abs(v) + 1e-9) + 1e-6);
    const k1u = v;
    const k1v = ivme(u);
    const k2u = v + 0.5 * h * k1v;
    const k2v = ivme(u + 0.5 * h * k1u);
    const k3u = v + 0.5 * h * k2v;
    const k3v = ivme(u + 0.5 * h * k2u);
    const k4u = v + h * k3v;
    const k4v = ivme(u + h * k3u);

    const u2 = u + (h / 6) * (k1u + 2 * k2u + 2 * k3u + k4u);
    const v2 = v + (h / 6) * (k1v + 2 * k2v + 2 * k3v + k4v);

    if (i > 0 && u2 <= 0) {
      // Kübik Hermite üzerinde u = 0 kökünü ikiye bölerek bul
      let a = 0;
      let s1 = 1;
      for (let k = 0; k < 44; k++) {
        const s = 0.5 * (a + s1);
        const s2 = s * s;
        const s3 = s2 * s;
        const val =
          (2 * s3 - 3 * s2 + 1) * u +
          (s3 - 2 * s2 + s) * h * v +
          (-2 * s3 + 3 * s2) * u2 +
          (s3 - s2) * h * v2;
        if (val > 0) a = s;
        else s1 = s;
      }
      return phi + 0.5 * (a + s1) * h - Math.PI;
    }
    if (u2 >= 0.5) return Infinity;
    u = u2;
    v = v2;
    phi += h;
  }
  return Infinity;
}

/**
 * Duran gözlemcinin (r > 2) gördüğü kara delik gölgesinin yarı açısı (radyan).
 * r > 3 için sin(α) = 3√3 √(1 - 2/r) / r; 2 < r < 3 için α = π - arcsin(...).
 */
export function duranGolgeYariAcisi(r: number): number {
  if (r <= UFUK_R) return Math.PI;
  const s = Math.min(1, (KRITIK_B * Math.sqrt(1 - 2 / r)) / r);
  const a = Math.asin(s);
  return r >= FOTON_R ? a : Math.PI - a;
}

/**
 * Sonsuzdan durgun bırakılıp düşen gözlemci için r1 → r2 öz süresi (M biriminde).
 * τ = (√2 / 3) (r1^(3/2) - r2^(3/2)).
 */
export function dususOzSuresi(r1: number, r2: number): number {
  return (Math.SQRT2 / 3) * (Math.pow(Math.max(0, r1), 1.5) - Math.pow(Math.max(0, r2), 1.5));
}

/**
 * Sonsuzdan durgun bırakılıp düşen gözlemci için r1 → r2 arasında uzaktaki duran saatin
 * (Schwarzschild koordinat zamanı t) ölçtüğü süre. r2 ≤ 2 ise Infinity döner.
 */
export function dususUzakSure(r1: number, r2: number): number {
  if (r2 <= UFUK_R) return Infinity;
  const F = (r: number) => {
    const x = Math.sqrt(r / 2);
    return (4 / 3) * x * x * x + 4 * x + 2 * Math.log((x - 1) / (x + 1));
  };
  return F(r1) - F(r2);
}

/** r0'dan bırakılıp τ öz süresi geçtikten sonraki yarıçap. */
export function dususYaricap(r0: number, tau: number): number {
  const c = Math.pow(Math.max(0, r0), 1.5) - (3 / Math.SQRT2) * tau;
  return c > 0 ? Math.pow(c, 2 / 3) : 0;
}

/**
 * Bir ışını gözlemcinin yerel yönünden geriye doğru izler (yüksek hassasiyetli Float64 RK4).
 * Ufuk içinde (r ≤ 2) Painlevé–Gullstrand gözlemcisi için de çalışır.
 */
export function isinIzle(goz: Gozlemci, dYerel: Vek3, sec: IzlemeSecenekleri = {}): IsinSonucu {
  const bukulme = sec.bukulme ?? true;
  const doppler = sec.doppler ?? true;
  const cekimKaymasi = sec.cekimKaymasi ?? true;
  const diskAcik = sec.diskAcik ?? true;
  const noktali = sec.noktali ?? false;
  const adimMax = sec.adim ?? 0.025;

  const bas = tetradIsinKur(goz, dYerel);
  const { E, L, bPhi, u0, v0, drDl, er, t0, eHiz, eCekim } = bas;

  const p0: Vek3 = [goz.r * er[0], goz.r * er[1], goz.r * er[2]];
  const noktalar: Vek3[] | undefined = noktali ? [p0] : undefined;

  const gokFrekans = () => {
    const pCek = cekimKaymasi ? eCekim : 1;
    const pHiz = doppler ? eHiz : 1;
    const payda = pCek * pHiz;
    return payda > 1e-9 ? 1 / payda : 0;
  };

  // Ufuk içi geçmiş ufuktan (beyaz delik) gelen ışınlar: E ≤ 0 → karanlık gölge
  if (E <= 1e-9) {
    return { son: 'ufuk', phi: 0, diskR: 0, diskPhi: 0, gokYon: [0, 0, 0], g: 0, diskSicaklik: 0, noktalar };
  }

  // Neredeyse tam radyal ışın (L ≈ 0)
  if (L < 1e-9) {
    if (drDl <= 0) {
      if (noktalar) noktalar.push([UFUK_R * er[0], UFUK_R * er[1], UFUK_R * er[2]]);
      return { son: 'ufuk', phi: 0, diskR: 0, diskPhi: 0, gokYon: [0, 0, 0], g: 0, diskSicaklik: 0, noktalar };
    }
    if (noktalar) noktalar.push([40 * er[0], 40 * er[1], 40 * er[2]]);
    return { son: 'gok', phi: 0, diskR: 0, diskPhi: 0, gokYon: er, g: gokFrekans(), diskSicaklik: 0, noktalar };
  }

  const ivme = bukulme ? (x: number) => -x + 3 * x * x : (x: number) => -x;
  let u = u0;
  let v = v0;
  let phi = 0;
  let zOnce = er[2];
  const icerideBasladi = u0 >= 0.5;

  for (let i = 0; i < 8000 && phi < 10 * Math.PI; i++) {
    const h = Math.min(adimMax, (0.08 * (u + 0.02)) / (Math.abs(v) + 1e-9) + 1e-6);
    const k1u = v;
    const k1v = ivme(u);
    const k2u = v + 0.5 * h * k1v;
    const k2v = ivme(u + 0.5 * h * k1u);
    const k3u = v + 0.5 * h * k2v;
    const k3v = ivme(u + 0.5 * h * k2u);
    const k4u = v + h * k3v;
    const k4v = ivme(u + h * k3u);

    const u2 = u + (h / 6) * (k1u + 2 * k2u + 2 * k3u + k4u);
    const v2 = v + (h / 6) * (k1v + 2 * k2v + 2 * k3v + k4v);
    const phi2 = phi + h;

    // 1. Ekvator (z = 0) geçişi kontrolü → ince yığılma diski (6 ≤ r ≤ 20)
    const zYeni = Math.cos(phi2) * er[2] + Math.sin(phi2) * t0[2];
    const gecti = zOnce * zYeni < 0 || (i > 0 && Math.abs(zYeni) <= 1e-12 && Math.abs(zOnce) > 1e-12);
    if (diskAcik && gecti) {
      // Kesin geçiş oranı s ∈ [0, 1]
      const s = Math.abs(zOnce - zYeni) > 1e-12 ? zOnce / (zOnce - zYeni) : 0.5;
      const s2 = s * s;
      const s3 = s2 * s;
      const uDisk =
        (2 * s3 - 3 * s2 + 1) * u +
        (s3 - 2 * s2 + s) * h * v +
        (-2 * s3 + 3 * s2) * u2 +
        (s3 - s2) * h * v2;
      if (uDisk > 0) {
        const rDisk = 1 / uDisk;
        if (rDisk >= DISK_IC && rDisk <= DISK_DIS) {
          const phiDisk = phi + s * h;
          const cp = Math.cos(phiDisk);
          const sp = Math.sin(phiDisk);
          const px = rDisk * (cp * er[0] + sp * t0[0]);
          const py = rDisk * (cp * er[1] + sp * t0[1]);
          if (noktalar) noktalar.push([px, py, 0]);
          const g = diskFrekansKaymasi(rDisk, bPhi, E, { doppler, cekimKaymasi, eHiz, eCekim });
          return {
            son: 'disk',
            phi: phiDisk,
            diskR: rDisk,
            diskPhi: Math.atan2(py, px),
            gokYon: [0, 0, 0],
            g,
            diskSicaklik: diskSicaklikProfili(rDisk),
            noktalar,
          };
        }
      }
    }

    // 2. Sonsuza kaçış (u ≤ 0)
    if (u2 <= 0) {
      let a = 0;
      let s1 = 1;
      for (let k = 0; k < 36; k++) {
        const s = 0.5 * (a + s1);
        const s2 = s * s;
        const s3 = s2 * s;
        const val =
          (2 * s3 - 3 * s2 + 1) * u +
          (s3 - 2 * s2 + s) * h * v +
          (-2 * s3 + 3 * s2) * u2 +
          (s3 - s2) * h * v2;
        if (val > 0) a = s;
        else s1 = s;
      }
      const phiSon = phi + 0.5 * (a + s1) * h;
      const cp = Math.cos(phiSon);
      const sp = Math.sin(phiSon);
      const gokYon = birim([cp * er[0] + sp * t0[0], cp * er[1] + sp * t0[1], cp * er[2] + sp * t0[2]]);
      if (noktalar) {
        const rSon = Math.min(45, 1 / Math.max(u, 1 / 45));
        noktalar.push([
          rSon * Math.cos(phi) * er[0] + rSon * Math.sin(phi) * t0[0] + 25 * gokYon[0],
          rSon * Math.cos(phi) * er[1] + rSon * Math.sin(phi) * t0[1] + 25 * gokYon[1],
          rSon * Math.cos(phi) * er[2] + rSon * Math.sin(phi) * t0[2] + 25 * gokYon[2],
        ]);
      }
      return { son: 'gok', phi: phiSon, diskR: 0, diskPhi: 0, gokYon, g: gokFrekans(), diskSicaklik: 0, noktalar };
    }

    // 3. Ufka düşüş (içeri yönde u ≥ 0.5 geçişi)
    // Ufuk içinde başladıysa dışa çıkarken (v < 0) u = 0.5'i geçmesine izin ver; geri dönerse (v > 0) yakalandı.
    if (u2 >= 0.5 && (v2 > 0 || !icerideBasladi)) {
      const s = Math.abs(u2 - u) > 1e-12 ? Math.max(0, Math.min(1, (0.5 - u) / (u2 - u))) : 0;
      const phiSon = phi + s * h;
      if (noktalar) {
        const cp = Math.cos(phiSon);
        const sp = Math.sin(phiSon);
        noktalar.push([UFUK_R * (cp * er[0] + sp * t0[0]), UFUK_R * (cp * er[1] + sp * t0[1]), UFUK_R * (cp * er[2] + sp * t0[2])]);
      }
      return { son: 'ufuk', phi: phiSon, diskR: 0, diskPhi: 0, gokYon: [0, 0, 0], g: 0, diskSicaklik: 0, noktalar };
    }

    u = u2;
    v = v2;
    phi = phi2;
    zOnce = zYeni;
    if (noktalar && u > 1 / 45) {
      const rr = 1 / u;
      const cp = Math.cos(phi);
      const sp = Math.sin(phi);
      noktalar.push([rr * (cp * er[0] + sp * t0[0]), rr * (cp * er[1] + sp * t0[1]), rr * (cp * er[2] + sp * t0[2])]);
    }
  }

  return { son: 'ufuk', phi, diskR: 0, diskPhi: 0, gokYon: [0, 0, 0], g: 0, diskSicaklik: 0, noktalar };
}

/**
 * WebGL2 shader'ındaki (v0.93.1'de kaldırıldı) Float32 RK4 integratörünün birebir TS karşılığı.
 * Testlerde shader algoritmasının 30 ışında yüksek hassasiyetli TS integraliyle 1e-3 içinde
 * uyuştuğunu doğrulamak için kullanılır.
 */
export function shaderIsinIzle(goz: Gozlemci, dYerel: Vek3, bukulme = true): { son: IsinSon; phi: number; diskR: number; gokYon: Vek3 } {
  const f = Math.fround;
  const bas = tetradIsinKur(goz, dYerel);
  if (f(bas.E) <= f(1e-6)) {
    return { son: 'ufuk', phi: 0, diskR: 0, gokYon: [0, 0, 0] };
  }
  if (f(bas.L) < f(1e-6)) {
    return bas.drDl <= 0
      ? { son: 'ufuk', phi: 0, diskR: 0, gokYon: [0, 0, 0] }
      : { son: 'gok', phi: 0, diskR: 0, gokYon: bas.er };
  }

  let u = f(bas.u0);
  let v = f(bas.v0);
  let phi = f(0);
  const er0 = f(bas.er[0]), er1 = f(bas.er[1]), er2 = f(bas.er[2]);
  const t00 = f(bas.t0[0]), t01 = f(bas.t0[1]), t02 = f(bas.t0[2]);
  let zOnce = er2;
  const iceride = u >= f(0.5);
  const buk = f(bukulme ? 3.0 : 0.0);

  for (let i = 0; i < SHADER_ADIM_MAX; i++) {
    const h = f(Math.min(SHADER_H_MAX, f(f(0.09 * f(u + f(0.02))) / f(Math.abs(v) + f(0.02))) + f(0.001)));
    const k1u = v;
    const k1v = f(f(-u) + f(buk * f(u * u)));
    const uA = f(u + f(f(0.5 * h) * k1u));
    const k2u = f(v + f(f(0.5 * h) * k1v));
    const k2v = f(f(-uA) + f(buk * f(uA * uA)));
    const uB = f(u + f(f(0.5 * h) * k2u));
    const k3u = f(v + f(f(0.5 * h) * k2v));
    const k3v = f(f(-uB) + f(buk * f(uB * uB)));
    const uC = f(u + f(h * k3u));
    const k4u = f(v + f(h * k3v));
    const k4v = f(f(-uC) + f(buk * f(uC * uC)));

    const u2 = f(u + f(f(h / 6) * f(k1u + f(2 * k2u) + f(2 * k3u) + k4u)));
    const v2 = f(v + f(f(h / 6) * f(k1v + f(2 * k2v) + f(2 * k3v) + k4v)));
    const phi2 = f(phi + h);

    const zYeni = f(f(f(Math.cos(phi2)) * er2) + f(f(Math.sin(phi2)) * t02));
    if (zOnce * zYeni < 0 || (i > 0 && Math.abs(zYeni) <= 1e-7 && Math.abs(zOnce) > 1e-7)) {
      const s = f(zOnce / f(zOnce - zYeni));
      const s2 = f(s * s);
      const s3 = f(s2 * s);
      const uDisk = f(
        f(f(f(2 * s3) - f(3 * s2) + 1) * u) +
          f(f(s3 - f(2 * s2) + s) * f(h * v)) +
          f(f(f(-2 * s3) + f(3 * s2)) * u2) +
          f(f(s3 - s2) * f(h * v2)),
      );
      if (uDisk > 0) {
        const rDisk = f(1 / uDisk);
        if (rDisk >= DISK_IC && rDisk <= DISK_DIS) {
          return { son: 'disk', phi: f(phi + f(s * h)), diskR: rDisk, gokYon: [0, 0, 0] };
        }
      }
    }

    if (u2 <= 0) {
      // Doğrusal + 3 Newton adımı ile u = 0 kökü
      let s = f(u / Math.max(1e-7, f(u - u2)));
      for (let k = 0; k < 3; k++) {
        const s2 = f(s * s);
        const s3 = f(s2 * s);
        const val = f(
          f(f(f(2 * s3) - f(3 * s2) + 1) * u) +
            f(f(s3 - f(2 * s2) + s) * f(h * v)) +
            f(f(f(-2 * s3) + f(3 * s2)) * u2) +
            f(f(s3 - s2) * f(h * v2)),
        );
        const dv = f(
          f(f(f(6 * s2) - f(6 * s)) * u) +
            f(f(f(3 * s2) - f(4 * s) + 1) * f(h * v)) +
            f(f(f(-6 * s2) + f(6 * s)) * u2) +
            f(f(f(3 * s2) - f(2 * s)) * f(h * v2)),
        );
        if (Math.abs(dv) > 1e-7) s = f(Math.max(0, Math.min(1, f(s - f(val / dv)))));
      }
      const phiSon = f(phi + f(s * h));
      const cp = f(Math.cos(phiSon));
      const sp = f(Math.sin(phiSon));
      const gokYon = birim([f(f(cp * er0) + f(sp * t00)), f(f(cp * er1) + f(sp * t01)), f(f(cp * er2) + f(sp * t02))]);
      return { son: 'gok', phi: phiSon, diskR: 0, gokYon };
    }

    if (u2 >= f(0.5) && (v2 > 0 || !iceride)) {
      const s = f(Math.max(0, Math.min(1, f(f(0.5 - u) / Math.max(1e-7, f(u2 - u))))));
      return { son: 'ufuk', phi: f(phi + f(s * h)), diskR: 0, gokYon: [0, 0, 0] };
    }

    u = u2;
    v = v2;
    phi = phi2;
    zOnce = zYeni;
  }

  return { son: 'ufuk', phi, diskR: 0, gokYon: [0, 0, 0] };
}
