// Roche sınırı ve parçalanan gevşek yığın uydu simülasyonu (G = 1, gezegen R = 1, M = 1).
// Uydu 300–500 eş parçadan oluşur; öz kütleçekimi + değince sönümlü itme, leapfrog entegrasyonu.
import { mulberry32 } from '../kimya/gaz.ts';

export const R_GEZEGEN = 1;
export const M_GEZEGEN = 1;
export const RHO_GEZEGEN = (3 * M_GEZEGEN) / (4 * Math.PI * R_GEZEGEN ** 3);

export interface RocheHazir {
  id: 'saturn' | 'ay' | 'phobos';
  ad: string;
  /** Yörünge uzaklığı (gezegen yarıçapı cinsinden) */
  uzaklik: number;
  /** Gezegen/uydu yoğunluk oranı ρ_M / ρ_m */
  yogunlukOrani: number;
  not: string;
}

export const ROCHE_HAZIRLAR: readonly RocheHazir[] = [
  {
    id: 'saturn',
    ad: 'Satürn’ün ana halkası',
    uzaklik: 2.27,
    yogunlukOrani: 0.687 / 0.93,
    not: 'Dış kenar 2,27 Satürn yarıçapı (ρ_M/ρ_m = 0,687/0,93)',
  },
  {
    id: 'ay',
    ad: 'Ay bugün',
    uzaklik: 60.3,
    yogunlukOrani: 5.51 / 3.34,
    not: '60,3 Dünya yarıçapı — sınırın çok dışında (ρ_M/ρ_m = 5,51/3,34)',
  },
  {
    id: 'phobos',
    ad: 'Phobos',
    uzaklik: 2.76,
    yogunlukOrani: 3.93 / 1.86,
    not: '2,76 Mars yarıçapı — sıvı sınırın içinde (ρ_M/ρ_m = 3,93/1,86)',
  },
];

/** Katı küre Roche sınırı: d = 1,26 (ρ_M / ρ_m)^(1/3) R. */
export function katiRoche(yogunlukOrani: number, R = R_GEZEGEN): number {
  return 1.26 * Math.cbrt(Math.max(1e-6, yogunlukOrani)) * R;
}

/** Sıvı küre Roche sınırı: d = 2,44 (ρ_M / ρ_m)^(1/3) R. */
export function siviRoche(yogunlukOrani: number, R = R_GEZEGEN): number {
  return 2.44 * Math.cbrt(Math.max(1e-6, yogunlukOrani)) * R;
}

/** Gezegenden uzaklık d'de s mesafedeki gelgit ivmesi: 2 G M s / d³ (G = 1). */
export function gelgitIvmesi(d: number, s: number, M = M_GEZEGEN): number {
  if (d <= 0) return 0;
  return (2 * M * s) / (d * d * d);
}

/** Hill yarıçapı: d (m / (3 M))^(1/3). */
export function hillYaricapi(d: number, uyduKutle: number, M = M_GEZEGEN): number {
  if (d <= 0 || uyduKutle <= 0 || M <= 0) return 0;
  return d * Math.cbrt(uyduKutle / (3 * M));
}

export interface RocheAyar {
  /** Parça sayısı (300–500) */
  sayi?: number;
  /** Yörünge uzaklığı d (gezegen yarıçapı cinsinden; 0 ise gezegen yok — yalnız yığın) */
  uzaklik?: number;
  /** Gezegen/uydu yoğunluk oranı ρ_M / ρ_m */
  yogunlukOrani?: number;
  /** Başlangıç uydu yarıçapı R_m (gezegen yarıçapı cinsinden) */
  uyduYaricap?: number;
  /** Gezegen etkin mi (false: yalnız yığın kararlılık testi) */
  gezegenVar?: boolean;
  /** Değme itmesi ve sönümü açık mı (false: saf çekim enerji korunumu testi) */
  carpismaAcik?: boolean;
  /** Rastgele tohum */
  tohum?: number;
}

