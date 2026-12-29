// EVRENİ KENDİN TARİF ET: genel Friedmann denklemi, eğrilikli uzaklıklar, ufuklar,
// (Ωm, ΩΛ) faz diyagramı sınırları ve a(t) tarihçesi (saf hesap; çizim yok).
// Düz ΛCDM sabitleri ve kaynak bilgisi kozmoloji.ts'ten alınır, yeniden yazılmaz.

import { C_KMS, GYR_S, MPC_KM, PLANCK_2018_KAYNAK } from './kozmoloji.ts';

export { PLANCK_2018_KAYNAK };

/** 1 Mpc = 3,261563777 milyon ışık yılı (C_KMS, MPC_KM, GYR_S'ten türetilmiş). */
export const MPC_PER_GLY = (C_KMS * GYR_S) / MPC_KM; // ~306.601394 Mpc = 1 Gly
export const GLY_PER_MPC = 1 / MPC_PER_GLY; // ~0.0032615638 Gly/Mpc

export interface EvrenTarifi {
  /** Hubble sabiti H_0 (km/s/Mpc). */
  H0: number;
  /** Madde yoğunluk parametresi Ω_m ≥ 0. */
  Om: number;
  /** Işınım yoğunluk parametresi Ω_r ≥ 0. */
  Or: number;
  /** Karanlık enerji yoğunluk parametresi Ω_Λ. */
  OL: number;
  /** Karanlık enerji durum denklemi w = P/ρ (kozmolojik sabit için -1). */
  w: number;
}

/** Planck 2018 ölçümünden varsayılan düz evren (H0=67,4; Ωm=0,315; Ωr=9,2e-5). */
export const VARSAYILAN_EVREN: EvrenTarifi = {
  H0: 67.4,
  Om: 0.315,
  Or: 9.2e-5,
  OL: 1 - 0.315 - 9.2e-5,
  w: -1,
};

export type EvrenKaderi = 'sonsuz' | 'coker' | 'patlamasiz' | 'yirtilma';

export interface OlcekTarihcesi {
  kader: EvrenKaderi;
  /** t (Gyr, bugün t = 0) dizisi, geçmişten geleceğe sıralı. */
  t: number[];
  /** Ölçek çarpanı a(t) dizisi. */
  a: number[];
  /** Büyük patlama varsa bugüne göre evrenin yaşı (Gyr); patlamasızsa null. */
  yasGyr: number | null;
  /** Çöküş varsa bugünden çöküşe kadar kalan süre (Gyr); yoksa null. */
  cokusGyr: number | null;
  /** Büyük yırtılma (w < -1) varsa bugünden yırtılmaya kalan süre (Gyr); yoksa null. */
  yirtilmaGyr: number | null;
  /** Çöküşte ulaşılan en büyük ölçek çarpanı a_max; yoksa null. */
  aMaks: number | null;
  /** Çöküşte dönüş noktasının bugüne göre zamanı (Gyr); yoksa null. */
  tTepeGyr: number | null;
  /** Patlamasız (sıçramalı) çözümde en küçük ölçek çarpanı a_min; yoksa null. */
  aMin: number | null;
}

export const omegaK = (e: EvrenTarifi): number => 1 - e.Or - e.Om - e.OL;
export const hubbleMesafeMpc = (e: EvrenTarifi): number => C_KMS / e.H0;
export const hubbleSureGyr = (e: EvrenTarifi): number => MPC_KM / e.H0 / GYR_S;

/** E²(a) = Ωr a⁻⁴ + Ωm a⁻³ + Ωk a⁻² + ΩΛ a⁻³(1+w). */
export function E2(a: number, e: EvrenTarifi): number {
  const Ok = omegaK(e);
  const a2 = a * a;
  return e.Or / (a2 * a2) + e.Om / (a2 * a) + Ok / a2 + e.OL * Math.pow(a, -3 * (1 + e.w));
}

/** a² E²(a) = (da/dτ)², τ = H0·t. */
export function aDotKare(a: number, e: EvrenTarifi): number {
  const Ok = omegaK(e);
  return e.Or / (a * a) + e.Om / a + Ok + e.OL * Math.pow(a, -(1 + 3 * e.w));
}

