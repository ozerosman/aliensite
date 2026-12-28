// İKİ ATOM NEDEN BİRLEŞİR (H₂⁺ kimyasal bağı):
// 1) 1s LCAO-MO (ζ sabit ve ζ serbest), kinetik T ve potansiyel V ayrımı (virial 2T + V = 0)
// 2) Silindirik (ρ, z) sıklaştırılmış ızgarada iki proton alanında tam taban durum çözümü
// 3) 2p orbitalleri için sayısal integralle σ ve π örtüşmesi
// Birimler: atom birimi (uzunluk a₀ = 52,9177 pm, enerji 1 Ha = 27,211386 eV). Saf hesap.

import { A0_PM } from './atom.ts';

export { A0_PM };
export const HARTREE_EV = 27.211386245988;
export const PROTON_ME = 1836.15267343; // m_p / m_e
export const H2_INDIRGENMIS_KUTLE = PROTON_ME * 0.5; // μ = m_p / 2 (atom biriminde)
export const ATOM_ZAMANI_FS = 0.024188843265; // ħ / E_h (femtosaniye)

/** Ölçülen bağ uzunlukları — kaynak: NIST (başka sayı eklenmez). */
export const NIST_BAG_TABLOSU = [
  { molekul: 'H₂⁺', pm: 105.7, kaynak: 'NIST' },
  { molekul: 'H₂', pm: 74.1, kaynak: 'NIST' },
] as const;

export interface LcaoSonuc {
  R: number;
  zeta: number;
  S: number;
  m: number;
  Haa: number;
  Hab: number;
  /** Bağlayıcı (+) toplam enerji E_+ (Ha). */
  EArti: number;
  /** Karşı-bağlayıcı (−) toplam enerji E_- (Ha). */
  EEksi: number;
  /** Bağlayıcı durumun kinetik T_+ ve potansiyel V_+ enerjisi (Ha). */
  TArti: number;
  VArti: number;
  /** Karşı-bağlayıcı durumun kinetik T_- ve potansiyel V_- enerjisi (Ha). */
  TEksi: number;
  VEksi: number;
  /** Bağ enerjisi D_e = (−0,5 − E_+) · 27,211386 eV. */
  bagEv: number;
}

/**
 * H₂⁺ için 1s LCAO-MO kapalı form hesabı (atom birimi).
 * p = ζR, S = e⁻ᵖ(1 + p + p²/3), m = ζ e⁻ᵖ(1 + p).
 * Kinetik ve potansiyel enerji ayrı verilir (en iyi ζ ve R'de 2T + V = 0).
 */
export function lcaoHesap(R: number, zeta = 1): LcaoSonuc {
  const r = Math.max(1e-4, R);
  const z = Math.max(0.05, zeta);
  const p = z * r;
  const ep = Math.exp(-p);
  const e2p = ep * ep;

  const S = ep * (1 + p + (p * p) / 3);
  const m = z * ep * (1 + p);

  // Kinetik matris elemanları: T_AA = ζ²/2, T_AB = -ζ²/2 · S + ζ · m
  const Taa = 0.5 * z * z;
  const Tab = -0.5 * z * z * S + z * m;

  // Elektronik potansiyel matris elemanları
  const VaaEl = -z - 1 / r + e2p * (z + 1 / r);
  const VabEl = -2 * m;

  const Haa = Taa + VaaEl;
  const Hab = Tab + VabEl;

  const TArti = (Taa + Tab) / (1 + S);
  const VArti = (VaaEl + VabEl) / (1 + S) + 1 / r;
  const EArti = TArti + VArti;

  const TEksi = (Taa - Tab) / Math.max(1e-12, 1 - S);
  const VEksi = (VaaEl - VabEl) / Math.max(1e-12, 1 - S) + 1 / r;
  const EEksi = TEksi + VEksi;

  return {
    R: r,
    zeta: z,
    S,
    m,
    Haa,
    Hab,
    EArti,
    EEksi,
    TArti,
    VArti,
    TEksi,
    VEksi,
    bagEv: (-0.5 - EArti) * HARTREE_EV,
  };
}

