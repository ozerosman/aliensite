// DÖNÜŞÜM SAHNESİNİN KOREOGRAFİSİ VE MATEMATİĞİ (v0.36). Saf hesap: DOM yok, testte doğrudan çalışır.
//
// Perdeler: 0 ızgara ve iki taban oku · 1 döndür · 2 uzat · 3 kaydır · 4 oklara tutun (det = 0 ve ayna).
// Matris [a, b; c, d]: birinci sütun (a, c) e₁'in, ikinci sütun (b, d) e₂'nin gittiği yer.
// Her perde kendi parametresinden (açı, uzatma, kayma) yürür ve perde bitmeden aynı yoldan birim matrise döner:
// bir sonraki perde her zaman birim matristen başlar. Dönmede açı yürür, matris girdileri değil;
// girdileri karıştırsak harf dönerken küçülürdü (cos ve sin'in doğrusal ara değeri bir dönme değildir).
import { dilim, yumusak, lerp } from './zaman.ts';

export type M2 = [number, number, number, number];
export type M3 = [number, number, number, number, number, number, number, number, number];

export const BIRIM: M2 = [1, 0, 0, 1];

/** Asimetrik F: ayna ve dönmenin farkı görünsün. Köşesi başlangıç noktasında, kalemin 1 birimi kare kağıdın 5 karesi. */
export const HARF: [number, number][] = [
  [0, 0],
  [0.35, 0],
  [0.35, 0.95],
  [1.0, 0.95],
  [1.0, 1.25],
  [0.35, 1.25],
  [0.35, 1.65],
  [1.3, 1.65],
  [1.3, 2],
  [0, 2],
];

export const det2 = (m: M2) => m[0] * m[3] - m[1] * m[2];
export const uygula = (m: M2, x: number, y: number): [number, number] => [m[0] * x + m[1] * y, m[2] * x + m[3] * y];
export const donme = (aci: number): M2 => [Math.cos(aci), -Math.sin(aci), Math.sin(aci), Math.cos(aci)];

export const DONME_MAX = Math.PI / 3;
export const UZAT_X = 0.7;
export const UZAT_Y = -0.4;
export const KAYMA_MAX = 0.9;

/** Zamanda parametre: 0 → 1 (yükselir), tutar, 1 → 0 (döner). */
function git(t: number, sure: number): number {
  return yumusak(dilim(t, 0.8, 4.6)) * (1 - yumusak(dilim(t, sure - 1.7, sure - 0.3)));
}

/** Anahtar kareler [t, x, y]: bölümler arası yumuşak ara değer. */
export function yol(t: number, k: [number, number, number][]): [number, number] {
  if (t <= k[0][0]) return [k[0][1], k[0][2]];
  for (let i = 1; i < k.length; i++) {
    if (t <= k[i][0]) {
      const u = yumusak(dilim(t, k[i - 1][0], k[i][0]));
      return [lerp(k[i - 1][1], k[i][1], u), lerp(k[i - 1][2], k[i][2], u)];
    }
  }
  const s = k[k.length - 1];
  return [s[1], s[2]];
}

/** Perde 4'te ikinci sütunun yolu: önce e₁ eğilir, sonra e₂ e₁'in doğrultusuna gelir (det = 0), sonra karşı tarafa geçer (det < 0). */
export const DEMO_E1: [number, number, number][] = [
  [0.6, 1, 0],
  [1.8, 1.1, 0.35],
];
export const DEMO_E2: [number, number, number][] = [
  [0, 0, 1],
  [2.2, 0, 1],
  [5.4, 0.55, 0.175],
  [6.6, 0.55, 0.175],
  [9.8, 0.9, -0.35],
];
export const DEMO_BITIS = 10.4;

export interface DonusumDurum {
  perde: number;
  m: M2;
  /** Okların ve izgaranın görünürlüğü. */
  oklar: number;
  /** Perde 4'te tutamaçlar: kullanıcı oklara tutunabilir. */
  tutamak: number;
  /** Perde 4'ün hikâye bölümü bitti mi (kullanıcı serbest)? */
  serbest: boolean;
}

export function donusumDurum(T: number, b: number[], sureler: number[]): DonusumDurum {
  const perde = T >= b[4] ? 4 : T >= b[3] ? 3 : T >= b[2] ? 2 : T >= b[1] ? 1 : 0;
  const t = T - b[perde];
  let m: M2 = BIRIM;
  if (perde === 1) m = donme(DONME_MAX * git(t, sureler[1]));
  else if (perde === 2) {
    const e = git(t, sureler[2]);
    m = [1 + UZAT_X * e, 0, 0, 1 + UZAT_Y * e];
  } else if (perde === 3) {
    const e = git(t, sureler[3]);
    m = [1, KAYMA_MAX * e, 0, 1];
  } else if (perde === 4) {
    const [a, c] = yol(t, DEMO_E1);
    const [bb, d] = yol(t, DEMO_E2);
    m = [a, bb, c, d];
  }
  return {
    perde,
    m,
    oklar: perde === 0 ? yumusak(dilim(T, 1.2, 2.6)) : 1,
    tutamak: perde === 4 ? yumusak(dilim(t, 0.4, 1.4)) : 0,
    serbest: perde === 4 && t >= DEMO_BITIS,
  };
}

// ---------------------------------------------------------------------------------------------
//  3 × 3: determinant ve tekil değerler (küre → elipsoit yarı eksenleri)
// ---------------------------------------------------------------------------------------------

export const det3 = (m: M3) =>
  m[0] * (m[4] * m[8] - m[5] * m[7]) - m[1] * (m[3] * m[8] - m[5] * m[6]) + m[2] * (m[3] * m[7] - m[4] * m[6]);

/** Simetrik 3×3'ün özdeğerleri (Jacobi dönmeleri): küçük ve kararlı. */
export function ozdegerSim3(s: M3): [number, number, number] {
  const a = [
    [s[0], s[1], s[2]],
    [s[3], s[4], s[5]],
    [s[6], s[7], s[8]],
  ];
  for (let tur = 0; tur < 60; tur++) {
    let p = 0;
    let q = 1;
    let en = Math.abs(a[0][1]);
    for (const [i, j] of [
      [0, 2],
      [1, 2],
    ] as const) {
      if (Math.abs(a[i][j]) > en) {
        en = Math.abs(a[i][j]);
        p = i;
        q = j;
      }
    }
    if (en < 1e-15) break;
    const th = 0.5 * Math.atan2(2 * a[p][q], a[q][q] - a[p][p]);
    const c = Math.cos(th);
    const sn = Math.sin(th);
    for (let k = 0; k < 3; k++) {
      const akp = a[k][p];
      const akq = a[k][q];
      a[k][p] = c * akp - sn * akq;
      a[k][q] = sn * akp + c * akq;
    }
    for (let k = 0; k < 3; k++) {
      const apk = a[p][k];
      const aqk = a[q][k];
      a[p][k] = c * apk - sn * aqk;
      a[q][k] = sn * apk + c * aqk;
    }
  }
  return [a[0][0], a[1][1], a[2][2]];
}

/** Tekil değerler σ₁ ≥ σ₂ ≥ σ₃: birim küre A ile bu yarı eksenli elipsoite gider. σ₁σ₂σ₃ = |det|. */
export function tekil3(m: M3): [number, number, number] {
  // AᵀA
  const s = new Array(9).fill(0) as number[];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) s[i * 3 + j] += m[k * 3 + i] * m[k * 3 + j];
  const l = ozdegerSim3(s as M3).map((v) => Math.sqrt(Math.max(0, v))).sort((x, y) => y - x);
  return [l[0], l[1], l[2]];
}