/** a''(τ) = d²a / d(H0 t)². */
export function aIvme(a: number, e: EvrenTarifi): number {
  return (
    -e.Or / (a * a * a) -
    (0.5 * e.Om) / (a * a) -
    0.5 * (1 + 3 * e.w) * e.OL * Math.pow(a, -(2 + 3 * e.w))
  );
}

/** Q(a) = a² E(a) = √(Ωr + Ωm a + Ωk a² + ΩΛ a^(1-3w)). */
function Q2(a: number, e: EvrenTarifi): number {
  const Ok = omegaK(e);
  return e.Or + e.Om * a + Ok * a * a + e.OL * Math.pow(a, 1 - 3 * e.w);
}

/** 16-noktalı Gauss–Legendre (çok yüksek doğruluklu parça integrasyonu). */
const GL_X = [
  -0.9894009349916499, -0.9445750230732326, -0.8656312023878318, -0.755404408355003,
  -0.6178762444026438, -0.4580167776572274, -0.2816035507792589, -0.0950125098376374,
  0.0950125098376374, 0.2816035507792589, 0.4580167776572274, 0.6178762444026438,
  0.755404408355003, 0.8656312023878318, 0.9445750230732326, 0.9894009349916499,
];
const GL_W = [
  0.0271524594117541, 0.0622535239386479, 0.0951585116824928, 0.1246289712555339,
  0.1495959888165767, 0.1691565193950025, 0.1826034150449236, 0.1894506104550685,
  0.1894506104550685, 0.1826034150449236, 0.1691565193950025, 0.1495959888165767,
  0.1246289712555339, 0.0951585116824928, 0.0622535239386479, 0.0271524594117541,
];

function glIntegral(f: (x: number) => number, x0: number, x1: number, parca = 16): number {
  if (x1 === x0) return 0;
  let toplam = 0;
  const h = (x1 - x0) / parca;
  for (let p = 0; p < parca; p++) {
    const a = x0 + p * h;
    const b = a + h;
    const m = 0.5 * (a + b);
    const r = 0.5 * (b - a);
    let s = 0;
    for (let i = 0; i < 16; i++) s += GL_W[i] * f(m + r * GL_X[i]);
    toplam += s * r;
  }
  return toplam;
}

/**
 * a = s² dönüşümüyle ∫_{a1}^{a2} g(a) da / Q(a) integralini yüksek hassasiyetle hesaplar.
 * a → 0 bölgesindeki ışınım geçişi logaritmik düğümlerle ayrılır.
 */
function integralA(
  a1: number,
  a2: number,
  e: EvrenTarifi,
  payCarpan: (a: number) => number,
): number {
  if (a2 <= a1) return 0;
  const s1 = Math.sqrt(Math.max(0, a1));
  const s2 = Math.sqrt(Math.max(0, a2));
  const dugumler: number[] = [s1];
  for (const d of [1e-4, 1e-3, 1e-2, 0.05, 0.2, 0.5]) {
    if (d > s1 && d < s2) dugumler.push(d);
  }
  dugumler.push(s2);

  let top = 0;
  for (let k = 0; k < dugumler.length - 1; k++) {
    top += glIntegral(
      (s) => {
        const a = s * s;
        const q2 = Q2(a, e);
        if (q2 <= 0) return NaN;
        return (2 * s * payCarpan(a)) / Math.sqrt(q2);
      },
      dugumler[k],
      dugumler[k + 1],
      10,
    );
  }
  return top;
}