/** Verilen R'de E_+(R, ζ)'yı en küçük yapan en iyi ζ'yı altın oran aramasıyla bulur. */
export function enIyiZeta(R: number): LcaoSonuc {
  let lo = 0.7;
  let hi = 2.0;
  const phi = (Math.sqrt(5) - 1) / 2;
  let c = hi - phi * (hi - lo);
  let d = lo + phi * (hi - lo);
  let fc = lcaoHesap(R, c).EArti;
  let fd = lcaoHesap(R, d).EArti;
  for (let i = 0; i < 55; i++) {
    if (fc < fd) {
      hi = d;
      d = c;
      fd = fc;
      c = hi - phi * (hi - lo);
      fc = lcaoHesap(R, c).EArti;
    } else {
      lo = c;
      c = d;
      fc = fd;
      d = lo + phi * (hi - lo);
      fd = lcaoHesap(R, d).EArti;
    }
  }
  return lcaoHesap(R, 0.5 * (lo + hi));
}

/** LCAO potansiyel kuyusunun dibini bulur (zetaSerbest = false ise ζ = 1 sabit). */
export function lcaoDipBul(zetaSerbest: boolean): LcaoSonuc {
  const f = (r: number) => (zetaSerbest ? enIyiZeta(r).EArti : lcaoHesap(r, 1).EArti);
  let lo = 1.2;
  let hi = 4.0;
  const phi = (Math.sqrt(5) - 1) / 2;
  let c = hi - phi * (hi - lo);
  let d = lo + phi * (hi - lo);
  let fc = f(c);
  let fd = f(d);
  for (let i = 0; i < 55; i++) {
    if (fc < fd) {
      hi = d;
      d = c;
      fd = fc;
      c = hi - phi * (hi - lo);
      fc = f(c);
    } else {
      lo = c;
      c = d;
      fc = fd;
      d = lo + phi * (hi - lo);
      fd = f(d);
    }
  }
  const rDip = 0.5 * (lo + hi);
  return zetaSerbest ? enIyiZeta(rDip) : lcaoHesap(rDip, 1);
}

/**
 * 1s LCAO dalga fonksiyonu ψ_±(ρ, z) (normalize edilmiş) ve iki ayrı atom yoğunluğu farkı.
 * Çekirdekler z = -R/2 ve z = +R/2'dedir.
 */
export function lcaoDalga(
  rho: number,
  z: number,
  R: number,
  zeta: number,
  karsiBag = false,
): { psi: number; yogunluk: number; ayrikYogunluk: number; fark: number } {
  const rA = Math.hypot(rho, z + 0.5 * R);
  const rB = Math.hypot(rho, z - 0.5 * R);
  const norm1s = Math.sqrt((zeta * zeta * zeta) / Math.PI);
  const phiA = norm1s * Math.exp(-zeta * rA);
  const phiB = norm1s * Math.exp(-zeta * rB);
  const p = zeta * R;
  const S = Math.exp(-p) * (1 + p + (p * p) / 3);
  const bol = Math.sqrt(Math.max(1e-12, 2 * (karsiBag ? 1 - S : 1 + S)));
  const psi = (karsiBag ? phiA - phiB : phiA + phiB) / bol;
  const yogunluk = psi * psi;
  // İki ayrı 1s atomunun ortalama 1-elektron yoğunluğu (toplam integral = 1)
  const norm1 = Math.sqrt(1 / Math.PI);
  const a1 = norm1 * Math.exp(-rA);
  const a2 = norm1 * Math.exp(-rB);
  const ayrikYogunluk = 0.5 * (a1 * a1 + a2 * a2);
  return { psi, yogunluk, ayrikYogunluk, fark: yogunluk - ayrikYogunluk };
}

export interface TamCozum {
  R: number;
  /** Toplam enerji E = E_el + 1/R (Ha). */
  E: number;
  /** Bağ enerjisi (−0,5 − E) · 27,211386 eV. */
  bagEv: number;
  /** Elektronik enerji E_el (Ha). */
  Eel: number;
  nRho: number;
  nZ: number;
  rho: Float64Array;
  z: Float64Array;
  /** Normalize dalga fonksiyonu ψ(i_rho * nZ + i_z), z ≥ 0 yarısında. */
  psi: Float64Array;
}

/**
 * Silindirik (ρ, z) sıklaştırılmış ızgarada iki protonun alanındaki tam taban durum (σ_g) çözümü.
 * Çekirdek tekilliği (ρ = 0, z = R/2) etrafında sinh / asinh ile ızgara sıklaştırılır;
 * hücre hacmi ağırlıklı simetrik sonlu-hacim Hamiltonyeni Jacobi önkoşullu eşlenik gradyanla
 * (Rayleigh bölümü minimizasyonu) çözülür.
 */
