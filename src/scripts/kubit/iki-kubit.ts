// İki kübit kuantum hesabı: |00⟩, |01⟩, |10⟩, |11⟩ (soldaki 1. kübit).
// Kapılar, indirgenmiş Bloch vektörü, dolanıklık (concurrence), korelasyon, CHSH ve tohumlu ölçüm.

export type KubitNo = 1 | 2;
export type V3 = [number, number, number];

/** İki kübitlik saf durum: 4 karmaşık genlik (0:|00⟩, 1:|01⟩, 2:|10⟩, 3:|11⟩). */
export interface IkiKubitDurum {
  readonly re: [number, number, number, number];
  readonly im: [number, number, number, number];
}

export type TekKapiTur = 'X' | 'Y' | 'Z' | 'H' | 'S' | 'T' | 'Rx' | 'Ry' | 'Rz';
export type CiftKapiTur = 'CNOT12' | 'CNOT21' | 'CZ' | 'SWAP';
export type KapiTur = TekKapiTur | CiftKapiTur;

export interface DevreAdimi {
  tur: KapiTur;
  /** Tek kübit kapıları için hedef (1 veya 2); çift kapılarda görmezden gelinir. */
  kubit: KubitNo;
  /** Rx, Ry, Rz için radyan cinsinden dönme açısı. */
  aci?: number;
}

export const DER_RAD = Math.PI / 180;
const SQRT1_2 = Math.SQRT1_2;

/** Başlangıç durumu |00⟩. */
export function sifirDurum(): IkiKubitDurum {
  return { re: [1, 0, 0, 0], im: [0, 0, 0, 0] };
}

/** Durumun norm karesi ∑|c_i|². */
export function normKare(d: IkiKubitDurum): number {
  let s = 0;
  for (let i = 0; i < 4; i++) s += d.re[i] * d.re[i] + d.im[i] * d.im[i];
  return s;
}

/** 2×2 karmaşık matrisi seçili kübite uygular (u = [u00r,u00i, u01r,u01i, u10r,u10i, u11r,u11i]). */
function tekMatrisUygula(
  d: IkiKubitDurum,
  kubit: KubitNo,
  u00r: number,
  u00i: number,
  u01r: number,
  u01i: number,
  u10r: number,
  u10i: number,
  u11r: number,
  u11i: number,
): IkiKubitDurum {
  const re: [number, number, number, number] = [0, 0, 0, 0];
  const im: [number, number, number, number] = [0, 0, 0, 0];
  // kubit=1 → çiftler (0,2) ve (1,3); kubit=2 → çiftler (0,1) ve (2,3)
  const ciftler: ReadonlyArray<[number, number]> =
    kubit === 1
      ? [
          [0, 2],
          [1, 3],
        ]
      : [
          [0, 1],
          [2, 3],
        ];
  for (let k = 0; k < 2; k++) {
    const i0 = ciftler[k][0];
    const i1 = ciftler[k][1];
    const a0r = d.re[i0];
    const a0i = d.im[i0];
    const a1r = d.re[i1];
    const a1i = d.im[i1];
    re[i0] = u00r * a0r - u00i * a0i + (u01r * a1r - u01i * a1i);
    im[i0] = u00r * a0i + u00i * a0r + (u01r * a1i + u01i * a1r);
    re[i1] = u10r * a0r - u10i * a0i + (u11r * a1r - u11i * a1i);
    im[i1] = u10r * a0i + u10i * a0r + (u11r * a1i + u11i * a1r);
  }
  return { re, im };
}

/** Bir kapıyı iki kübitlik duruma uygular. */
export function kapiUygula(d: IkiKubitDurum, adim: DevreAdimi): IkiKubitDurum {
  const k = adim.kubit;
  switch (adim.tur) {
    case 'X':
      return tekMatrisUygula(d, k, 0, 0, 1, 0, 1, 0, 0, 0);
    case 'Y':
      return tekMatrisUygula(d, k, 0, 0, 0, -1, 0, 1, 0, 0);
    case 'Z':
      return tekMatrisUygula(d, k, 1, 0, 0, 0, 0, 0, -1, 0);
    case 'H':
      return tekMatrisUygula(d, k, SQRT1_2, 0, SQRT1_2, 0, SQRT1_2, 0, -SQRT1_2, 0);
    case 'S':
      return tekMatrisUygula(d, k, 1, 0, 0, 0, 0, 0, 0, 1);
    case 'T':
      return tekMatrisUygula(d, k, 1, 0, 0, 0, 0, 0, SQRT1_2, SQRT1_2);
    case 'Rx': {
      const yari = (adim.aci ?? Math.PI / 2) * 0.5;
      const c = Math.cos(yari);
      const s = Math.sin(yari);
      return tekMatrisUygula(d, k, c, 0, 0, -s, 0, -s, c, 0);
    }
    case 'Ry': {
      const yari = (adim.aci ?? Math.PI / 2) * 0.5;
      const c = Math.cos(yari);
      const s = Math.sin(yari);
      return tekMatrisUygula(d, k, c, 0, -s, 0, s, 0, c, 0);
    }
    case 'Rz': {
      const yari = (adim.aci ?? Math.PI / 2) * 0.5;
      const c = Math.cos(yari);
      const s = Math.sin(yari);
      return tekMatrisUygula(d, k, c, -s, 0, 0, 0, 0, c, s);
    }
    case 'CNOT12':
      return {
        re: [d.re[0], d.re[1], d.re[3], d.re[2]],
        im: [d.im[0], d.im[1], d.im[3], d.im[2]],
      };
    case 'CNOT21':
      return {
        re: [d.re[0], d.re[3], d.re[2], d.re[1]],
        im: [d.im[0], d.im[3], d.im[2], d.im[1]],
      };
    case 'CZ':
      return {
        re: [d.re[0], d.re[1], d.re[2], -d.re[3]],
        im: [d.im[0], d.im[1], d.im[2], -d.im[3]],
      };
    case 'SWAP':
      return {
        re: [d.re[0], d.re[2], d.re[1], d.re[3]],
        im: [d.im[0], d.im[2], d.im[1], d.im[3]],
      };
  }
}

