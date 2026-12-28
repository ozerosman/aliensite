// Tam yük dengesiyle asit-baz titrasyonu ve tampon çözelti hesabı.
// Kabul: 25 °C, K_w = 10⁻¹⁴, etkinlik katsayısı 1 (yaklaşık formül kullanılmaz).

export const KW = 1e-14;

export type AsitId = 'hcl' | 'asetik' | 'fosforik';
export type GostergeId = 'fenolftalein' | 'metil-oranj' | 'bromtimol';

export interface AsitTanim {
  id: AsitId;
  ad: string;
  /** Basamaklı ayrışma sabitleri [K_1, K_2, ...] */
  K: readonly number[];
  /** Tür etiketleri (H_n A'dan A^(n-)'ye) */
  turler: readonly string[];
  /** Grafik için önerilen en büyük baz hacmi (mL, 25 mL 0,1 M asit için) */
  maksHacim: number;
}

export const ASITLER: Record<AsitId, AsitTanim> = {
  hcl: {
    id: 'hcl',
    ad: 'HCl (kuvvetli)',
    K: [1e6],
    turler: ['HCl', 'Cl⁻'],
    maksHacim: 50,
  },
  asetik: {
    id: 'asetik',
    ad: 'Asetik asit (zayıf)',
    K: [1.75e-5],
    turler: ['HA', 'A⁻'],
    maksHacim: 50,
  },
  fosforik: {
    id: 'fosforik',
    ad: 'Fosforik asit (3 protonlu)',
    K: [7.1e-3, 6.3e-8, 4.5e-13],
    turler: ['H₃PO₄', 'H₂PO₄⁻', 'HPO₄²⁻', 'PO₄³⁻'],
    maksHacim: 80,
  },
};

export interface RgbRenk {
  r: number;
  g: number;
  b: number;
  /** 0..1 arası saydamlık (renksiz sıvı için düşük olabilir) */
  a: number;
}

export interface GostergeTanim {
  id: GostergeId;
  ad: string;
  pK: number;
  asitRengi: RgbRenk;
  bazRengi: RgbRenk;
  aciklama: string;
}

export const GOSTERGELER: Record<GostergeId, GostergeTanim> = {
  fenolftalein: {
    id: 'fenolftalein',
    ad: 'Fenolftalein',
    pK: 9.4,
    asitRengi: { r: 215, g: 232, b: 248, a: 0.25 },
    bazRengi: { r: 236, g: 72, b: 153, a: 0.88 },
    aciklama: 'renksiz → pembe (pK 9,4)',
  },
  'metil-oranj': {
    id: 'metil-oranj',
    ad: 'Metil oranj',
    pK: 3.5,
    asitRengi: { r: 235, g: 68, b: 68, a: 0.85 },
    bazRengi: { r: 246, g: 204, b: 68, a: 0.82 },
    aciklama: 'kırmızı → sarı (pK 3,5)',
  },
  bromtimol: {
    id: 'bromtimol',
    ad: 'Bromtimol mavisi',
    pK: 7.1,
    asitRengi: { r: 242, g: 212, b: 74, a: 0.82 },
    bazRengi: { r: 56, g: 152, b: 236, a: 0.86 },
    aciklama: 'sarı → mavi (pK 7,1)',
  },
};

/**
 * Verilen pH ve asit ayrışma sabitleri K = [K_1, ..., K_n] için türlerin mol kesirlerini döner:
 * [α_0 (H_n A), α_1 (H_{n-1} A⁻), ..., α_n (A^{n-})]. Toplamları 1'dir.
 */
export function paylar(pH: number, K: readonly number[]): number[] {
  const n = K.length;
  if (n === 0) return [1];
  const h = 10 ** -pH;
  const terim = new Array<number>(n + 1);
  terim[0] = 1;
  let top = 1;
  for (let j = 1; j <= n; j++) {
    terim[j] = terim[j - 1] * (K[j - 1] / h);
    top += terim[j];
  }
  const sonuc = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) {
    sonuc[j] = terim[j] / top;
  }
  return sonuc;
}

/**
 * Tam yük dengesiyle çözeltinin pH'ını bulur (pH ∈ [-1, 15] aralığında ikiye bölme):
 *   [H⁺] + [Na⁺] = [OH⁻] + C_a ∑_{j=1}^n j α_j([H⁺])
 */
export function phCoz(cAsit: number, cNa: number, K: readonly number[]): number {
  const f = (pH: number): number => {
    const h = 10 ** -pH;
    const oh = KW / h;
    let anyonYuk = 0;
    if (cAsit > 0 && K.length > 0) {
      const a = paylar(pH, K);
      for (let j = 1; j < a.length; j++) {
        anyonYuk += j * a[j];
      }
      anyonYuk *= cAsit;
    }
    return h + cNa - oh - anyonYuk;
  };

  // f(pH) kesinlikle azalandır: pH = -1'de > 0, pH = 15'te < 0
  let alt = -1;
  let ust = 15;
  for (let i = 0; i < 64; i++) {
    const orta = 0.5 * (alt + ust);
    if (f(orta) > 0) {
      alt = orta;
    } else {
      ust = orta;
    }
  }
  return 0.5 * (alt + ust);
}

/**
 * V_a mL (c_a M asit + isteğe bağlı c_tuz M Na⁺ tampon tuzu) çözeltisine
 * V_b mL (c_b M NaOH) eklendiğinde oluşan karışımın pH'ını döner.
 */
export function titrasyonPh(
  vAsitMl: number,
  cAsitM: number,
  K: readonly number[],
  vBazMl: number,
  cBazM: number,
  cTuzNaM = 0,
): number {
  const vTop = vAsitMl + vBazMl;
  if (vTop <= 0) return 7;
  const cA = (cAsitM * vAsitMl) / vTop;
  const cNa = (cTuzNaM * vAsitMl + cBazM * vBazMl) / vTop;
  return phCoz(cA, cNa, K);
}

/**
 * Tampon gücü β = dC_baz / d(pH) (mol / (L · pH)).
 * Tam türev: β = ln(10) · ([H⁺] + [OH⁻] + C_a · (⟨j²⟩ - ⟨j⟩²)).
 */
export function tamponGucu(cAsit: number, K: readonly number[], pH: number): number {
  const h = 10 ** -pH;
  const oh = KW / h;
  let varyans = 0;
  if (cAsit > 0 && K.length > 0) {
    const a = paylar(pH, K);
    let ort = 0;
    let ort2 = 0;
    for (let j = 1; j < a.length; j++) {
      ort += j * a[j];
      ort2 += j * j * a[j];
    }
    varyans = cAsit * Math.max(0, ort2 - ort * ort);
  }
  return Math.LN10 * (h + oh + varyans);
}

/**
 * Gösterge rengi: baz biçiminin oranı f = 1 / (1 + 10^(pK - pH)) ile doğrusal karışım.
 */
export function gosterge(pH: number, pK: number, asitRengi: RgbRenk, bazRengi: RgbRenk): RgbRenk {
  const f = 1 / (1 + 10 ** (pK - pH));
  return {
    r: Math.round(asitRengi.r * (1 - f) + bazRengi.r * f),
    g: Math.round(asitRengi.g * (1 - f) + bazRengi.g * f),
    b: Math.round(asitRengi.b * (1 - f) + bazRengi.b * f),
    a: asitRengi.a * (1 - f) + bazRengi.a * f,
  };
}