export function tamCozumH2Arti(R: number, nRho = 60, nZ = 84): TamCozum {
  const z0 = 0.5 * R;
  const Lrho = Math.max(12, 6 + R);
  const Lz = Math.max(14, 7 + 1.2 * R);

  // ρ yüzleri: sinh ile ρ = 0 yakınında çok sık (en küçük adım ~0,006 a₀)
  const alfa = 5.2;
  const rhoYuz = new Float64Array(nRho + 1);
  for (let i = 0; i <= nRho; i++) {
    const u = i / nRho;
    rhoYuz[i] = (Lrho * Math.sinh(alfa * u)) / Math.sinh(alfa);
  }
  const rho = new Float64Array(nRho);
  const dRho = new Float64Array(nRho);
  for (let i = 0; i < nRho; i++) {
    rho[i] = 0.5 * (rhoYuz[i] + rhoYuz[i + 1]);
    dRho[i] = rhoYuz[i + 1] - rhoYuz[i];
  }

  // z yüzleri (z ≥ 0, simetri düzlemi z = 0): z = R/2 protonunda sıklaştırılmış asinh eşlemi
  const beta = 0.1;
  const s0 = Math.asinh(-z0 / beta);
  const s1 = Math.asinh((Lz - z0) / beta);
  const zYuz = new Float64Array(nZ + 1);
  for (let j = 0; j <= nZ; j++) {
    const v = j / nZ;
    zYuz[j] = z0 + beta * Math.sinh(s0 + v * (s1 - s0));
  }
  zYuz[0] = 0;
  const z = new Float64Array(nZ);
  const dZ = new Float64Array(nZ);
  for (let j = 0; j < nZ; j++) {
    z[j] = 0.5 * (zYuz[j] + zYuz[j + 1]);
    dZ[j] = zYuz[j + 1] - zYuz[j];
  }

  const N = nRho * nZ;
  const W = new Float64Array(N); // hücre hacim ağırlığı ρ_i dρ_i dz_j
  const sqrtW = new Float64Array(N);
  const V = new Float64Array(N);
  const diag = new Float64Array(N);

  // Çekirdek yakını hücrelerde 4×4 Gauss integraliyle Coulomb tekilliği yüksek hassasiyetle ortalanır
  const g4x = [-0.8611363115940526, -0.3399810435848563, 0.3399810435848563, 0.8611363115940526];
  const g4w = [0.3478548451374538, 0.6521451548625461, 0.6521451548625461, 0.3478548451374538];
  for (let i = 0; i < nRho; i++) {
    const rM = rho[i];
    const dr = dRho[i];
    for (let j = 0; j < nZ; j++) {
      const idx = i * nZ + j;
      const w = rM * dr * dZ[j];
      W[idx] = w;
      sqrtW[idx] = Math.sqrt(w);

      const zM = z[j];
      const dz = dZ[j];
      if (rM < 0.6 && Math.abs(zM - z0) < 0.6) {
        let num = 0;
        let den = 0;
        for (let a = 0; a < 4; a++) {
          const rr = rM + 0.5 * g4x[a] * dr;
          for (let b = 0; b < 4; b++) {
            const zz = zM + 0.5 * g4x[b] * dz;
            const ww = g4w[a] * g4w[b] * rr;
            num += ww * (-1 / Math.hypot(rr, zz - z0) - 1 / Math.hypot(rr, zz + z0));
            den += ww;
          }
        }
        V[idx] = num / den;
      } else {
        V[idx] = -1 / Math.hypot(rM, zM - z0) - 1 / Math.hypot(rM, zM + z0);
      }
    }
  }

  // Bantlı simetrik LDL^T ters yineleme (bant genişliği B = nRho, düğüm sırası k = j * nRho + i)
  // H'nin kesin taban durum özdeğerine ~5 adımda 1e-13 hassasiyetle ulaşır.
  const B = nRho;
  const kA = new Float64Array(N); // (j, i) ↔ (j, i+1) → ofset +1
  const kB = new Float64Array(N); // (j, i) ↔ (j+1, i) → ofset +B
  const D = new Float64Array(N);

  for (let j = 0; j < nZ; j++) {
    for (let i = 0; i < nRho; i++) {
      const k = j * nRho + i;
      const idx = i * nZ + j;
      let dVal = V[idx];
      if (i + 1 < nRho) {
        const c = (0.5 * rhoYuz[i + 1] * dZ[j]) / (rho[i + 1] - rho[i]);
        kA[k] = -c / (sqrtW[idx] * sqrtW[(i + 1) * nZ + j]);
        dVal += c / W[idx];
      } else {
        const c = (0.5 * rhoYuz[nRho] * dZ[j]) / Math.max(1e-6, rhoYuz[nRho] - rho[i]);
        dVal += c / W[idx];
      }
      if (i > 0) {
        const c = (0.5 * rhoYuz[i] * dZ[j]) / (rho[i] - rho[i - 1]);
        dVal += c / W[idx];
      }
      if (j + 1 < nZ) {
        const c = (0.5 * rho[i] * dRho[i]) / (z[j + 1] - z[j]);
        kB[k] = -c / (sqrtW[idx] * sqrtW[i * nZ + (j + 1)]);
        dVal += c / W[idx];
      } else {
        const c = (0.5 * rho[i] * dRho[i]) / Math.max(1e-6, zYuz[nZ] - z[j]);
        dVal += c / W[idx];
      }
      if (j > 0) {
        const c = (0.5 * rho[i] * dRho[i]) / (z[j] - z[j - 1]);
        dVal += c / W[idx];
      }
      D[k] = dVal;
    }
  }
  void diag;

  // Bantlı matris (H - sigma I): alt bant L[k * (B + 1) + d], d = 0..B (d=0 köşegen)
  const lcaoTahmin = enIyiZeta(R);
  const sigma = lcaoTahmin.EArti - 1 / R - 0.12; // Taban durumdan biraz aşağı → (H - sigma I) pozitif tanımlı!
  const stride = B + 1;
  const L = new Float64Array(N * stride);
  for (let k = 0; k < N; k++) {
    L[k * stride] = D[k] - sigma;
    if (k + 1 < N && (k + 1) % nRho !== 0) L[k * stride + 1] = kA[k];
    if (k + B < N) L[k * stride + B] = kB[k];
  }

  // Bantlı LDL^T ayrışımı (L[k, 0] = D_k, L[k, d] = L_{k+d, k})
  for (let k = 0; k < N; k++) {
    const dk = L[k * stride];
    const dMax = Math.min(B, N - 1 - k);
    for (let d = 1; d <= dMax; d++) {
      const a = L[k * stride + d];
      if (a === 0) continue;
      const l = a / dk;
      const row = (k + d) * stride;
      for (let d2 = d; d2 <= dMax; d2++) {
        const b = L[k * stride + d2];
        if (b !== 0) L[row + (d2 - d)] -= l * b;
      }
      L[k * stride + d] = l;
    }
  }

  const coz = (rhs: Float64Array, out: Float64Array) => {
    out.set(rhs);
    // İleri yerine koyma: L y = rhs
    for (let k = 0; k < N; k++) {
      const yk = out[k];
      if (yk === 0) continue;
      const dMax = Math.min(B, N - 1 - k);
      const base = k * stride;
      for (let d = 1; d <= dMax; d++) out[k + d] -= L[base + d] * yk;
    }
    // Köşegen bölme
    for (let k = 0; k < N; k++) out[k] /= L[k * stride];
    // Geri yerine koyma: L^T x = y
    for (let k = N - 1; k >= 0; k--) {
      let s = out[k];
      const dMax = Math.min(B, N - 1 - k);
      const base = k * stride;
      for (let d = 1; d <= dMax; d++) s -= L[base + d] * out[k + d];
      out[k] = s;
    }
  };

  // Başlangıç vektörü: LCAO tahmini
  const x = new Float64Array(N);
  const y = new Float64Array(N);
  let n2 = 0;
  for (let j = 0; j < nZ; j++) {
    for (let i = 0; i < nRho; i++) {
      const k = j * nRho + i;
      const idx = i * nZ + j;
      const r1 = Math.hypot(rho[i], z[j] - z0);
      const r2 = Math.hypot(rho[i], z[j] + z0);
      const val = (Math.exp(-lcaoTahmin.zeta * r1) + Math.exp(-lcaoTahmin.zeta * r2)) * sqrtW[idx];
      x[k] = val;
      n2 += val * val;
    }
  }
  let invN = 1 / Math.sqrt(n2);
  for (let k = 0; k < N; k++) x[k] *= invN;

  // Ters yineleme: y = (H - sigma I)^(-1) x
  let lam = lcaoTahmin.EArti - 1 / R;
  for (let it = 0; it < 12; it++) {
    coz(x, y);
    let xy = 0;
    let yy = 0;
    for (let k = 0; k < N; k++) {
      xy += x[k] * y[k];
      yy += y[k] * y[k];
    }
    const yeniLam = sigma + xy / yy;
    const invY = 1 / Math.sqrt(yy);
    for (let k = 0; k < N; k++) x[k] = y[k] * invY;
    if (Math.abs(yeniLam - lam) < 1e-11) {
      lam = yeniLam;
      break;
    }
    lam = yeniLam;
  }

  // ψ(i * nZ + j) = x[j * nRho + i] / √(4π W)
  const psi = new Float64Array(N);
  const fNorm = 1 / Math.sqrt(4 * Math.PI);
  for (let j = 0; j < nZ; j++) {
    for (let i = 0; i < nRho; i++) {
      const idx = i * nZ + j;
      psi[idx] = (x[j * nRho + i] / sqrtW[idx]) * fNorm;
    }
  }

  const E = lam + 1 / R;
  return {
    R,
    E,
    bagEv: (-0.5 - E) * HARTREE_EV,
    Eel: lam,
    nRho,
    nZ,
    rho,
    z,
    psi,
  };
}

