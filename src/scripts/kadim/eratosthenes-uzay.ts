// ERATOSTHENES 3B sahnesinin saf geometrisi (Three.js'siz, testli).
// İki şehir gerçek enlem ve boylamlarıyla küreye konur; sahne çerçevesi şöyle seçilir:
//   z = iki şehrin orta noktasından geçen yukarı yön, x = Syene'den İskenderiye'ye giden yön, y = z × x.
// Bu seçimle iki şehir ve Dünya'nın merkezi y = 0 düzleminde kalır: o düzlem Eratosthenes çiziminin düzlemidir.
// Güneş yönü uruk-geo.ts'in Güneşi'nden gelir; iki şehre aynı evrensel anda bakınca ışınlar paraleldir (testte denetleniyor).
import { gunesUfuk, type Cag } from './uruk-geo.ts';
import { sehir, yerelSaat } from './eratosthenes-geo.ts';

export type V3 = [number, number, number];
const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const topla = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const cikar = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const carp = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const boy = (a: V3) => Math.hypot(a[0], a[1], a[2]);
export const birim = (a: V3): V3 => carp(a, 1 / boy(a));
/** İki birim vektör arasındaki açı (derece). */
export const aciArasi = (a: V3, b: V3) => Math.acos(Math.max(-1, Math.min(1, dot(a, b)))) * DEG;

/** Sahnede Dünya'nın yarıçapı (sahne birimi). Kuyu ve çubuk 1 birim = 1 m ile çizilir; büyütme = (6 371 000 / R_SAHNE) / ölçek. */
export const R_SAHNE = 240;
export const R_GERCEK_M = 6_371_000;
/** Kuyu ve çubuğun gerçek ölçeği: 1 m = bu kadar sahne birimi. */
export const OLCEK_GERCEK = R_SAHNE / R_GERCEK_M;

function ecef(enlem: number, boylam: number): V3 {
  const f = enlem * RAD, l = boylam * RAD;
  return [Math.cos(f) * Math.cos(l), Math.cos(f) * Math.sin(l), Math.sin(f)];
}
function enu(enlem: number, boylam: number) {
  const f = enlem * RAD, l = boylam * RAD;
  const E: V3 = [-Math.sin(l), Math.cos(l), 0];
  const N: V3 = [-Math.sin(f) * Math.cos(l), -Math.sin(f) * Math.sin(l), Math.cos(f)];
  return { E, N, U: ecef(enlem, boylam) };
}

export interface YerTabani {
  /** Sahne koordinatında yerin konumu. */
  konum: V3;
  /** Yerel eksenler (sahne çerçevesinde): X ≈ sahne x'i, Z = yukarı, Y = Z × X. */
  X: V3;
  Y: V3;
  Z: V3;
  /** Yerel kuzey yönü (sahne çerçevesinde). */
  kuzey: V3;
}

export function uzayKur() {
  const sy = sehir('syene');
  const al = sehir('iskenderiye');
  const pS = ecef(sy.enlem, sy.boylam);
  const pA = ecef(al.enlem, al.boylam);
  const m = birim(topla(pS, pA));
  const c = cikar(pA, pS);
  const x = birim(cikar(c, carp(m, dot(c, m))));
  const y = cross(m, x);
  /** ECEF vektörü → sahne çerçevesi (yalnız dönüş). */
  const Q = (v: V3): V3 => [dot(x, v), dot(y, v), dot(m, v)];
  const sahneKonum = (p: V3): V3 => { const q = Q(p); return [q[0] * R_SAHNE, q[1] * R_SAHNE, q[2] * R_SAHNE - R_SAHNE]; };
  const merkez: V3 = [0, 0, -R_SAHNE];

  const taban = (s: { enlem: number; boylam: number }): YerTabani => {
    const p = ecef(s.enlem, s.boylam);
    const Z = Q(p);
    const X = birim(cikar([1, 0, 0], carp(Z, Z[0])));
    const Y = cross(Z, X);
    return { konum: sahneKonum(p), X, Y, Z, kuzey: Q(enu(s.enlem, s.boylam).N) };
  };
  const tabanSy = taban(sy);
  const tabanAl = taban(al);

  /** Güneşe doğru birim vektör (sahne çerçevesi), şehrin kendi yerel saatinden hesaplanır. */
  function gunesYonu(cag: Cag, d: number, syeneSaati: number, hangisi: 'syene' | 'iskenderiye' = 'syene'): V3 {
    const s = hangisi === 'syene' ? sy : al;
    const u = gunesUfuk(cag, d, yerelSaat(syeneSaati, s.boylam), s.enlem);
    const { E, N, U } = enu(s.enlem, s.boylam);
    const az = u.yon * RAD, yk = u.yuk * RAD;
    const v = topla(topla(carp(E, Math.sin(az) * Math.cos(yk)), carp(N, Math.cos(az) * Math.cos(yk))), carp(U, Math.sin(yk)));
    return birim(Q(v));
  }

  /** Bir yerde, sahne çerçevesindeki bir vektörün yerel (X, Y, Z) bileşenleri. */
  const yerele = (t: YerTabani, v: V3): V3 => [dot(v, t.X), dot(v, t.Y), dot(v, t.Z)];

  return {
    sy: tabanSy,
    al: tabanAl,
    merkez,
    gunesYonu,
    yerele,
    /** İki yerin Dünya'nın merkezinden görünüş açısı (derece, gerçek konumlarla). */
    merkezAci: aciArasi(pS, pA),
    /** Güneşin sahnedeki yönünün zenit uzaklığı (derece) bir yerde. */
    zenit(t: YerTabani, gunes: V3) { return aciArasi(t.Z, gunes); },
  };
}

export type Uzay = ReturnType<typeof uzayKur>;
