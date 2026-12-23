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

// ---------- Nüfus terslemesi (Silfvast 9, v0.16.2) ----------

/** Seviyeler arası bir geçiş: `den` numaralı seviyeden `ye` numaralıya, `hiz` (1/zaman) hızıyla. */
export interface Gecis {
  den: number;
  ye: number;
  hiz: number;
}

/**
 * Hız denklemlerinin kararlı hâli. n seviye, toplam nüfus 1; her seviye için girenler = çıkanlar (son denklem yerine toplam 1).
 * Dönüş: her seviyenin nüfus kesri.
 */
export function kararliHal(n: number, g: Gecis[]): number[] {
  const A = Array.from({ length: n }, () => new Array(n + 1).fill(0));
  for (const t of g) {
    A[t.ye][t.den] += t.hiz;
    A[t.den][t.den] -= t.hiz;
  }
  // son denklem: toplam nüfus = 1
  for (let j = 0; j < n; j++) A[n - 1][j] = 1;
  A[n - 1][n] = 1;
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]];
    for (let r = 0; r < n; r++) {
      if (r === c || A[c][c] === 0) continue;
      const f = A[r][c] / A[c][c];
      for (let j = c; j <= n; j++) A[r][j] -= f * A[c][j];
    }
  }
  return A.map((s, i) => s[n] / s[i]);
}

export type SistemTuru = 'iki' | 'yakut' | 'gaz' | 'dort';

export interface SistemPar {
  /** Pompa hızı (γ_ul = 1 biriminde). Yakutta Γ_li, gazda Γ_0u, dört seviyede Γ_0i, iki seviyede soğurma/uyarılmış salım hızı W. */
  pompa: number;
  /** Yakutta γ_il / γ_iu; gazda γ_l0 / γ_ul; dört seviyede ΔE_l0 / kT. İki seviyede kullanılmaz. */
  oran: number;
  /** Gazda alt düzeyin ışınım tuzaklanma olasılığı p: etkin γ_l0 → γ_l0 (1 − p). */
  tuzak?: number;
  /** Gazda elektron çarpışmalarının u ↔ l geçiş hızı (γ_ul biriminde) ve ΔE_ul / kT. */
  carpisma?: number;
  ekUL?: number;
}

export interface Sistem {
  ad: string[];
  gecis: Gecis[];
  /** Üst ve alt lazer seviyelerinin indeksleri. */
  u: number;
  l: number;
}

/** Notlardaki sistemlerin hız denklemleri (γ_ul = 1; hızlı bozunmalar 100 alındı, şematik). */
export const HIZLI = 100;
export function sistemKur(tur: SistemTuru, p: SistemPar): Sistem {
  if (tur === 'iki') {
    // l → u: pompa W; u → l: W (uyarılmış salım) + γ_ul = 1
    return { ad: ['l', 'u'], u: 1, l: 0, gecis: [{ den: 0, ye: 1, hiz: p.pompa }, { den: 1, ye: 0, hiz: p.pompa + 1 }] };
  }
  if (tur === 'yakut') {
    // seviyeler: 0 = l (taban), 1 = u, 2 = i
    return {
      ad: ['l', 'u', 'i'], u: 1, l: 0,
      gecis: [
        { den: 0, ye: 2, hiz: p.pompa },
        { den: 2, ye: 1, hiz: HIZLI },
        { den: 2, ye: 0, hiz: HIZLI * p.oran },
        { den: 1, ye: 0, hiz: 1 },
      ],
    };
  }
  if (tur === 'gaz') {
    // seviyeler: 0 = taban, 1 = l, 2 = u. Γ_0l ihmal (notlardaki gibi); γ_u0 = 0,2 γ_ul (şematik).
    const gl0 = p.oran * (1 - (p.tuzak ?? 0));
    const g: Gecis[] = [
      { den: 0, ye: 2, hiz: p.pompa },
      { den: 2, ye: 1, hiz: 1 },
      { den: 2, ye: 0, hiz: 0.2 },
      { den: 1, ye: 0, hiz: gl0 },
    ];
    if (p.carpisma && p.carpisma > 0) {
      // elektron çarpışmaları: aşağı k, yukarı k e^{−ΔE/kT} (denge)
      g.push({ den: 2, ye: 1, hiz: p.carpisma }, { den: 1, ye: 2, hiz: p.carpisma * Math.exp(-(p.ekUL ?? 1)) });
    }
    return { ad: ['0', 'l', 'u'], u: 2, l: 1, gecis: g };
  }
  // dört seviye: 0 = taban, 1 = l, 2 = u, 3 = i
  return {
    ad: ['0', 'l', 'u', 'i'], u: 2, l: 1,
    gecis: [
      { den: 0, ye: 3, hiz: p.pompa },
      { den: 3, ye: 2, hiz: HIZLI },
      { den: 2, ye: 1, hiz: 1 },
      { den: 1, ye: 0, hiz: HIZLI },
      { den: 0, ye: 1, hiz: HIZLI * Math.exp(-p.oran) },
    ],
  };
}

