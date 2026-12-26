// TEK KÜBİT HESABI (v0.48.0). Arayüzden bağımsız, testli (tests/kubit.test.ts).
//
// Birimler: zaman µs, açısal frekans rad/µs (Ω/2π = 15 MHz  ↔  Ω = 94,25 rad/µs).
// Küre: |0⟩ kuzey kutbu (z = +1, taban durum), |1⟩ güney kutbu (z = −1). Kaynaklar farklı yazabilir; burada böyle.
//
// Durum vektörü r = (x, y, z). Dönen çerçevede (sürücünün frekansıyla dönen) hareket denklemi
//   dr/dt = W × r − (x/T2, y/T2, (z − z_eq)/T1),   W = (Ω cos φ, Ω sin φ, Δ),   Δ = ω_kübit − ω_sürücü.
import { rk4 } from '../sim/ode.ts';

export type V3 = [number, number, number];

export interface Darbe {
  /** Rabi frekansı Ω (rad/µs): sürücü gücüyle orantılı */
  Om: number;
  /** sürücünün fazı φ (rad): dönme ekseninin x–y düzlemindeki yönü */
  phi: number;
  /** ayar kaçıklığı Δ = ω_kübit − ω_sürücü (rad/µs) */
  Dl: number;
}

export interface Bozulma {
  /** enerji kaybı süresi (µs) */
  T1: number;
  /** faz kaybı (yankılı) süresi (µs); T2 ≤ 2·T1 olmalı */
  T2: number;
  /** denge noktası z_eq = tanh(hf/2kT); soğukta 1'e çok yakın */
  zeq: number;
}

export const MHZ = 2 * Math.PI; // 1 MHz'lik f  →  2π rad/µs

// ------------------------------------------------------------------ Rabi, ayar kaçıklığı (kapalı form)
/** Etkin dönme hızı Ω_eff = √(Ω² + Δ²) */
export const omEtkin = (Om: number, Dl: number): number => Math.hypot(Om, Dl);

/** P(1)(t), |0⟩'dan başlayınca: (Ω²/Ω_eff²) sin²(Ω_eff t / 2) */
export function rabiP1(Om: number, Dl: number, t: number): number {
  const w2 = Om * Om + Dl * Dl;
  if (w2 === 0) return 0;
  const s = Math.sin((Math.sqrt(w2) * t) / 2);
  return ((Om * Om) / w2) * s * s;
}

/** Ayar kaçıkken ulaşılabilen en yüksek P(1) = Ω²/(Ω² + Δ²) */
export const enCokP1 = (Om: number, Dl: number): number => (Om * Om + Dl * Dl === 0 ? 0 : (Om * Om) / (Om * Om + Dl * Dl));

/** Dönme ekseninin z ekseninden sapma açısı: atan2(Ω, Δ). Δ = 0 → 90° (eksen yatay), Δ ≫ Ω → 0° */
export const eksenEgimi = (Om: number, Dl: number): number => Math.atan2(Om, Dl);

/** Verilen dönme açısı için darbe süresi: t = θ/Ω (ayar tam iken). π: yarım tur, π/2: çeyrek tur. */
export const darbeSuresi = (aci: number, Om: number): number => aci / Om;

/** Dönme ekseni (birim vektör) */
export function eksen(p: Darbe): V3 {
  const n = omEtkin(p.Om, p.Dl) || 1;
  return [(p.Om * Math.cos(p.phi)) / n, (p.Om * Math.sin(p.phi)) / n, p.Dl / n];
}

// ------------------------------------------------------------------ Bloch denklemi
export function blochTurev(p: Darbe, g: Bozulma) {
  const wx = p.Om * Math.cos(p.phi), wy = p.Om * Math.sin(p.phi), wz = p.Dl;
  return (_t: number, r: number[]): number[] => [
    wy * r[2] - wz * r[1] - r[0] / g.T2,
    wz * r[0] - wx * r[2] - r[1] / g.T2,
    wx * r[1] - wy * r[0] - (r[2] - g.zeq) / g.T1,
  ];
}

const KAYIPSIZ: Bozulma = { T1: Infinity, T2: Infinity, zeq: 1 };

/** dt kadar ilerle (RK4). Adım, en hızlı dönmenin ~0,02 radyanına bölünür. */
export function ilerle(r: V3, p: Darbe, g: Bozulma, dt: number): V3 {
  if (dt <= 0) return [...r] as V3;
  const hiz = Math.max(omEtkin(p.Om, p.Dl), 1 / g.T2, 1 / g.T1, 1e-9);
  const n = Math.max(4, Math.ceil((dt * hiz) / 0.02));
  const f = blochTurev(p, g);
  let y: number[] = [...r];
  for (let k = 0; k < n; k++) y = rk4(f, 0, y, dt / n);
  return [y[0], y[1], y[2]];
}