/** Devreyi baştan `sonAdim` kapıya kadar (dahil değil) uygular. */
export function devreCalistir(devre: readonly DevreAdimi[], sonAdim = devre.length): IkiKubitDurum {
  let d = sifirDurum();
  const limit = Math.max(0, Math.min(devre.length, sonAdim));
  for (let i = 0; i < limit; i++) {
    d = kapiUygula(d, devre[i]);
  }
  return d;
}

/** Öbür kübitin izi alınınca seçili kübitin indirgenmiş Bloch vektörü (x, y, z). */
export function indirgenmis(d: IkiKubitDurum, kubit: KubitNo): V3 {
  const { re, im } = d;
  if (kubit === 1) {
    // ρ^(1)_00 = |c00|² + |c01|², ρ^(1)_11 = |c10|² + |c11|²
    // ρ^(1)_01 = c00 c10* + c01 c11*
    const p00 = re[0] * re[0] + im[0] * im[0] + re[1] * re[1] + im[1] * im[1];
    const p11 = re[2] * re[2] + im[2] * im[2] + re[3] * re[3] + im[3] * im[3];
    const r01Re = re[0] * re[2] + im[0] * im[2] + re[1] * re[3] + im[1] * im[3];
    const r01Im = im[0] * re[2] - re[0] * im[2] + im[1] * re[3] - re[1] * im[3];
    return [2 * r01Re, -2 * r01Im, p00 - p11];
  }
  // ρ^(2)_00 = |c00|² + |c10|², ρ^(2)_11 = |c01|² + |c11|²
  // ρ^(2)_01 = c00 c01* + c10 c11*
  const p00 = re[0] * re[0] + im[0] * im[0] + re[2] * re[2] + im[2] * im[2];
  const p11 = re[1] * re[1] + im[1] * im[1] + re[3] * re[3] + im[3] * im[3];
  const r01Re = re[0] * re[1] + im[0] * im[1] + re[2] * re[3] + im[2] * im[3];
  const r01Im = im[0] * re[1] - re[0] * im[1] + im[2] * re[3] - re[2] * im[3];
  return [2 * r01Re, -2 * r01Im, p00 - p11];
}

/** Dolanıklık ölçüsü (concurrence): C = 2|c00 c11 − c01 c10| ∈ [0, 1]. */
export function dolaniklik(d: IkiKubitDurum): number {
  const { re, im } = d;
  // c00 * c11 − c01 * c10
  const aRe = re[0] * re[3] - im[0] * im[3] - (re[1] * re[2] - im[1] * im[2]);
  const aIm = re[0] * im[3] + im[0] * re[3] - (re[1] * im[2] + im[1] * re[2]);
  return Math.min(1, 2 * Math.hypot(aRe, aIm));
}

/** Saf iki kübit durumu için ulaşılabilecek en büyük CHSH değeri: 2√(1 + C²). */
export function enBuyukChsh(d: IkiKubitDurum): number {
  const c = dolaniklik(d);
  return 2 * Math.sqrt(1 + c * c);
}

/** z–x düzleminde z ekseninden θ radyan açılı birim vektör: (sin θ, 0, cos θ). */
export function zxVektor(thetaRad: number): V3 {
  return [Math.sin(thetaRad), 0, Math.cos(thetaRad)];
}

function birim(v: V3): V3 {
  const n = Math.hypot(v[0], v[1], v[2]);
  if (!(n > 0)) return [0, 0, 1];
  return [v[0] / n, v[1] / n, v[2] / n];
}

