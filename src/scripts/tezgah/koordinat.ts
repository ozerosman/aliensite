// Koordinat sistemleri: dönüşümler, birim vektörler, ölçek çarpanları ve eğri koordinatlarda
// grad, div, curl, Laplasyen. Saf hesap: çizimle (Three.js) ilgisi yok, testlerde de çalışır.
//
// Fizik geleneği (ISO 80000-2):
//   silindirik (s, φ, z): s = z eksenine uzaklık, φ = x ekseninden xy düzleminde ölçülen açı
//   küresel   (r, θ, φ): r = merkeze uzaklık, θ = z ekseninden aşağı doğru ölçülen açı
//
// Kullanım:
//   import { donustur, birimVektorler, olcekCarpanlari } from '@/scripts/tezgah/koordinat';
//   donustur([1, 1, 1]).kuresel   // { r: 1.732…, theta: 0.955…, phi: 0.785… }
import { kismiTurev } from '../mat/sayisal.ts';

export type V3 = [number, number, number];
export type Sistem = 'kartezyen' | 'silindirik' | 'kuresel';

export const SISTEMLER: Sistem[] = ['kartezyen', 'silindirik', 'kuresel'];

/** Her sistemin koordinat adları (LaTeX) ve sırası. */
export const KOORDINAT_ADLARI: Record<Sistem, [string, string, string]> = {
  kartezyen: ['x', 'y', 'z'],
  silindirik: ['s', '\\varphi', 'z'],
  kuresel: ['r', '\\theta', '\\varphi'],
};

/** Birim vektör adları (LaTeX). */
export const BIRIM_ADLARI: Record<Sistem, [string, string, string]> = {
  kartezyen: ['\\hat x', '\\hat y', '\\hat z'],
  silindirik: ['\\hat s', '\\hat\\varphi', '\\hat z'],
  kuresel: ['\\hat r', '\\hat\\theta', '\\hat\\varphi'],
};

const IKI_PI = 2 * Math.PI;
/** Açıyı [0, 2π) aralığına getirir. */
export const aciDuzelt = (a: number) => ((a % IKI_PI) + IKI_PI) % IKI_PI;

/** Sıfıra bu kadar yakın uzaklıklar "eksenin üstünde" sayılır (açı tanımsız). */
export const TEKIL_ESIK = 1e-9;

export interface Koordinatlar {
  kartezyen: { x: number; y: number; z: number };
  silindirik: { s: number; phi: number; z: number };
  kuresel: { r: number; theta: number; phi: number };
  /** P z ekseninin üstündeyse φ tanımsız (her değer aynı noktayı verir). */
  phiTanimsiz: boolean;
  /** P merkezdeyse θ da tanımsız. */
  thetaTanimsiz: boolean;
}

/**
 * Kartezyen noktayı üç sistemde birden yazar.
 * φ için atan2(y, x) kullanılır: atan(y/x) sadece -90°..90° verir ve x < 0 olan yarıyı karıştırır.
 * Tanımsız açılar 0 yazılır (gösterimde "tanımsız" diye işaretlemek için bayraklara bak).
 */
export function donustur([x, y, z]: V3): Koordinatlar {
  const s = Math.hypot(x, y);
  const r = Math.hypot(s, z);
  const phiTanimsiz = s < TEKIL_ESIK;
  const thetaTanimsiz = r < TEKIL_ESIK;
  const phi = phiTanimsiz ? 0 : aciDuzelt(Math.atan2(y, x));
  // θ = atan2(s, z): acos(z/r)'den daha kararlı (r küçükken ve kutuplara yakınken)
  const theta = thetaTanimsiz ? 0 : Math.atan2(s, z);
  return { kartezyen: { x, y, z }, silindirik: { s, phi, z }, kuresel: { r, theta, phi }, phiTanimsiz, thetaTanimsiz };
}

/** Bir sistemin koordinatlarından kartezyen noktaya. q: o sistemin (q1, q2, q3) sırası. */
export function kartezyene(sistem: Sistem, [a, b, c]: V3): V3 {
  if (sistem === 'silindirik') return [a * Math.cos(b), a * Math.sin(b), c];
  if (sistem === 'kuresel') return [a * Math.sin(b) * Math.cos(c), a * Math.sin(b) * Math.sin(c), a * Math.cos(b)];
  return [a, b, c];
}

/** Kartezyen noktayı bir sistemin (q1, q2, q3) sırasına çevirir. */
export function sistemde(sistem: Sistem, p: V3): V3 {
  const k = donustur(p);
  if (sistem === 'silindirik') return [k.silindirik.s, k.silindirik.phi, k.silindirik.z];
  if (sistem === 'kuresel') return [k.kuresel.r, k.kuresel.theta, k.kuresel.phi];
  return [...p];
}

/**
 * Ölçek çarpanları h_i = |∂r⃗/∂q_i|: q_i'yi dq_i kadar artırınca nokta h_i dq_i kadar yol alır.
 *   kartezyen (1, 1, 1) · silindirik (1, s, 1) · küresel (1, r, r sinθ)
 * q: o sistemdeki koordinatlar.
 */
export function olcekCarpanlari(sistem: Sistem, [a, b]: V3): V3 {
  if (sistem === 'silindirik') return [1, a, 1];
  if (sistem === 'kuresel') return [1, a, a * Math.sin(b)];
  return [1, 1, 1];
}

/**
 * Birim vektörler q̂_i = (1/h_i) ∂r⃗/∂q_i, kartezyen bileşenleriyle. q: o sistemdeki koordinatlar.
 * Tekil yerde (s = 0) φ'ye bağlı vektörler yine verilen φ ile yazılır; yönleri o yerde keyfidir.
 */
