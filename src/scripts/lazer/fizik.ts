// Lazer I (v0.16) · Silfvast 7. bölümün fiziği. DOM yok; testler doğrudan bunu çağırır.
//
// Gösterim: g kazanç katsayısı, σ uyarılmış salım kesiti, ΔN nüfus terslemesi, I_sat doyum şiddeti,
// L_sat doyuma ulaşma uzunluğu, d_a kazanç ortamının çapı, R₁ R₂ ayna yansımaları, a₁ a₂ ayna
// yüzeylerindeki saçılma ve soğurma kayıpları, α ortamdaki soğurma, η kırılma indisi.
//
// Kaynak: Silfvast 7. bölüm. Hocanın notlarındaki Tablo 7-1 (σ) ve Tablo 7-2 (g_th, L, m, d, η, t_s)
// buraya sayı olarak geçti; notların kendisi depoda yok.

export const H = 6.62607015e-34;
export const C = 299792458;

/** Lazerin tipik kazanç eşiği: g·L_sat ≈ 12 ± 5 (L_sat/d_a = 10 … 1000 için 7 … 17). */
export const KAZANC_HEDEF = 12;
export const KAZANC_ARALIK: [number, number] = [7, 17];

export interface LazerOn {
  id: string;
  ad: string;
  /** Kısa not: hangi tür kazanç ortamı. */
  tur: 'gaz' | 'katı hal';
  /** Dalga boyu (m), Tablo 7-1. */
  lambda: number;
  /** Kazanç ortamının kırılma indisi (gazlarda 1). */
  n: number;
  /** Merkezdeki uyarılmış salım kesiti (m²), Tablo 7-1. */
  sigma: number;
  /** Işınımsal geçiş olasılığı A_ul (s⁻¹), varsa. */
  A?: number;
  /** Üst lazer seviyesinin ömrü (s); yoksa 1/A kullanılır. */
  tauU?: number;
  /** Doğal, Doppler ve homojen çizgi genişlikleri (Hz), varsa. */
  dnuN?: number;
  dnuD?: number;
  dnuH?: number;
  /** Çizgi biçimi: Doppler (Gauss) ya da homojen (Lorentz). */
  cizgi: 'doppler' | 'lorentz';
  /** Tablo 7-2: kazanç ortamı ve kovuk. g_th (m⁻¹), L (m), m (geçiş), d (m), η_L, t_s (s). */
  amp: { gth: number; L: number; m: number; d: number; eta: number; ts: number };
}

// Notlardaki sayılar. Tablo 7-1: λ ve σ. Tablo 7-2: g_th, L, m, d, η, t_s. A ve çizgi genişlikleri
// planın "gerçek lazer ön ayarları" listesinden (He-Ne, He-Cd, Nd:YAG); Ar⁺ ve bakır buharı için yok.
export const LAZERLER: LazerOn[] = [
  {
    id: 'he-ne', ad: 'He-Ne', tur: 'gaz', lambda: 632.8e-9, n: 1, sigma: 3.0e-17,
    A: 3.4e6, dnuN: 1.4e7, dnuD: 1.5e9, cizgi: 'doppler',
    amp: { gth: 0.15, L: 0.2, m: 400, d: 0.2, eta: 1.0, ts: 2.7e-7 },
  },
  {
    id: 'ar', ad: 'Ar⁺', tur: 'gaz', lambda: 488.0e-9, n: 1, sigma: 2.5e-16, cizgi: 'doppler',
    amp: { gth: 0.5, L: 1.0, m: 24, d: 1.1, eta: 1.0, ts: 8.8e-8 },
  },
  {
    id: 'he-cd', ad: 'He-Cd', tur: 'gaz', lambda: 441.6e-9, n: 1, sigma: 9.0e-18,
    A: 1.4e6, dnuN: 4.5e7, dnuD: 1.1e9, cizgi: 'doppler',
    amp: { gth: 0.3, L: 0.5, m: 80, d: 0.6, eta: 1.0, ts: 1.6e-7 },
  },
  {
    id: 'cu', ad: 'Bakır buharı', tur: 'gaz', lambda: 510.5e-9, n: 1, sigma: 8.6e-18, cizgi: 'doppler',
    amp: { gth: 5, L: 1.0, m: 2.4, d: 1.1, eta: 1.0, ts: 8.8e-9 },
  },
  {
    id: 'nd-yag', ad: 'Nd:YAG', tur: 'katı hal', lambda: 1064.1e-9, n: 1.82, sigma: 6.5e-23,
    A: 4.3e3, dnuH: 1.2e11, cizgi: 'lorentz',
    amp: { gth: 10, L: 0.1, m: 12, d: 0.2, eta: 1.82, ts: 1.1e-8 },
  },
];