/** a ∈ (0, 1] arasında E²(a) sıfır oluyor mu (patlamasız / sıçramalı evren)? */
export function patlamasizMi(e: EvrenTarifi): { patlamasiz: boolean; aMin: number | null } {
  // a = 1'den aşağı tarayıp aDotKare(a) ≤ 0 olan en büyük a'yı ara
  const N = 400;
  let onceA = 1;
  let onceF = aDotKare(1, e);
  for (let i = 1; i <= N; i++) {
    // Log-doğrusal karma örnekleme (0..1)
    const u = i / N;
    const a = Math.max(1e-5, 1 - u * u);
    const f = aDotKare(a, e);
    if (f <= 0) {
      // Kökü [a, onceA] aralığında ikiye böl
      let lo = a;
      let hi = onceA;
      for (let k = 0; k < 50; k++) {
        const m = 0.5 * (lo + hi);
        if (aDotKare(m, e) > 0) hi = m;
        else lo = m;
      }
      return { patlamasiz: true, aMin: 0.5 * (lo + hi) };
    }
    onceA = a;
    onceF = f;
  }
  void onceF;
  return { patlamasiz: false, aMin: null };
}

/** Büyük patlamadan a'ya kadar geçen süre (Gyr). Patlamasızsa NaN. */
export function yasAtA(a: number, e: EvrenTarifi): number {
  if (a <= 0) return 0;
  if (a <= 1 && patlamasizMi(e).patlamasiz) return NaN;
  return hubbleSureGyr(e) * integralA(0, a, e, (x) => x);
}

/** Evrenin bugünkü yaşı (Gyr). Patlamasızsa NaN. */
export function evrenYasi(e: EvrenTarifi): number {
  return yasAtA(1, e);
}

/** Kırmızıya kayma z anında evrenin yaşı (Gyr). */
export function yasAtZ(z: number, e: EvrenTarifi): number {
  if (z < 0) return NaN;
  return yasAtA(1 / (1 + z), e);
}

/** Geri bakış zamanı (Gyr): z'de çıkan ışık bugüne kaç Gyr'de geldi. */
export function geriBakis(z: number, e: EvrenTarifi): number {
  if (z <= 0) return 0;
  const a = 1 / (1 + z);
  const p = patlamasizMi(e);
  if (p.patlamasiz && p.aMin !== null && a <= p.aMin) return NaN;
  return hubbleSureGyr(e) * integralA(a, 1, e, (x) => x);
}

/** Eş-hareketli radyal uzaklık χ(z) (Mpc). */
export function esHareketliMpc(z: number, e: EvrenTarifi): number {
  if (z <= 0) return 0;
  const a = 1 / (1 + z);
  const p = patlamasizMi(e);
  if (p.patlamasiz && p.aMin !== null && a <= p.aMin) return NaN;
  return hubbleMesafeMpc(e) * integralA(a, 1, e, () => 1);
}

/** Enine eş-hareketli uzaklık d_M(z) (Mpc) — uzay eğriliği (sin / sinh) dahil. */
export function enineUzaklikMpc(z: number, e: EvrenTarifi): number {
  const chi = esHareketliMpc(z, e);
  if (!Number.isFinite(chi)) return NaN;
  const Ok = omegaK(e);
  const Dh = hubbleMesafeMpc(e);
  if (Math.abs(Ok) < 1e-10) return chi;
  const sq = Math.sqrt(Math.abs(Ok));
  const x = (sq * chi) / Dh;
  return Ok > 0 ? (Dh / sq) * Math.sinh(x) : (Dh / sq) * Math.sin(x);
}

/** Parlaklık uzaklığı d_L(z) = (1 + z) d_M(z) (Mpc). */
export function parlaklikUzakligiMpc(z: number, e: EvrenTarifi): number {
  return (1 + z) * enineUzaklikMpc(z, e);
}

/** Açısal çap uzaklığı d_A(z) = d_M(z) / (1 + z) (Mpc). */
export function acisalUzaklikMpc(z: number, e: EvrenTarifi): number {
  return enineUzaklikMpc(z, e) / (1 + z);
}

/** Parçacık ufku (bugün, milyar ışık yılı): büyük patlamadan bugüne ışığın aldığı eş-hareketli yol. */
export function parcacikUfkuGly(e: EvrenTarifi): number {
  if (patlamasizMi(e).patlamasiz) return Infinity;
  const chiMpc = hubbleMesafeMpc(e) * integralA(0, 1, e, () => 1);
  return chiMpc * GLY_PER_MPC;
}