/** Tam silindirik çözümde E(R) dibini altın oran aramasıyla bulur. */
export function tamDipBul(nRho = 60, nZ = 84): { R: number; E: number; bagEv: number } {
  let lo = 1.75;
  let hi = 2.25;
  const phi = (Math.sqrt(5) - 1) / 2;
  let c = hi - phi * (hi - lo);
  let d = lo + phi * (hi - lo);
  let fc = tamCozumH2Arti(c, nRho, nZ).E;
  let fd = tamCozumH2Arti(d, nRho, nZ).E;
  for (let i = 0; i < 16; i++) {
    if (fc < fd) {
      hi = d;
      d = c;
      fd = fc;
      c = hi - phi * (hi - lo);
      fc = tamCozumH2Arti(c, nRho, nZ).E;
    } else {
      lo = c;
      c = d;
      fc = fd;
      d = lo + phi * (hi - lo);
      fd = tamCozumH2Arti(d, nRho, nZ).E;
    }
  }
  const rDip = 0.5 * (lo + hi);
  const son = tamCozumH2Arti(rDip, nRho, nZ);
  return { R: rDip, E: son.E, bagEv: son.bagEv };
}

/**
 * İki atomun 2p orbitalleri için σ (2p_z uç uca, pozitif loblar karşılıklı: ψ_A·(-ψ_B))
 * ve π (2p_x yan yana) örtüşme integralleri — silindirik (ρ, z) sayısal integraliyle.
 */