export const lazerBul = (id: string): LazerOn => LAZERLER.find((l) => l.id === id) ?? LAZERLER[0];

// ---------- Kesit, kazanç, doyum ----------

/** Homojen (Lorentz) çizgide merkez kesiti: σ = λ² A / (4π² η² Δν_H). */
export const sigmaLorentz = (lambda: number, A: number, n: number, dnuH: number) =>
  (lambda * lambda * A) / (4 * Math.PI ** 2 * n * n * dnuH);

/** Doppler (Gauss) çizgide merkez kesiti: σ = √(ln2 / 16π³) · λ² A / Δν_D. */
export const sigmaDoppler = (lambda: number, A: number, dnuD: number) =>
  Math.sqrt(Math.LN2 / (16 * Math.PI ** 3)) * (lambda * lambda * A) / dnuD;

/** Yalnız ışınımsal (doğal) genişlikte: σ = λ² / (2π η²) · A_ul / ΣA. */
export const sigmaDogal = (lambda: number, n: number, Aul: number, Atoplam: number) =>
  (lambda * lambda) / (2 * Math.PI * n * n) * (Aul / Atoplam);

/** Ön ayarın A ve çizgi genişliğinden formülle bulunan σ; veri yoksa NaN. */
export function sigmaFormul(o: LazerOn): number {
  if (o.A === undefined) return NaN;
  if (o.cizgi === 'doppler' && o.dnuD) return sigmaDoppler(o.lambda, o.A, o.dnuD);
  if (o.cizgi === 'lorentz' && o.dnuH) return sigmaLorentz(o.lambda, o.A, o.n, o.dnuH);
  return NaN;
}

/** Foton enerjisi hν (J). */
export const fotonEnerjisi = (lambda: number) => (H * C) / lambda;

/** g = σ ΔN (m⁻¹). */
export const kazanc = (sigma: number, dN: number) => sigma * dN;

/** Terslemeyi veren kazanç: ΔN = g / σ (m⁻³). */
export const tersleme = (sigma: number, g: number) => g / sigma;

/** Doyum şiddeti: I_sat = hν / (σ τ_u) (W/m²). τ_u yoksa 1/A; ikisi de yoksa NaN. */
export function isat(o: LazerOn, sigma = o.sigma): number {
  const tau = o.tauU ?? (o.A ? 1 / o.A : NaN);
  return fotonEnerjisi(o.lambda) / (sigma * tau);
}

/** Darbeli çalışmada doyum akı yoğunluğu: F_sat = hν / σ (J/m²). */
export const fsat = (lambda: number, sigma: number) => fotonEnerjisi(lambda) / sigma;

// ---------- Doyuma kadar büyüme ----------

/** Doyuma ulaşmak için gereken kazanç üssü: g L_sat = ln(16 (L_sat/d_a)²) (e^x = 16 (L_sat/d_a)²). */
export const doyumUssu = (oran: number) => Math.log(16 * oran * oran);

/** Aynı bağıntıyı ters çevirir: üs x için L_sat/d_a = √(e^x / 16). */
export const doyumOrani = (x: number) => Math.sqrt(Math.exp(x) / 16);

/**
 * Verilen g ve d_a için L_sat: x = g L ve x = ln 16 + 2 ln(x / (g d_a)). Sabit nokta yinelemesi; büyük kökü verir.
 * g d_a çok küçükse (ortam çapı kazanç uzunluğundan çok kısaysa) çözüm bulunur, aksi halde NaN.
 */
export function lsat(g: number, da: number): number {
  if (!(g > 0) || !(da > 0)) return NaN;
  let x = KAZANC_HEDEF;
  for (let i = 0; i < 200; i++) {
    const y = Math.log(16) + 2 * Math.log(x / (g * da));
    if (!Number.isFinite(y) || y <= 0) return NaN;
    if (Math.abs(y - x) < 1e-12) break;
    x = y;
  }
  return x / g;
}

/** Işının kazanç ortamından çıkarken ıraksaması (tam açı, radyan): yaklaşık d_a / L_sat. */
export const iraksama = (oran: number) => 1 / oran;