export const kayipsiz = (): Bozulma => ({ ...KAYIPSIZ });

/** Birim vektörü u ekseni etrafında aci kadar döndürür (Rodrigues). Kayıpsız dönüşün kapalı çözümü. */
export function dondur(r: V3, u: V3, aci: number): V3 {
  const c = Math.cos(aci), s = Math.sin(aci), d = u[0] * r[0] + u[1] * r[1] + u[2] * r[2];
  const cx: V3 = [u[1] * r[2] - u[2] * r[1], u[2] * r[0] - u[0] * r[2], u[0] * r[1] - u[1] * r[0]];
  return [r[0] * c + cx[0] * s + u[0] * d * (1 - c), r[1] * c + cx[1] * s + u[1] * d * (1 - c), r[2] * c + cx[2] * s + u[2] * d * (1 - c)];
}

// ------------------------------------------------------------------ DÖNEN ÇERÇEVE
/**
 * Dışarıdan (laboratuvar çerçevesinden) bakınca ok, çerçevenin hızı ω_sürücü ile z ekseni etrafında döner.
 * Çerçeveyle birlikte dönen gözlemci bunu görmez: ona yalnız Δ = ω_kübit − ω_sürücü kadar kayma kalır.
 * Bu fonksiyon, dönen çerçevedeki r'yi laboratuvar çerçevesindeki r'ye çevirir: z etrafında ω_sürücü·t kadar döndürür.
 */
export const laboratuvarVektoru = (r: V3, wSurucu: number, t: number): V3 => dondur(r, [0, 0, 1], wSurucu * t);

/** Dönüş yavaşlatma oranı: gerçek frekans / ekrandaki dönüş frekansı. */
export const yavaslatma = (fGercekHz: number, fEkranHz: number): number => fGercekHz / fEkranHz;

// ------------------------------------------------------------------ T1 ve T2 (kapalı çözümler)
export const T2Siniri = (T1: number): number => 2 * T1;
export const T2Gecerli = (T1: number, T2: number): boolean => T2 > 0 && T2 <= 2 * T1 * (1 + 1e-12);
/** T2'yi sınır içine çeker */
export const T2Kis = (T1: number, T2: number): number => Math.min(T2, 2 * T1);
/** Saf faz kaybı süresi: 1/Tφ = 1/T2 − 1/(2·T1). T2 = 2·T1 ise sonsuz. */
export function Tphi(T1: number, T2: number): number {
  const k = 1 / T2 - 1 / (2 * T1);
  return k <= 1e-15 ? Infinity : 1 / k;
}
export const z_T1 = (z0: number, zeq: number, T1: number, t: number): number => zeq + (z0 - zeq) * Math.exp(-t / T1);
export const xy_T2 = (a0: number, T2: number, t: number): number => a0 * Math.exp(-t / T2);

/** Bozulan topun elipsoidi: yatay yarı çap e^(−t/T2), düşey yarı çap e^(−t/T1), merkez kuzeye 1 − e^(−t/T1) · (1 − z_eq)... z_eq = 1 için kayma */
export function elipsoit(g: Bozulma, t: number): { yatay: number; dusey: number; merkezZ: number } {
  const e1 = Math.exp(-t / g.T1);
  return { yatay: Math.exp(-t / g.T2), dusey: e1, merkezZ: g.zeq * (1 - e1) };
}