/** (n · σ) operatörünü seçili kübite uygular. */
function pauliUygula(d: IkiKubitDurum, kubit: KubitNo, eksen: V3): IkiKubitDurum {
  const [nx, ny, nz] = birim(eksen);
  // n·σ = [[nz, nx − i ny], [nx + i ny, −nz]]
  return tekMatrisUygula(d, kubit, nz, 0, nx, -ny, nx, ny, -nz, 0);
}

/** İki yönde ölçüm çarpımının beklenen değeri ⟨ψ| (a·σ) ⊗ (b·σ) |ψ⟩. */
export function beklenen(d: IkiKubitDurum, a: V3, b: V3): number {
  const ad = pauliUygula(d, 1, a);
  const abd = pauliUygula(ad, 2, b);
  let top = 0;
  for (let i = 0; i < 4; i++) {
    top += d.re[i] * abd.re[i] + d.im[i] * abd.im[i];
  }
  return top;
}

/** CHSH bileşimi: E(a1,b1) + E(a1,b2) + E(a2,b1) − E(a2,b2). */
export function chsh(d: IkiKubitDurum, a1: V3, a2: V3, b1: V3, b2: V3): number {
  return beklenen(d, a1, b1) + beklenen(d, a1, b2) + beklenen(d, a2, b1) - beklenen(d, a2, b2);
}

/** İki kübitin aynı eksen sonuçlarını verme olasılığı (1 + E(a,b)) / 2. */
export function uyusmaOlasiligi(d: IkiKubitDurum, a: V3, b: V3): number {
  return 0.5 * (1 + beklenen(d, a, b));
}

/** Basit, deterministik tohumlu üreteç (Mulberry32, [0, 1) aralığında). */
export function tohumluRng(tohum: number): () => number {
  let s = tohum >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface OlcumSonuc {
  /** +1 (eksen yönü) veya −1 (ters yön). */
  sonuc: 1 | -1;
  /** Çökmüş ve normalize iki kübitlik durum. */
  durum: IkiKubitDurum;
  /** Seçilen sonucun ölçüm öncesi olasılığı. */
  olasilik: number;
}

/**
 * Seçili kübiti verilen eksen boyunca ölçer, sonucu (+1 veya −1) ve çöken durumu döndürür.
 */
export function olc(
  d: IkiKubitDurum,
  kubit: KubitNo,
  eksen: V3,
  rng: () => number,
): OlcumSonuc {
  const [nx, ny, nz] = birim(eksen);
  // P_+ = (I + n·σ)/2
  const arti = tekMatrisUygula(
    d,
    kubit,
    0.5 * (1 + nz),
    0,
    0.5 * nx,
    -0.5 * ny,
    0.5 * nx,
    0.5 * ny,
    0.5 * (1 - nz),
    0,
  );
  const pArti = Math.max(0, Math.min(1, normKare(arti)));
  const u = rng();

  if (u < pArti && pArti > 1e-15) {
    const carpan = 1 / Math.sqrt(pArti);
    return {
      sonuc: 1,
      olasilik: pArti,
      durum: {
        re: [arti.re[0] * carpan, arti.re[1] * carpan, arti.re[2] * carpan, arti.re[3] * carpan],
        im: [arti.im[0] * carpan, arti.im[1] * carpan, arti.im[2] * carpan, arti.im[3] * carpan],
      },
    };
  }

  // P_- = (I − n·σ)/2
  const eksi = tekMatrisUygula(
    d,
    kubit,
    0.5 * (1 - nz),
    0,
    -0.5 * nx,
    0.5 * ny,
    -0.5 * nx,
    -0.5 * ny,
    0.5 * (1 + nz),
    0,
  );
  const pEksi = Math.max(1e-15, normKare(eksi));
  const carpan = 1 / Math.sqrt(pEksi);
  return {
    sonuc: -1,
    olasilik: 1 - pArti,
    durum: {
      re: [eksi.re[0] * carpan, eksi.re[1] * carpan, eksi.re[2] * carpan, eksi.re[3] * carpan],
      im: [eksi.im[0] * carpan, eksi.im[1] * carpan, eksi.im[2] * carpan, eksi.im[3] * carpan],
    },
  };
}

/** Hazır devreler: Bell, ayrık durum, yarım dolanık. */
export const HAZIR_DEVRELER: Record<'bell' | 'ayrik' | 'yarim', DevreAdimi[]> = {
  bell: [
    { tur: 'H', kubit: 1 },
    { tur: 'CNOT12', kubit: 1 },
  ],
  ayrik: [
    { tur: 'Ry', kubit: 1, aci: 60 * DER_RAD },
    { tur: 'Ry', kubit: 2, aci: 40 * DER_RAD },
  ],
  yarim: [
    { tur: 'Ry', kubit: 1, aci: 30 * DER_RAD },
    { tur: 'CNOT12', kubit: 1 },
  ],
};