/** Gelecekte genişleme duruyorsa oradaki u = 1/a_maks; durmuyorsa null. Logaritmik tarar: a_maks 10⁶'ya kadar yakalanır. */
function donusU(e: EvrenTarifi): number | null {
  const Ok = omegaK(e);
  const f = (u: number) => e.Or * u ** 4 + e.Om * u ** 3 + Ok * u * u + e.OL * Math.pow(u, 3 * (1 + e.w));
  const N = 2400;
  let ust = 1;
  for (let i = 1; i <= N; i++) {
    const u = Math.pow(10, (-6 * i) / N);
    if (f(u) <= 0) {
      let lo = u;
      let hi = ust;
      for (let k = 0; k < 60; k++) {
        const m = 0.5 * (lo + hi);
        if (f(m) > 0) hi = m;
        else lo = m;
      }
      return 0.5 * (lo + hi);
    }
    ust = u;
  }
  return null;
}

/** Olay ufku (bugün, milyar ışık yılı): bugünden sonsuza/çöküşe/yırtılmaya ışığın alabileceği en fazla eş-hareketli yol. */
export function olayUfkuGly(e: EvrenTarifi): number {
  // u = 1/a dönüşümü: ∫_1^{a_son} da / (a² E(a)) = ∫_{u_son}^1 du / √(Or u⁴ + Om u³ + Ok u² + OL u^(3(1+w)))
  const Ok = omegaK(e);
  const f = (u: number) => e.Or * u ** 4 + e.Om * u ** 3 + Ok * u * u + e.OL * Math.pow(u, 3 * (1 + e.w));

  const uDonus = donusU(e);
  const coker = uDonus !== null;
  const uMin = uDonus ?? 0;

  // Sonsuza genişleyen ve ivmelenmeyen (OL ≤ 0, w ≥ -1/3) evrende olay ufku sonsuzdur
  if (!coker && (e.OL <= 0 || e.w >= -1 / 3)) {
    return Infinity;
  }

  // u = uMin'de tekillik varsa (çöküşte √(u-uMin)) veya u=0'da: s = √(u - uMin) dönüşümüyle pürüzsüzleştir
  const sMax = Math.sqrt(1 - uMin);
  const dugumler = [0, 0.02 * sMax, 0.1 * sMax, 0.35 * sMax, sMax];
  let intVal = 0;
  for (let k = 0; k < dugumler.length - 1; k++) {
    intVal += glIntegral(
      (s) => {
        const u = uMin + s * s;
        const val = f(u);
        if (val <= 0) return 0;
        return (2 * s) / Math.sqrt(val);
      },
      dugumler[k],
      dugumler[k + 1],
      12,
    );
  }
  const ileri = hubbleMesafeMpc(e) * intVal * GLY_PER_MPC;
  // Çöküş a = 1'de değil a = 0'da biter: bugünden tepeye kadarki yol iki kez, büyük patlamadan bugüne kadarki yol bir kez
  return coker ? 2 * ileri + parcacikUfkuGly(e) : ileri;
}

/** a anındaki eş-hareketli Hubble yarıçapı (milyar ışık yılı): c / (a H(a)) = D_H / (a E(a)). */
export function hubbleYaricapiGly(a: number, e: EvrenTarifi): number {
  const e2 = E2(a, e);
  if (!(e2 > 0)) return Infinity;
  return (hubbleMesafeMpc(e) / (a * Math.sqrt(e2))) * GLY_PER_MPC;
}

/** Hızlanmanın başladığı kırmızıya kayma z_acc (a''(t) = 0). Yoksa null. */
export function hizlanmaBaslangiciZ(e: EvrenTarifi): number | null {
  if (e.OL <= 0 || e.w >= -1 / 3) return null;
  // aIvme(a) = 0 kökünü log(a) üzerinde ara (a ∈ [1e-4, 1e3])
  let onceA = 1e-4;
  let onceF = aIvme(onceA, e);
  for (let i = 1; i <= 400; i++) {
    const a = 1e-4 * Math.pow(1e7, i / 400);
    const f = aIvme(a, e);
    if (onceF <= 0 && f >= 0) {
      let lo = onceA;
      let hi = a;
      for (let k = 0; k < 60; k++) {
        const m = 0.5 * (lo + hi);
        if (aIvme(m, e) < 0) lo = m;
        else hi = m;
      }
      const aAcc = 0.5 * (lo + hi);
      return 1 / aAcc - 1;
    }
    onceA = a;
    onceF = f;
  }
  return null;
}