/**
 * Doyuma doğru büyüyen şiddet: dI/dz = g I / (1 + I/I_sat). Kapalı çözüm
 * ln(I/I₀) + (I − I₀)/I_sat = g z; I'yı ikiye bölmeyle (ln I üzerinde) buluruz.
 */
export function buyumeDoygun(g: number, z: number, I0: number, Isat: number): number {
  const hedef = g * z;
  const F = (u: number) => u - Math.log(I0) + (Math.exp(u) - I0) / Isat - hedef;
  let a = Math.log(I0);
  let b = Math.log(I0) + hedef + 1e-9;
  if (hedef <= 0) return I0;
  for (let i = 0; i < 200; i++) {
    const m = (a + b) / 2;
    F(m) > 0 ? (b = m) : (a = m);
    if (b - a < 1e-13) break;
  }
  return Math.exp((a + b) / 2);
}

/** Doymamış üstel büyüme: I = I₀ e^{g z}. */
export const buyumeUstel = (g: number, z: number, I0: number) => I0 * Math.exp(g * z);

// ---------- Kovuk, eşik, doyuma ulaşma süresi ----------

export interface Kovuk {
  /** Kazanç katsayısı g (m⁻¹). */
  g: number;
  /** Kazanç ortamının uzunluğu L (m). */
  L: number;
  R1: number;
  R2: number;
  a1: number;
  a2: number;
  /** Ortamdaki soğurma α (m⁻¹). */
  alfa: number;
}

/** Bir gidiş-dönüşte sonuç çarpanı: R₁R₂(1−a₁)(1−a₂) e^{(g−α)2L}. 1'i geçerse ışık büyür. */
export const turKazanci = (k: Kovuk) => k.R1 * k.R2 * (1 - k.a1) * (1 - k.a2) * Math.exp((k.g - k.alfa) * 2 * k.L);

/** Gidiş-dönüşte aynalara bağlı kayıp çarpanı: 1 / (R₁R₂(1−a₁)(1−a₂)). */
export const turKaybi = (k: Pick<Kovuk, 'R1' | 'R2' | 'a1' | 'a2'>) => 1 / (k.R1 * k.R2 * (1 - k.a1) * (1 - k.a2));

/** Eşik kazancı: g_th = (1/2L) ln[1 / (R₁R₂(1−a₁)(1−a₂))] + α. */
export const gEsik = (k: Omit<Kovuk, 'g'>) => Math.log(turKaybi(k)) / (2 * k.L) + k.alfa;

/** Üç durumda gereken en küçük g: aynasız g L, tek aynada g 2L ≈ 12 ± 5; iki aynada eşik koşulu. */
export const gGereken = (durum: 'aynasiz' | 'tek' | 'iki', k: Omit<Kovuk, 'g'>, hedef = KAZANC_HEDEF) =>
  durum === 'aynasiz' ? hedef / k.L : durum === 'tek' ? hedef / (2 * k.L) : gEsik(k);

/** Doyuma ulaşmak için gereken geçiş sayısı: m = 12 / (g_th L). */
export const gecisSayisi = (gth: number, L: number, hedef = KAZANC_HEDEF) => hedef / (gth * L);

/** Optik yol: d' = η_C (d − L) + η_L L. */
export const optikYol = (d: number, L: number, etaC: number, etaL: number) => etaC * (d - L) + etaL * L;

/** Doyuma ulaşma süresi: t_s = m [η_C (d − L) + η_L L] / c. */
export const doyumSuresi = (m: number, d: number, L: number, etaC: number, etaL: number) => (m * optikYol(d, L, etaC, etaL)) / C;

/** Bir kovuk gidiş-dönüşünün süresi (s). */
export const turSuresi = (d: number, L: number, etaC: number, etaL: number) => (2 * optikYol(d, L, etaC, etaL)) / C;

/** Tek geçişte ortamdan geçen ışığın süresi (s). */
export const gecisSuresi = (L: number, n: number) => (L * n) / C;

// ---------- Eşiğin üstü (Silfvast 8, v0.16.1) ----------

/** Doymuş kazanç: g = g₀ / (1 + I/I_sat). */
export const doymusKazanc = (g0: number, I: number, Isat: number) => g0 / (1 + I / Isat);