export interface RocheDurum {
  readonly n: number;
  readonly rParca: number;
  readonly mParca: number;
  readonly uyduKutle: number;
  readonly uyduYaricap: number;
  readonly yogunlukOrani: number;
  readonly uzaklik: number;
  readonly gezegenVar: boolean;
  readonly carpismaAcik: boolean;
  /** Yay katsayısı k / m_parca ve sönüm c / m_parca */
  readonly kBolM: number;
  readonly cBolM: number;
  /** Çarpışma süresi ve leapfrog adımı (t_coll / 20) */
  readonly carpismaSuresi: number;
  readonly dt: number;

  // 3B konum (dikey z dar katman), hız ve ivme
  readonly x: Float64Array;
  readonly y: Float64Array;
  readonly z: Float64Array;
  readonly vx: Float64Array;
  readonly vy: Float64Array;
  readonly vz: Float64Array;
  readonly ax: Float64Array;
  readonly ay: Float64Array;
  readonly az: Float64Array;
  /** 1 = yutuldu (gezegene düştü), 0 = etkin */
  readonly yutuldu: Uint8Array;
  /** Başlangıç yarısı: 1 = gezegene bakan, 0 = dışa bakan */
  readonly icYari: Uint8Array;

  zaman: number;
  ivmeHazir: boolean;
}

/** Uyduyu sıfır başlangıç bindirmeli FCC küresel gevşek yığın olarak kurar (3B konum). */
export function rocheKur(ayar: RocheAyar = {}): RocheDurum {
  const n = ayar.sayi ?? 320;
  const gezegenVar = ayar.gezegenVar ?? true;
  const uzaklik = gezegenVar ? (ayar.uzaklik ?? 2.6) : 0;
  const yogunlukOrani = Math.max(0.1, ayar.yogunlukOrani ?? 1.0);
  const uyduYaricap = ayar.uyduYaricap ?? 0.15;
  const carpismaAcik = ayar.carpismaAcik ?? true;
  const rng = mulberry32(ayar.tohum ?? 3101);

  // Birim en-yakın-komşu uzaklıklı (a = 1) gerçek FCC kafesi: (i+j+k) çift, ölçek 1/√2
  const s = Math.SQRT1_2;
  const kSinir = Math.ceil(Math.cbrt(n) * 1.1) + 2;
  const adaylar: Array<{ x: number; y: number; z: number; r2: number; tie: number }> = [];
  for (let iz = -kSinir; iz <= kSinir; iz++) {
    for (let iy = -kSinir; iy <= kSinir; iy++) {
      for (let ix = -kSinir; ix <= kSinir; ix++) {
        if (((ix + iy + iz) & 1) !== 0) continue;
        const px = ix * s;
        const py = iy * s;
        const pz = iz * s;
        adaylar.push({ x: px, y: py, z: pz, r2: px * px + py * py + pz * pz, tie: rng() });
      }
    }
  }
  adaylar.sort((a, b) => (a.r2 !== b.r2 ? a.r2 - b.r2 : a.tie - b.tie));

  let rEn = 1e-6;
  for (let i = 0; i < n; i++) {
    const r = Math.sqrt(adaylar[i].r2);
    if (r > rEn) rEn = r;
  }

  // En dış yüzey uyduYaricap'a oturur; komşu merkez arası tam 2·rParca (başlangıçta sıfır bindirme)
  const kafesAdim = uyduYaricap / (rEn + 0.5);
  const rParca = 0.5 * kafesAdim;

  // Uydu kütlesi m = (ρ_m / ρ_M) · (R_m / R)³ · M
  const uyduKutle = (M_GEZEGEN / yogunlukOrani) * (uyduYaricap / R_GEZEGEN) ** 3;
  const mParca = uyduKutle / n;

  // Hidrostatik basıncı küçük (~%2) bindirme ile taşıyan yay sabiti
  const kBolM = (5.0 * uyduKutle) / (uyduYaricap * rParca * rParca);
  // İki eş parça indirgenmiş kütlesi μ = m_p/2 → ω = √(2 k / m_p), t_coll = π / ω
  const omegaColl = Math.sqrt(2 * kBolM);
  const carpismaSuresi = Math.PI / omegaColl;
  const dt = carpismaSuresi / 20;
  // Orta sönüm (ζ ≈ 0,5): çarpışma enerjisini sönümler
  const cBolM = 0.5 * Math.sqrt(2 * kBolM);

  const x = new Float64Array(n);
  const y = new Float64Array(n);
  const z = new Float64Array(n);
  const vx = new Float64Array(n);
  const vy = new Float64Array(n);
  const vz = new Float64Array(n);
  const ax = new Float64Array(n);
  const ay = new Float64Array(n);
  const az = new Float64Array(n);
  const yutuldu = new Uint8Array(n);
  const icYari = new Uint8Array(n);

  const omegaYor = gezegenVar && uzaklik > 0 ? Math.sqrt(M_GEZEGEN / (uzaklik * uzaklik * uzaklik)) : 0;
  const vYorunge = omegaYor * uzaklik;

  for (let i = 0; i < n; i++) {
    const a = adaylar[i];
    const lx = a.x * kafesAdim;
    const ly = a.y * kafesAdim;
    const lz = a.z * kafesAdim;
    x[i] = uzaklik + lx;
    y[i] = ly;
    z[i] = lz;
    // Eşzamanlı dönen dairesel yörünge (klasik Roche kabulüyle uyumlu)
    vx[i] = -omegaYor * ly;
    vy[i] = vYorunge + omegaYor * lx;
    vz[i] = 0;
    // x < uzaklik: başlangıçta gezegene bakan yarı
    icYari[i] = lx <= 0 ? 1 : 0;
  }

  const d: RocheDurum = {
    n,
    rParca,
    mParca,
    uyduKutle,
    uyduYaricap,
    yogunlukOrani,
    uzaklik,
    gezegenVar,
    carpismaAcik,
    kBolM,
    cBolM,
    carpismaSuresi,
    dt,
    x,
    y,
    z,
    vx,
    vy,
    vz,
    ax,
    ay,
    az,
    yutuldu,
    icYari,
    zaman: 0,
    ivmeHazir: false,
  };
  ivmeleriHesapla(d);
  return d;
}