export function birimVektorler(sistem: Sistem, [, b, c]: V3): [V3, V3, V3] {
  if (sistem === 'silindirik') {
    const f = b;
    return [
      [Math.cos(f), Math.sin(f), 0],
      [-Math.sin(f), Math.cos(f), 0],
      [0, 0, 1],
    ];
  }
  if (sistem === 'kuresel') {
    const t = b;
    const f = c;
    return [
      [Math.sin(t) * Math.cos(f), Math.sin(t) * Math.sin(f), Math.cos(t)],
      [Math.cos(t) * Math.cos(f), Math.cos(t) * Math.sin(f), -Math.sin(t)],
      [-Math.sin(f), Math.cos(f), 0],
    ];
  }
  return [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ];
}

/** ∂r⃗/∂q_i'yi sayısal türevle bulur (birim vektörlerin ve h'lerin tanımını doğrudan uygular; testler için). */
export function tegetVektor(sistem: Sistem, q: V3, i: number): V3 {
  return [0, 1, 2].map((k) => kismiTurev((p) => kartezyene(sistem, p as V3)[k], q, i)) as V3;
}

// ---------- Vektör yardımcıları ----------
export const nokta = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const topla = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const olcekle = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const boy = (a: V3) => Math.hypot(a[0], a[1], a[2]);

/** Kartezyen bileşenli bir vektörün bir sistemin birim vektörlerindeki bileşenleri (izdüşüm: F · q̂_i). */
export function bilesenler(sistem: Sistem, q: V3, F: V3): V3 {
  return birimVektorler(sistem, q).map((e) => nokta(F, e)) as V3;
}

/** Bir sistemdeki bileşenlerden kartezyen bileşenlere: F = Σ F_i q̂_i. */
export function kartezyenBilesen(sistem: Sistem, q: V3, Fq: V3): V3 {
  const e = birimVektorler(sistem, q);
  return topla(topla(olcekle(e[0], Fq[0]), olcekle(e[1], Fq[1])), olcekle(e[2], Fq[2]));
}

// ---------- Eğri koordinatlarda diferansiyel operatörler ----------
// Genel formüller (dik koordinatlar, h1 h2 h3 ölçek çarpanları):
//   ∇f    = Σ (1/h_i) ∂f/∂q_i q̂_i
//   ∇·F   = 1/(h1h2h3) [ ∂(h2h3F1)/∂q1 + ∂(h3h1F2)/∂q2 + ∂(h1h2F3)/∂q3 ]
//   (∇×F)_1 = 1/(h2h3) [ ∂(h3F3)/∂q2 − ∂(h2F2)/∂q3 ]  (diğerleri döngüsel)
//   ∇²f   = 1/(h1h2h3) Σ ∂/∂q_i ( h1h2h3/h_i² ∂f/∂q_i )
// Burada türevler sayısal (merkezi fark) alınır; amaç sayfadaki formülü kartezyen hesapla
// karşılaştırıp aynı sonucu verdiğini göstermek.

type Skaler = (q: V3) => number;
type Vektorel = (q: V3) => V3;
const kt = (f: Skaler, q: V3, i: number, h = 1e-5) => kismiTurev((p) => f(p as V3), q, i, h * Math.max(1, Math.abs(q[i])));

/** f: o sistemin koordinatlarında skaler alan. Sonuç: o sistemin birim vektörlerinde bileşenler. */
export function gradyanEgri(sistem: Sistem, f: Skaler, q: V3): V3 {
  const h = olcekCarpanlari(sistem, q);
  return [0, 1, 2].map((i) => kt(f, q, i) / h[i]) as V3;
}

/** F: o sistemin koordinatlarında, o sistemin bileşenleriyle vektör alanı. */
export function diverjansEgri(sistem: Sistem, F: Vektorel, q: V3): number {
  const H = (p: V3) => olcekCarpanlari(sistem, p);
  const h = H(q);
  let t = 0;
  for (let i = 0; i < 3; i++) {
    const j = (i + 1) % 3;
    const k = (i + 2) % 3;
    t += kt((p) => H(p)[j] * H(p)[k] * F(p)[i], q, i);
  }
  return t / (h[0] * h[1] * h[2]);
}

export function rotasyonelEgri(sistem: Sistem, F: Vektorel, q: V3): V3 {
  const H = (p: V3) => olcekCarpanlari(sistem, p);
  const h = H(q);
  return [0, 1, 2].map((i) => {
    const j = (i + 1) % 3;
    const k = (i + 2) % 3;
    const a = kt((p) => H(p)[k] * F(p)[k], q, j);
    const b = kt((p) => H(p)[j] * F(p)[j], q, k);
    return (a - b) / (h[j] * h[k]);
  }) as V3;
}

export function laplasyenEgri(sistem: Sistem, f: Skaler, q: V3): number {
  const H = (p: V3) => olcekCarpanlari(sistem, p);
  const h = H(q);
  let t = 0;
  for (let i = 0; i < 3; i++) {
    t += kt(
      (p) => {
        const hp = H(p);
        return ((hp[0] * hp[1] * hp[2]) / (hp[i] * hp[i])) * kt(f, p, i, 1e-4);
      },
      q,
      i,
      1e-4,
    );
  }
  return t / (h[0] * h[1] * h[2]);
}

// ---------- Açı yazımı ----------
const DERECE = 180 / Math.PI;
/** "54.7° · 0.955 rad" biçiminde. */
export function aciMetni(a: number, basamak = 1): string {
  return `${(a * DERECE).toFixed(basamak)}° · ${a.toFixed(3)} rad`;
}