/** Kararlı hâlde N_u / N_l (g_u = g_l). 1'in üstü: tersleme. */
export function terslemeOrani(tur: SistemTuru, p: SistemPar): number {
  const s = sistemKur(tur, p);
  const x = kararliHal(s.ad.length, s.gecis);
  return x[s.u] / x[s.l];
}

/** Yakut tipi: Γ_li > γ_ul (1 + γ_il/γ_iu). γ_ul = 1. */
export const yakutEsik = (oran: number) => 1 + oran;
/** Dört seviye: Γ_0i > γ_0l γ_ul / (γ_l0 − γ_ul) ≈ e^{−ΔE/kT} γ_ul. */
export const dortEsik = (ek: number) => (HIZLI * Math.exp(-ek)) / (HIZLI - 1);

/** Işınımsal bozunma ΔE² ile artar, elektron çarpışmalı bozunma sabiti 1/ΔE ile azalır (ΔE = 1 birimde ikisi eşit alındı, şematik). */
export const isinimsalHiz = (dE: number) => dE * dE;
export const carpismaHizi = (dE: number) => 1 / dE;

/** Eşik için gereken pompa akısı: σ N_j Γ_ju τ_u L = x ⇒ N_j Γ_ju L = x / (σ τ_u). Aynasız x = 12; iki aynada x = ½ ln(1/R₁R₂). */
export const AYNASIZ_X = 12;
export const aynaliX = (R1: number, R2: number) => 0.5 * Math.log(1 / (R1 * R2));
export const pompaAkisi = (x: number, sigma: number, tauU: number) => x / (sigma * tauU);

/** Tablo 10-2: katı hâl lazerlerinin σ_ul (m²) ve τ_u (s) değerleri. Çarpım σ τ hesaplanıyor. */
export interface KatiHal {
  ad: string;
  sigma: number;
  tauU: number;
  /** Dalga boyu (m); notlarda verilen ya da plandaki değer, yoksa boş. */
  lambda?: number;
}
export const KATI_HAL: KatiHal[] = [
  { ad: 'Yakut', sigma: 2.5e-24, tauU: 3000e-6, lambda: 694.3e-9 },
  { ad: 'Nd:YAG', sigma: 2.8e-23, tauU: 230e-6, lambda: 1064.1e-9 },
  { ad: 'Nd:cam', sigma: 3.5e-24, tauU: 315e-6 },
  { ad: 'Cr:BeAl₂O₄', sigma: 1.0e-24, tauU: 260e-6 },
  { ad: 'Ti:Al₂O₃', sigma: 3.4e-23, tauU: 3.8e-6 },
  { ad: 'Li:SAF', sigma: 4.8e-24, tauU: 67e-6 },
  { ad: 'Li:CAF', sigma: 1.3e-24, tauU: 170e-6 },
  { ad: 'Erbiyum', sigma: 7.0e-25, tauU: 11000e-6 },
  { ad: 'Nd:YVO₄', sigma: 3.0e-22, tauU: 100e-6, lambda: 1064e-9 },
  { ad: 'Nd:YLF', sigma: 1.2e-23, tauU: 480e-6 },
  { ad: 'Yb:YAG', sigma: 2.1e-24, tauU: 960e-6 },
];

/** Pompa fotonunun lazer fotonuna oranı (kuantum verimi): η = λ_pompa / λ_lazer. */
export const kuantumVerimi = (lambdaPompa: number, lambdaLazer: number) => lambdaPompa / lambdaLazer;