/** Bütün parçaların kütleçekim + (açıksa) sönümlü değme ivmelerini hesaplar. */
export function ivmeleriHesapla(d: RocheDurum): void {
  const { n, rParca, mParca, gezegenVar, carpismaAcik, kBolM, cBolM, x, y, z, vx, vy, vz, ax, ay, az, yutuldu } = d;
  const diam = 2 * rParca;
  const diam2 = diam * diam;
  const invDiam3 = 1 / (diam2 * diam);

  for (let i = 0; i < n; i++) {
    if (yutuldu[i]) {
      ax[i] = 0;
      ay[i] = 0;
      az[i] = 0;
      continue;
    }
    if (gezegenVar) {
      const xi = x[i];
      const yi = y[i];
      const zi = z[i];
      const r2 = xi * xi + yi * yi + zi * zi;
      if (r2 > 0) {
        const invR3 = -M_GEZEGEN / (r2 * Math.sqrt(r2));
        ax[i] = xi * invR3;
        ay[i] = yi * invR3;
        az[i] = zi * invR3;
      } else {
        ax[i] = 0;
        ay[i] = 0;
        az[i] = 0;
      }
    } else {
      ax[i] = 0;
      ay[i] = 0;
      az[i] = 0;
    }
  }

  if (!carpismaAcik) {
    // Saf korunumlu yumuşatılmış öz kütleçekimi (enerji korunumu testi)
    const eps2 = diam2;
    for (let i = 0; i < n; i++) {
      if (yutuldu[i]) continue;
      const xi = x[i];
      const yi = y[i];
      const zi = z[i];
      let axi = ax[i];
      let ayi = ay[i];
      let azi = az[i];

      for (let j = i + 1; j < n; j++) {
        if (yutuldu[j]) continue;
        const dx = x[j] - xi;
        const dy = y[j] - yi;
        const dz = z[j] - zi;
        const r2e = dx * dx + dy * dy + dz * dz + eps2;
        const fSkaler = mParca / (r2e * Math.sqrt(r2e));
        const fx = dx * fSkaler;
        const fy = dy * fSkaler;
        const fz = dz * fSkaler;
        axi += fx;
        ayi += fy;
        azi += fz;
        ax[j] -= fx;
        ay[j] -= fy;
        az[j] -= fz;
      }
      ax[i] = axi;
      ay[i] = ayi;
      az[i] = azi;
    }
    d.ivmeHazir = true;
    return;
  }

  for (let i = 0; i < n; i++) {
    if (yutuldu[i]) continue;
    const xi = x[i];
    const yi = y[i];
    const zi = z[i];
    const vxi = vx[i];
    const vyi = vy[i];
    const vzi = vz[i];
    let axi = ax[i];
    let ayi = ay[i];
    let azi = az[i];

    for (let j = i + 1; j < n; j++) {
      if (yutuldu[j]) continue;
      const dx = x[j] - xi;
      const dy = y[j] - yi;
      const dz = z[j] - zi;
      const r2 = dx * dx + dy * dy + dz * dz;

      let fSkaler: number;
      if (r2 >= diam2) {
        fSkaler = mParca / (r2 * Math.sqrt(r2));
      } else {
        const r = Math.sqrt(r2);
        fSkaler = mParca * invDiam3;
        if (r > 1e-9) {
          const bindirme = diam - r;
          const vRad = (dx * (vx[j] - vxi) + dy * (vy[j] - vyi) + dz * (vz[j] - vzi)) / r;
          const itme = Math.max(0, kBolM * bindirme - cBolM * vRad);
          fSkaler -= itme / r;
        }
      }

      const fx = dx * fSkaler;
      const fy = dy * fSkaler;
      const fz = dz * fSkaler;
      axi += fx;
      ayi += fy;
      azi += fz;
      ax[j] -= fx;
      ay[j] -= fy;
      az[j] -= fz;
    }
    ax[i] = axi;
    ay[i] = ayi;
    az[i] = azi;
  }
  d.ivmeHazir = true;
}