/** Açısal çap uzaklığı d_A(z)'nin tepe yaptığı kırmızıya kayma z_tepe. */
export function acisalUzaklikTepesiZ(e: EvrenTarifi): number | null {
  // Kaba tarama z ∈ [0.1, 15], sonra altın oran araması
  let enIyiZ = -1;
  let enIyiD = -1;
  let aralik: [number, number] | null = null;
  const N = 120;
  let onceZ = 0.05;
  let onceD = acisalUzaklikMpc(onceZ, e);
  for (let i = 1; i <= N; i++) {
    const z = 0.05 * Math.pow(300, i / N);
    const d = acisalUzaklikMpc(z, e);
    if (!Number.isFinite(d)) break;
    if (d > enIyiD) {
      enIyiD = d;
      enIyiZ = z;
    } else if (onceD === enIyiD && d < onceD) {
      aralik = [Math.max(0.05, onceZ * 0.7), z];
      break;
    }
    onceZ = z;
    onceD = d;
  }
  if (!aralik || enIyiZ < 0) return null;

  let [lo, hi] = aralik;
  const phi = (Math.sqrt(5) - 1) / 2;
  let c = hi - phi * (hi - lo);
  let d = lo + phi * (hi - lo);
  let fc = acisalUzaklikMpc(c, e);
  let fd = acisalUzaklikMpc(d, e);
  for (let k = 0; k < 45; k++) {
    if (fc < fd) {
      lo = c;
      c = d;
      fc = fd;
      d = lo + phi * (hi - lo);
      fd = acisalUzaklikMpc(d, e);
    } else {
      hi = d;
      d = c;
      fd = fc;
      c = hi - phi * (hi - lo);
      fc = acisalUzaklikMpc(c, e);
    }
  }
  return 0.5 * (lo + hi);
}

/**
 * a(t) tarihçesini 2. mertebe Friedmann denklemiyle (RK4) geçmişe ve geleceğe çözer.
 * Dönüş noktaları (çöküş / sıçrama) ve büyük yırtılma (w < -1) doğrudan yakalanır.
 */