// ------------------------------------------------------------------ YAVAŞ GÜRÜLTÜ VE YANKI
/** Standart normal dağılımın ters birikimli fonksiyonu (Acklam yaklaşımı, hata < 1,2e-9). */
export function normalTers(p: number): number {
  const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.38357751867269e2, -3.066479806614716e1, 2.506628277459239];
  const b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1];
  const c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416];
  const pl = 0.02425;
  if (p < pl) { const q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  if (p > 1 - pl) { const q = Math.sqrt(-2 * Math.log(1 - p)); return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  const q = p - 0.5, r = q * q;
  return ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}

/** N tane kuantil düğümü: (k + ½)/N noktalarının normal dağılımdaki karşılığı. Rastgelelik yok, sonuç tekrarlanır. */
export const gaussDugumleri = (N: number): number[] => Array.from({ length: N }, (_, k) => normalTers((k + 0.5) / N));

/** Ramsey zarfı: yavaş gürültü (σ) ve Markov faz kaybı (T2) birlikte */
export const ramseyZarfi = (sigma: number, T2: number, t: number): number => Math.exp(-0.5 * sigma * sigma * t * t) * Math.exp(-t / T2);
/** Hahn yankısı: π darbesi statik kısmı geri getirir, geriye yalnız e^(−2τ/T2) kalır */
export const yankiZarfi = (T2: number, tau: number): number => Math.exp(-(2 * tau) / T2);
/** Yavaş gürültünün tek başına T2* süresi: Gauss zarfı e^(−1) olur, σ T2* = √2 */
export const T2yildiz = (sigma: number): number => Math.SQRT2 / sigma;

/**
 * Topluluk: her düğüm, sabit bir ek ayar kaçıklığı δ_k = σ·z_k taşır (yavaş gürültü: bir deney süresince değişmez).
 * Ortalama vektör, düğümlerin ortalamasıdır. Ok kısalırsa durum karışıktır: ayrı ayrı uzun oklar, ortalaması kısa.
 */
export interface Topluluk { r: V3[]; delta: number[] }
export function toplulukKur(N: number, sigma: number, r0: V3 = [0, 0, 1]): Topluluk {
  const z = N === 1 ? [0] : gaussDugumleri(N);
  return { r: z.map(() => [...r0] as V3), delta: z.map((u) => sigma * u) };
}
export function toplulukIlerle(T: Topluluk, p: Darbe, g: Bozulma, dt: number): void {
  for (let k = 0; k < T.r.length; k++) T.r[k] = ilerle(T.r[k], { ...p, Dl: p.Dl + T.delta[k] }, g, dt);
}
export function ortalama(T: Topluluk): V3 {
  const n = T.r.length;
  return [T.r.reduce((s, v) => s + v[0], 0) / n, T.r.reduce((s, v) => s + v[1], 0) / n, T.r.reduce((s, v) => s + v[2], 0) / n];
}
/** Ölçüm sonrası: her düğüm aynı kutba iner */
export function toplulukDusur(T: Topluluk, kutup: 1 | -1): void { T.r = T.r.map(() => [0, 0, kutup] as V3); }

// ------------------------------------------------------------------ ÖLÇÜM
/** Okuma yalnız z'yi ölçer: P(0) = (1 + z)/2 (|0⟩ kuzeyde) */
export const olasilik0 = (z: number): number => Math.min(1, Math.max(0, (1 + z) / 2));
/** x ya da y'yi görmek için önce küre döndürülür; bu, o bileşenin P(0)'ını doğrudan verir */
export const olasilik0Eksen = (r: V3, e: 0 | 1 | 2): number => olasilik0(r[e]);
/** Sonuç dağılımının standart hatası √(p(1−p)/N) */
export const standartHata = (p: number, N: number): number => Math.sqrt((p * (1 - p)) / N);
/** Tohumlu rastgele sayı üreteci (testler ve tekrarlanabilir sahne için) */
export function mulberry32(tohum: number): () => number {
  let a = tohum >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** N ölçümde 0 çıkanların sayısı */
export function ornekle0(p0: number, N: number, rng: () => number): number {
  let n = 0;
  for (let k = 0; k < N; k++) if (rng() < p0) n++;
  return n;
}
/** Tek bir ölçüm: 0 ya da 1 */
export const tekOlcum = (p0: number, rng: () => number): 0 | 1 => (rng() < p0 ? 0 : 1);

/** Dört tekrar sayısı yan yana: her N için bulunan P(0) ve ±1σ kuramsal çubuk */
export const TEKRARLAR = [1, 10, 100, 1000] as const;
export function tekrarSonuclari(p0: number, rng: () => number): { N: number; n0: number; oran: number; hata: number }[] {
  return TEKRARLAR.map((N) => { const n0 = ornekle0(p0, N, rng); return { N, n0, oran: n0 / N, hata: standartHata(p0, N) }; });
}

// ------------------------------------------------------------------ SICAKLIK
export const H = 6.62607015e-34, KB = 1.380649e-23;
/** hf/kT, f GHz, T kelvin */
export const hfKT = (fGHz: number, T: number): number => (H * fGHz * 1e9) / (KB * T);
/** Denge noktası z_eq = tanh(hf/2kT): |0⟩'ın payı p0 = 1/(1+e^(−x)), z = p0 − p1 */
export const zDenge = (fGHz: number, T: number): number => Math.tanh(hfKT(fGHz, T) / 2);
/** |1⟩'in termal payı */
export const p1Termal = (fGHz: number, T: number): number => 1 / (1 + Math.exp(hfKT(fGHz, T)));
/** hf/k (kelvin): kübitin "sıcaklık eşdeğeri" */
export const hfPerK = (fGHz: number): number => (H * fGHz * 1e9) / KB;
/** Aynı kübiti etkin sıcaklığı T_etkin olan bir ortamdaki p1'inden okuyup T_etkin'i bulur */
export const etkinSicaklik = (fGHz: number, p1: number): number => hfPerK(fGHz) / Math.log((1 - p1) / p1);