/** Yarı iletken eşik akım yoğunluğu: j = n_c e v_D, v_D = d / τ_R. */
export const QE = 1.602176634e-19;
export const akimYogunlugu = (nc: number, d: number, tauR: number) => (nc * QE * d) / tauR;
/** Yayılma uzunluğu: d ≈ (D_c τ_R)^{1/2}. */
export const yayilmaUzunlugu = (Dc: number, tauR: number) => Math.sqrt(Dc * tauR);

// ───────────── Kovuk modları ve rezonatörler (Silfvast 11 · Lecture 10, v0.16.3) ─────────────

/** Fabry-Perot geçirgenliği, farklı aynalar: T = (1−R₁)(1−R₂) / [(1−√R₁R₂)² + 4√R₁R₂ sin²(δ/2)]. R₁ = R₂ için Airy fonksiyonu. */
export function fpGecirgen(R1: number, R2: number, delta: number): number {
  const s = Math.sqrt(R1 * R2);
  return ((1 - R1) * (1 - R2)) / ((1 - s) ** 2 + 4 * s * Math.sin(delta / 2) ** 2);
}
/** Fabry'nin incelik katsayısı F = 4r²/(1−r²)², burada r² → √(R₁R₂). */
export const incelikKatsayisi = (R1: number, R2: number) => (4 * Math.sqrt(R1 * R2)) / (1 - Math.sqrt(R1 * R2)) ** 2;
/** Kovuğun inceliği 𝓕 = π (R₁R₂)^{1/4} / (1 − √R₁R₂) (notlar). */
export const incelik = (R1: number, R2: number) => (Math.PI * (R1 * R2) ** 0.25) / (1 - Math.sqrt(R1 * R2));
export const fpTepe = (R1: number, R2: number) => ((1 - R1) * (1 - R2)) / (1 - Math.sqrt(R1 * R2)) ** 2;
/** Tepe değerinin yarısındaki yarı genişlik δ_{1/2} (kesin): sin²(δ/2) = 1/F. */
export const fpYariGenislik = (R1: number, R2: number) => 2 * Math.asin(1 / Math.sqrt(incelikKatsayisi(R1, R2)));
/** Serbest spektral aralık (boyuna mod aralığı): c / 2ηd. */
export const fsr = (eta: number, d: number) => C / (2 * eta * d);
/** Gauss bant genişliği Δν'li kazanç eğrisi tepe g₀'da; g_th'yi aşan frekans aralığı genişliği. */
export const kazancAraligi = (dnu: number, g0gth: number) => (g0gth > 1 ? dnu * Math.sqrt(Math.log(g0gth) / Math.log(2)) : 0);
export const kazancGauss = (nu: number, nu0: number, dnu: number, g0: number) => g0 * Math.exp((-4 * Math.log(2) * (nu - nu0) ** 2) / dnu ** 2);

/** Gauss demeti: z₀ = π n w₀² / λ, w(z), R(z), Gouy fazı, uzak alan ıraksaması. */
export const rayleigh = (w0: number, lambda: number, n = 1) => (Math.PI * n * w0 * w0) / lambda;
export const demetYaricapi = (z: number, w0: number, z0: number) => w0 * Math.sqrt(1 + (z / z0) ** 2);
export const egrilikYaricapi = (z: number, z0: number) => (z === 0 ? Infinity : z * (1 + (z0 / z) ** 2));
export const iraksamaAcisi = (w0: number, lambda: number, n = 1) => lambda / (Math.PI * n * w0);
export const gouyFazi = (z: number, z0: number) => Math.atan(z / z0);

/** Karmaşık demet parametresi q = z + i z₀ ve ABCD yasası q₂ = (A q₁ + B)/(C q₁ + D). */
export interface KC { re: number; im: number }
export type Mat = [number, number, number, number];
export function qAbcd(q: KC, [A, B, Cc, D]: Mat): KC {
  const nr = A * q.re + B, ni = A * q.im;
  const dr = Cc * q.re + D, di = Cc * q.im;
  const m = dr * dr + di * di;
  return { re: (nr * dr + ni * di) / m, im: (ni * dr - nr * di) / m };
}
export const matDus = (d: number): Mat => [1, d, 0, 1];
export const matMercek = (f: number): Mat => [1, 0, -1 / f, 1];
export const matAyna = (R: number): Mat => [1, 0, -2 / R, 1];
export function matCarp(a: Mat, b: Mat): Mat {
  // a · b (b önce uygulanır)
  return [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3]];
}
/** Demetin bel yarıçapı: q = z + i z₀ → w₀² = λ z₀ / (π n). */
export const belYaricapi = (z0: number, lambda: number, n = 1) => Math.sqrt((lambda * z0) / (Math.PI * n));