export function olcekTarihcesi(e: EvrenTarifi, tMinGyr = -20, tMaksGyr = 30): OlcekTarihcesi {
  const tH = hubbleSureGyr(e);
  const tauMin = tMinGyr / tH;
  const tauMaks = tMaksGyr / tH;

  // RK4 adımı: y = [a, da/dτ]
  const rk4 = (a: number, v: number, h: number): [number, number] => {
    const k1a = v;
    const k1v = aIvme(a, e);
    const a2 = Math.max(1e-7, a + 0.5 * h * k1a);
    const k2a = v + 0.5 * h * k1v;
    const k2v = aIvme(a2, e);
    const a3 = Math.max(1e-7, a + 0.5 * h * k2a);
    const k3a = v + 0.5 * h * k2v;
    const k3v = aIvme(a3, e);
    const a4 = Math.max(1e-7, a + h * k3a);
    const k4a = v + h * k3v;
    const k4v = aIvme(a4, e);
    return [a + (h / 6) * (k1a + 2 * k2a + 2 * k3a + k4a), v + (h / 6) * (k1v + 2 * k2v + 2 * k3v + k4v)];
  };

  // Geçmiş (τ = 0 → geriye)
  const gT: number[] = [];
  const gA: number[] = [];
  let a = 1;
  let v = 1;
  let tau = 0;
  let yasGyr: number | null = null;
  let aMin: number | null = null;
  let patlamasiz = false;

  for (let i = 0; i < 6000 && tau > tauMin; i++) {
    const h = -Math.min(0.015, Math.max(2e-4, 0.04 * a / (Math.abs(v) + 0.2)));
    const [a2, v2] = rk4(a, v, h);
    if (a2 <= 1e-4) {
      // Kalan ufak parça a → 0: Δτ ≈ a / |v|
      const kalan = e.Or > 0 ? a / Math.max(1e-6, Math.abs(v)) : (2 * a) / (3 * Math.max(1e-6, Math.abs(v)));
      const tauBB = tau - kalan;
      gT.push(tauBB * tH);
      gA.push(0);
      yasGyr = -tauBB * tH;
      break;
    }
    // Sıçrama (patlamasız): geriye giderken v artıdan eksiye geçerse (a küçülüp yeniden büyümeye başlar)
    if (v > 0 && v2 <= 0 && !patlamasiz) {
      patlamasiz = true;
      const s = v / (v - v2);
      aMin = a + s * (a2 - a);
    }
    tau += h;
    a = a2;
    v = v2;
    if (a > 12) break;
    if (i % 4 === 0 || a < 0.08) {
      gT.push(tau * tH);
      gA.push(a);
    }
  }

  // Eğer yüksek hassasiyetli yaş varsa (büyük patlama), onu kullan
  if (!patlamasiz && yasGyr !== null) {
    const kesinYas = evrenYasi(e);
    if (Number.isFinite(kesinYas)) {
      yasGyr = kesinYas;
      gT[gT.length - 1] = -kesinYas;
    }
  }

  gT.reverse();
  gA.reverse();

  // Gelecek (τ = 0 → ileri)
  const iT: number[] = [0];
  const iA: number[] = [1];
  a = 1;
  v = 1;
  tau = 0;
  let cokusGyr: number | null = null;
  let aMaks: number | null = null;
  let tTepeGyr: number | null = null;
  let yirtilmaGyr: number | null = null;

  for (let i = 0; i < 8000 && tau < tauMaks; i++) {
    const h = Math.min(0.015, Math.max(2e-4, (0.04 * a) / (Math.abs(v) + 0.2)));
    const [a2, v2] = rk4(a, v, h);

    // Dönüş noktası (çöküş başlangıcı): v artıdan eksiye geçer
    if (v > 0 && v2 <= 0) {
      const s = v / (v - v2);
      const tauTepe = tau + s * h;
      aMaks = a + 0.5 * s * h * v;
      tTepeGyr = tauTepe * tH;
      iT.push(tTepeGyr);
      iA.push(aMaks);
    }

    if (a2 <= 1e-4 && v2 < 0) {
      const kalan = e.Or > 0 ? a / Math.max(1e-6, Math.abs(v)) : (2 * a) / (3 * Math.max(1e-6, Math.abs(v)));
      const tauCok = tau + kalan;
      iT.push(tauCok * tH);
      iA.push(0);
      cokusGyr = tauCok * tH;
      break;
    }

    tau += h;
    a = a2;
    v = v2;

    if (a > 25) {
      // Büyük yırtılma (w < -1 ve ΩΛ > 0) kontrolü: sonlu kalan süre
      if (e.w < -1.0001 && e.OL > 0) {
        const kalanTau = (2 / (-3 * (1 + e.w) * Math.sqrt(e.OL))) * Math.pow(a, 1.5 * (1 + e.w));
        yirtilmaGyr = (tau + kalanTau) * tH;
      }
      iT.push(tau * tH);
      iA.push(a);
      break;
    }
    if (i % 4 === 0 || a < 0.1 || Math.abs(v) < 0.15) {
      iT.push(tau * tH);
      iA.push(a);
    }
  }

  // Büyük yırtılma tMaksGyr'den sonra da olabilir: w < -1 ve ΩΛ > 0 ise analitik kalan süreyi ekle
  if (yirtilmaGyr === null && cokusGyr === null && e.w < -1.0001 && e.OL > 0) {
    // ln a üzerinde: w, −1'e yakınken u = 1/a üzerindeki integral u → 0'da tam çıkmıyor
    const kalanTau = glIntegral((l) => 1 / Math.sqrt(E2(Math.exp(l), e)), 0, Math.log(1e4), 24);
    const kuyruk = (2 / (-3 * (1 + e.w) * Math.sqrt(e.OL))) * Math.pow(1e4, 1.5 * (1 + e.w));
    yirtilmaGyr = (kalanTau + kuyruk) * tH;
  }

  // Kader ve yaş, çizilen zaman aralığına bağlı olmasın: olay aralığın dışındaysa integralden bulunur
  if (!patlamasiz) {
    const p = patlamasizMi(e);
    if (p.patlamasiz) {
      patlamasiz = true;
      aMin = p.aMin;
    } else if (yasGyr === null) {
      yasGyr = evrenYasi(e);
    }
  }
  if (!patlamasiz && cokusGyr === null) {
    const uM = donusU(e);
    if (uM !== null && yasGyr !== null) {
      aMaks = 1 / uM;
      // u = u_M cosh²y dönüşümü dönüş noktasındaki karekök tekilliğini kaldırır
      const kalan = glIntegral(
        (y) => {
          const u = uM * Math.cosh(y) ** 2;
          const e2 = E2(1 / u, e);
          return e2 > 0 ? (2 * Math.tanh(y)) / Math.sqrt(e2) : 0;
        },
        0,
        Math.acosh(Math.sqrt(aMaks)),
        32,
      );
      tTepeGyr = kalan * tH;
      cokusGyr = yasGyr + 2 * tTepeGyr;
      yirtilmaGyr = null;
    }
  }

  const kader: EvrenKaderi = patlamasiz
    ? 'patlamasiz'
    : cokusGyr !== null
      ? 'coker'
      : yirtilmaGyr !== null
        ? 'yirtilma'
        : 'sonsuz';

  return {
    kader,
    t: [...gT, ...iT],
    a: [...gA, ...iA],
    yasGyr,
    cokusGyr,
    yirtilmaGyr,
    aMaks,
    tTepeGyr,
    aMin,
  };
}