/** Tek leapfrog (velocity-Verlet) adımı; gezegen yüzeyini (r ≤ 1) geçen parça yutulur. */
export function rocheAdim(d: RocheDurum, dt = d.dt): void {
  if (!d.ivmeHazir) ivmeleriHesapla(d);
  const { n, gezegenVar, x, y, z, vx, vy, vz, ax, ay, az, yutuldu } = d;
  const yari = 0.5 * dt;

  for (let i = 0; i < n; i++) {
    if (yutuldu[i]) continue;
    vx[i] += yari * ax[i];
    vy[i] += yari * ay[i];
    vz[i] += yari * az[i];
    x[i] += dt * vx[i];
    y[i] += dt * vy[i];
    z[i] += dt * vz[i];

    if (gezegenVar && x[i] * x[i] + y[i] * y[i] + z[i] * z[i] <= R_GEZEGEN * R_GEZEGEN) {
      yutuldu[i] = 1;
    }
  }

  ivmeleriHesapla(d);

  for (let i = 0; i < n; i++) {
    if (yutuldu[i]) continue;
    vx[i] += yari * ax[i];
    vy[i] += yari * ay[i];
    vz[i] += yari * az[i];
  }
  d.zaman += dt;
}

/** Toplam mekanik enerji (çarpışma kapalıyken tam korunumlu yumuşatılmış potansiyel). */
export function rocheEnerji(d: RocheDurum): number {
  const { n, rParca, mParca, gezegenVar, carpismaAcik, x, y, z, vx, vy, vz, yutuldu } = d;
  const diam2 = 4 * rParca * rParca;
  let K = 0;
  let U = 0;
  for (let i = 0; i < n; i++) {
    if (yutuldu[i]) continue;
    K += 0.5 * mParca * (vx[i] * vx[i] + vy[i] * vy[i] + vz[i] * vz[i]);
    if (gezegenVar) {
      const r = Math.hypot(x[i], y[i], z[i]);
      if (r > 0) U -= (M_GEZEGEN * mParca) / r;
    }
    for (let j = i + 1; j < n; j++) {
      if (yutuldu[j]) continue;
      const r2 = (x[j] - x[i]) ** 2 + (y[j] - y[i]) ** 2 + (z[j] - z[i]) ** 2;
      const rEf = carpismaAcik ? Math.max(2 * rParca, Math.sqrt(r2)) : Math.sqrt(r2 + diam2);
      U -= (mParca * mParca) / rEf;
    }
  }
  return K + U;
}