/** Kovuk kararlılığı: g_i = 1 − L/R_i; kararlı ⇔ 0 ≤ g₁g₂ ≤ 1. */
export const gParam = (L: number, R: number) => (R === 0 || !isFinite(R) ? 1 : 1 - L / R);
export const kararliKovuk = (g1: number, g2: number) => g1 * g2 >= 0 && g1 * g2 <= 1;
/** Bir tam tur ABCD (ayna 1'den başlayıp ayna 2'ye gidip dönüyor); R ≤ 0 yerine düzlem için R = Infinity. */
export function turMatrisi(L: number, R1: number, R2: number): Mat {
  const ayna = (R: number): Mat => (isFinite(R) ? matAyna(R) : [1, 0, 0, 1]);
  return matCarp(ayna(R1), matCarp(matDus(L), matCarp(ayna(R2), matDus(L))));
}
/** Kogelnik: ayna yüzeylerindeki ve beldeki yarıçap² (λL/π birimli çarpanla). g₁ = g₂ = 0 sınırı simetrik alınır. */
export function kovukDemeti(g1: number, g2: number, L: number, lambda: number) {
  const k = (lambda * L) / Math.PI;
  const e = 1e-9;
  const a = Math.abs(g1) < e && Math.abs(g2) < e ? 1 : g2 / (Math.abs(g1) < e ? e : g1);
  const b = Math.abs(g2) < e && Math.abs(g1) < e ? 1 : g1 / (Math.abs(g2) < e ? e : g2);
  const p = 1 - g1 * g2;
  const w1 = Math.sqrt(k * Math.sqrt(Math.abs(a) / p));
  const w2 = Math.sqrt(k * Math.sqrt(Math.abs(b) / p));
  const den = Math.abs(g1 + g2 - 2 * g1 * g2);
  // g₁ = g₂ = 0 (konfokal) 0/0: simetrik sınır w₀² = λL/2π; öteki g₁+g₂ = 2g₁g₂ durumunda bel kovukta tanımsız
  const w0 = Math.abs(g1) < e && Math.abs(g2) < e ? Math.sqrt(k / 2) : den < 1e-9 ? Infinity : Math.sqrt((k * Math.sqrt(Math.max(g1 * g2 * p, 0))) / den);
  return { w1, w2, w0 };
}
/** Kovuk içi toplam Gouy fazı farkı Δθ = arccos(sgn(g₁) √(g₁g₂)). */
export const gouyKovuk = (g1: number, g2: number) => Math.acos(kis0(Math.sign(g1 || 1) * Math.sqrt(Math.max(g1 * g2, 0))));
const kis0 = (v: number) => Math.max(-1, Math.min(1, v));
/** Enine mod (l, m) ve boyuna q için frekans: ν = c/(2ηd) [q + (l+m+1) Δθ/π]. Δθ/π birimli ofset döner (q hariç). */
export const enineOfset = (lm: number, gouyOverPi: number) => (lm + 1) * gouyOverPi;

/** Hermite polinomu H_n(x) (fizikçi), Hermite-Gauss ve Laguerre-Gauss şiddetleri. */
export function hermite(n: number, x: number): number {
  let a = 1, b = 2 * x;
  if (n === 0) return a;
  for (let k = 1; k < n; k++) [a, b] = [b, 2 * x * b - 2 * k * a];
  return b;
}
export const hgSiddet = (l: number, m: number, x: number, y: number, w: number) =>
  (hermite(l, (Math.SQRT2 * x) / w) * hermite(m, (Math.SQRT2 * y) / w) * Math.exp(-(x * x + y * y) / (w * w))) ** 2;
/** Genelleştirilmiş Laguerre L_p^α(x). */
export function laguerre(p: number, alfa: number, x: number): number {
  let a = 1, b = 1 + alfa - x;
  if (p === 0) return a;
  for (let k = 1; k < p; k++) [a, b] = [b, ((2 * k + 1 + alfa - x) * b - (k + alfa) * a) / (k + 1)];
  return b;
}
export function lgSiddet(p: number, l: number, r: number, w: number): number {
  const u = (2 * r * r) / (w * w);
  const L = Math.abs(l);
  return u ** L * laguerre(p, L, u) ** 2 * Math.exp(-u);
}