/**
 * (Ωm, ΩΛ) faz düzleminde (w = -1, Ωr ≈ 0) tam analitik sınır eğrileri (Carroll-Press-Turner 1992):
 * - cokusSiniri(Om): bunun altındaki ΩΛ değerleri çöker, üstü sonsuza genişler.
 * - patlamasizSiniri(Om): bunun üstündeki ΩΛ değerleri büyük patlamasız (sıçramalı) çözümlerdir.
 */
export function cokusSiniriOL(Om: number): number {
  if (Om <= 1) return 0;
  const arg = Math.max(-1, Math.min(1, (1 - Om) / Om));
  const c = Math.cos((Math.acos(arg) + 4 * Math.PI) / 3);
  return 4 * Om * c * c * c;
}

export function patlamasizSiniriOL(Om: number): number {
  if (Om <= 1e-9) return 1;
  if (Om <= 0.5) {
    const ch = Math.cosh(Math.acosh((1 - Om) / Om) / 3);
    return 4 * Om * ch * ch * ch;
  }
  const arg = Math.max(-1, Math.min(1, (1 - Om) / Om));
  const c = Math.cos(Math.acos(arg) / 3);
  return 4 * Om * c * c * c;
}

/**
 * Tip Ia süpernova karşılaştırması için bugünkü (Planck 2018) değerlerden üretilmiş
 * sentetik uzaklık modülü noktaları (gerçek katalog değildir; arayüzde açıkça belirtilir).
 */
export function sentetikTipIaNoktalari(): { z: number; mu: number; hata: number }[] {
  const zler = [0.03, 0.07, 0.12, 0.2, 0.3, 0.42, 0.55, 0.7, 0.88, 1.05, 1.28];
  // Deterministik küçük saçılım (tohumlu)
  let s = 3501;
  const rast = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return (s / 0xffffffff - 0.5) * 2;
  };
  return zler.map((z) => {
    const dL = parlaklikUzakligiMpc(z, VARSAYILAN_EVREN);
    const mu = 5 * Math.log10(dL) + 25;
    const hata = 0.14 + 0.08 * z;
    return { z, mu: mu + rast() * hata * 0.65, hata };
  });
}