/** Yutulmayan parçaların kütle merkezi (veya en yoğun çekirdek merkezi). */
export function uyduMerkezi(d: RocheDurum): { x: number; y: number; z: number; kalan: number } {
  const { n, x, y, z, yutuldu } = d;
  let sx = 0;
  let sy = 0;
  let sz = 0;
  let k = 0;
  for (let i = 0; i < n; i++) {
    if (yutuldu[i]) continue;
    sx += x[i];
    sy += y[i];
    sz += z[i];
    k++;
  }
  return k > 0 ? { x: sx / k, y: sy / k, z: sz / k, kalan: k } : { x: d.uzaklik, y: 0, z: 0, kalan: 0 };
}

/** Yığının kütle merkezine göre RMS yarıçapı (√⟨r²⟩). */
export function yiginYaricapi(d: RocheDurum): number {
  const c = uyduMerkezi(d);
  if (c.kalan === 0) return 0;
  const { n, x, y, z, yutuldu } = d;
  let r2Top = 0;
  for (let i = 0; i < n; i++) {
    if (yutuldu[i]) continue;
    r2Top += (x[i] - c.x) ** 2 + (y[i] - c.y) ** 2 + (z[i] - c.z) ** 2;
  }
  return Math.sqrt(r2Top / c.kalan);
}

/**
 * Yörünge referans noktasına (veya kütle merkezine) göre Hill yarıçapı içinde kalan parçaların oranı.
 */
export function hillIcindekiOran(d: RocheDurum): number {
  const rH = hillYaricapi(d.uzaklik, d.uyduKutle, M_GEZEGEN);
  const rH2 = rH * rH;
  // Gezegenin etrafında başlangıç yörünge hızıyla dönen referans uydu merkezi
  const omega = Math.sqrt(M_GEZEGEN / (d.uzaklik ** 3));
  const aci = omega * d.zaman;
  const rx = d.uzaklik * Math.cos(aci);
  const ry = d.uzaklik * Math.sin(aci);

  // Eğer uydu sağlam kaldıysa gerçek kütle merkezini, parçalandıysa dönen referansı kullan (ikisi sağlamken çakışır)
  const km = uyduMerkezi(d);
  const kmFark = Math.hypot(km.x - rx, km.y - ry);
  const cx = kmFark < rH ? km.x : rx;
  const cy = kmFark < rH ? km.y : ry;
  const cz = kmFark < rH ? km.z : 0;

  let icinde = 0;
  for (let i = 0; i < d.n; i++) {
    if (d.yutuldu[i]) continue;
    const dx = d.x[i] - cx;
    const dy = d.y[i] - cy;
    const dz = d.z[i] - cz;
    if (dx * dx + dy * dy + dz * dz <= rH2) icinde++;
  }
  return icinde / d.n;
}