/** Kovuk içindeki kararlı şiddet: I_ss = (g₀/g_th − 1) I_sat (eşiğin altında 0). */
export const kararliSiddet = (g0: number, gth: number, Isat: number) => Math.max(0, (g0 / gth - 1) * Isat);

/**
 * Doğrusal büyüme: I ≫ I_sat için dI/dz = g₀ I_sat ve I = I₀ + g₀ I_sat z.
 * Üstel bölge I ≪ I_sat, doğrusal bölge I ≫ I_sat.
 */
export const buyumeDogrusal = (g0: number, z: number, I0: number, Isat: number) => I0 + g0 * Isat * z;

/** Çıkış aynasından çıkan şiddet (iki özdeş ayna, a kayıp, t geçirgenlik, g_th L = a + t): I_t = (I_sat/2)[g₀L/(a+t) − 1] t. */
export function cikisSiddeti(g0L: number, a: number, t: number, Isat: number): number {
  return Math.max(0, (Isat / 2) * (g0L / (a + t) - 1) * t);
}

/** En iyi geçirgenlik: t_opt = (g₀ L a)^{1/2} − a = (g₀ L a)^{1/2} [1 − (a/g₀L)^{1/2}]. Eşiğin altında 0. */
export const enIyiGecirgenlik = (g0L: number, a: number) => Math.max(0, Math.sqrt(g0L * a) - a);

/** En iyi geçirgenlikte çıkış şiddeti: I_t^opt = (t_opt² / 2a) I_sat. */
export const enIyiCikis = (g0L: number, a: number, Isat: number) => {
  const t = enIyiGecirgenlik(g0L, a);
  return (t * t * Isat) / (2 * a);
};

/** Foton ömrü: t_c = η d / (c [α l − ln √(R₁R₂)]). */
export function fotonOmru(eta: number, d: number, alfa: number, l: number, R1: number, R2: number): number {
  return (eta * d) / (C * (alfa * l - Math.log(Math.sqrt(R1 * R2))));
}

/** Gevşeme salınımı açısal frekansı: ω_ro ≈ √[(P/P_th − 1)/(τ_u t_c)] ve sönüm γ_ro = P/P_th / (2 τ_u) (τ_u ≫ t_c). */
export const gevsemeFrekansi = (r: number, tauU: number, tc: number) => Math.sqrt(Math.max(0, r - 1) / (tauU * tc));
export const gevsemeSonum = (r: number, tauU: number) => r / (2 * tauU);

/**
 * Boyutsuz hız denklemleri (zaman τ_u biriminde, K = τ_u / t_c, r = P / P_th):
 * dm/ds = r − m (1 + n),  dn/ds = K (m − 1) n.  m = M_u / M_u^th, n = K_ph τ_u φ. Kararlı hâl: m = 1, n = r − 1.
 * Dördüncü derece Runge-Kutta, adım ds. Kararlılık için ds ≲ 1 / (K r) alın.
 */
export function gevsemeAdim(durum: { m: number; n: number }, r: number, K: number, ds: number) {
  const f = (m: number, n: number): [number, number] => [r - m * (1 + n), K * (m - 1) * n];
  const [a1, b1] = f(durum.m, durum.n);
  const [a2, b2] = f(durum.m + (ds / 2) * a1, durum.n + (ds / 2) * b1);
  const [a3, b3] = f(durum.m + (ds / 2) * a2, durum.n + (ds / 2) * b2);
  const [a4, b4] = f(durum.m + ds * a3, durum.n + ds * b3);
  durum.m += (ds / 6) * (a1 + 2 * a2 + 2 * a3 + a4);
  durum.n += (ds / 6) * (b1 + 2 * b2 + 2 * b3 + b4);
}

/** Yükselteçte enerji akısı: F = F_sat ln{1 + e^{g₀ z} [e^{F₀/F_sat} − 1]}; F₀ ≪ F_sat: F₀ e^{g₀ z}, F₀ ≫ F_sat: F₀ + g₀ F_sat z. */
export function yukseltecAkisi(F0: number, Fsat: number, g0: number, z: number): number {
  const u = F0 / Fsat;
  // e^{g0 z} (e^u − 1) taşmasın: ln(1 + e^{g0 z}(e^u − 1)) = g0 z + ln((e^u − 1) + e^{−g0 z})
  const em = u < 1e-6 ? u : Math.expm1(u);
  return Fsat * (g0 * z + Math.log(em + Math.exp(-g0 * z)));
}