export function pOrbitalOrtustur(
  R: number,
  zeta = 1,
  nRho = 64,
  nZ = 96,
): { sigma: number; pi: number } {
  const Lrho = 16 / zeta;
  const Lz = 0.5 * R + 16 / zeta;
  const z0 = 0.5 * R;
  const dr = Lrho / nRho;
  const dz = (2 * Lz) / nZ;
  const c2 = Math.pow(zeta, 5) / 32; // (ζ⁵/(32π)) · π veya 2π faktörlerinden

  let sSigma = 0;
  let sPi = 0;
  for (let i = 0; i < nRho; i++) {
    const rho = (i + 0.5) * dr;
    const rho2 = rho * rho;
    for (let j = 0; j < nZ; j++) {
      const z = -Lz + (j + 0.5) * dz;
      const za = z + z0;
      const zb = z - z0;
      const ra = Math.hypot(rho, za);
      const rb = Math.hypot(rho, zb);
      const exp = Math.exp(-0.5 * zeta * (ra + rb));
      // σ: +2p_z(A) ile -2p_z(B) örtüşmesi (bağlayıcı yönelim: pozitif loblar aradaki bölgede aynı işaretli)
      sSigma += 2 * c2 * za * -zb * exp * rho * dr * dz;
      // π: 2p_x(A) ile 2p_x(B) (∫₀²π cos²φ dφ = π)
      sPi += c2 * rho2 * exp * rho * dr * dz;
    }
  }
  return { sigma: sSigma, pi: sPi };
}

/** Elektron sayısına (1–4) göre molekül bilgisi ve bağ derecesi. */
export function molekulBasamagi(elektronSayisi: number): {
  ad: string;
  bagElektron: number;
  karsiElektron: number;
  bagDerecesi: number;
} {
  const n = Math.max(1, Math.min(4, Math.round(elektronSayisi)));
  const bagElektron = Math.min(2, n);
  const karsiElektron = Math.max(0, n - 2);
  const adlar = ['', 'H₂⁺', 'H₂', 'He₂⁺', 'He₂'];
  return {
    ad: adlar[n],
    bagElektron,
    karsiElektron,
    bagDerecesi: 0.5 * (bagElektron - karsiElektron),
  };
}
