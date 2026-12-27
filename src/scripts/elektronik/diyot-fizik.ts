// DİYOT AİLESİNİN FİZİĞİ (v0.52.0). Saf hesap: DOM ve Three.js yok, testli (tests/diyot.test.ts).
// Sahnedeki eğriler, sayımlar ve genişlikler buradan gelir; sayfada formül yeniden yazılmaz.
//
// Tek fikir: n tarafındaki elektronların önünde bir enerji tepesi var. Her elektronun ısıl enerjisi farklı;
// tepeyi aşan sayılıyor. Dışarıdan uygulanan gerilim tepeyi alçaltır, aşanların sayısı katlanır:
//   tepe(Vj)   = Φ0 − Vj / n                     (eV)
//   oran(Vj)   = exp(−tepe / Vt)                 (tepeyi aşan elektronların oranı, Boltzmann kuyruğu)
//   I          = Ic · (oran(Vj) − oran(0))       (ileri geçiş eksi geri kaçak; Ic = Is·exp(Φ0/Vt))
// Bu, Shockley denklemi I = Is·(exp(Vj/(n·Vt)) − 1) ile aynı şeydir; fark, sayımın görünür olması.
// Vj eklemin kendi gerilimi: V = Vj + I·Rs (gövde direnci).
//
// Sayılar gerçek parçaların datasheet'inden; ulaşılamayanlar `tipik` listesinde işaretli.

export const K_B = 8.617333262e-5; // eV/K
export const Q_E = 1.602176634e-19; // C
export const EPS0 = 8.8541878128e-12; // F/m
export const EPS_SI = 11.7; // silisyumun bağıl geçirgenliği
export const NI_SI = 1e16; // m^-3 (≈ 1e10 cm^-3, 300 K, tipik)

export const vt = (T = 300) => K_B * T;

export type DiyotId = 'redresor' | 'kopru' | 'zener' | 'schottky' | 'tvs';

/** Geri yöndeki delinme: Vb'nin altında üstel, üstünde dinamik dirençle doğrusal. */
export interface Delinme {
  /** delinme gerilimi (V, pozitif sayı), test akımı IT'de ölçülmüş */
  vb: number;
  /** test akımı (A) */
  it: number;
  /** Vb altında akımın e katına çıktığı gerilim aralığı (V) */
  kose: number;
  /** Vb üstünde dinamik direnç (Ω) */
  rd: number;
}

export interface DiyotPar {
  id: DiyotId;
  /** datasheet'i alınan parça */
  parca: string;
  /** datasheet bağlantısı */
  baglanti: string;
  /** ideallik katsayısı */
  n: number;
  /** doyma akımı (A), ileri uçtaki datasheet noktasından uydurulur */
  is: number;
  /** gövde direnci (Ω) */
  rs: number;
  /** tepe: sıfır gerilimde enerji yüksekliği (eV) */
  phi0: number;
  /** p ve n katkı yoğunlukları (m^-3); Schottky'de yalnız n tarafı var */
  na: number;
  nd: number;
  /** ters yönde nominal gerilimde kaçak (A, V) */
  kacak: { ir: number; vr: number };
  /** delinme (Zener ve TVS'te tasarım gereği, öbürlerinde nominal gerilimin üstünde) */
  delinme: Delinme;
  /** ileri uç noktaları (V, A) */
  ileri: [number, number][];
  /** datasheet'ten alınamayıp tipik değer olarak konan alanlar */
  tipik: string[];
}

/** V = n·Vt·ln(I/Is + 1) + I·Rs: akımdan gerilim */
export function gerilimBul(i: number, p: Pick<DiyotPar, 'n' | 'is' | 'rs'>, T = 300): number {
  return p.n * vt(T) * Math.log(i / p.is + 1) + i * p.rs;
}

/** İki datasheet noktasından (n sabit) Is ve Rs uydurur; tek noktadan Rs sabitken Is. */
export function isUydur(nokta: [number, number], n: number, rs: number, T = 300): number {
  const [v, i] = nokta;
  return i / (Math.exp((v - i * rs) / (n * vt(T))) - 1);
}

export function iki(n1: [number, number], n2: [number, number], n: number, T = 300): { is: number; rs: number } {
  // Is için ikili arama: n1'den Rs çıkar, n2'de tutarlı olanı seç
  let a = 1e-15;
  let b = 1e-3;
  const rsDe = (is: number) => (n1[0] - n * vt(T) * Math.log(n1[1] / is + 1)) / n1[1];
  const hata = (is: number) => n * vt(T) * Math.log(n2[1] / is + 1) + n2[1] * rsDe(is) - n2[0];
  for (let k = 0; k < 200; k++) {
    const m = Math.sqrt(a * b);
    if (hata(m) > 0) b = m;
    else a = m;
  }
  const is = Math.sqrt(a * b);
  return { is, rs: rsDe(is) };
}

/**
 * Rs sabitken, iki tipik ileri noktadan n ve Is'i çıkarır: V − I·Rs = n·Vt·ln(I/Is + 1).
 * İki nokta iki bilinmeyen belirler; Rs'yi de aynı noktalardan çıkarmak istersen n'yi sabitlemen gerekir (bkz. iki).
 */
export function ikiN(n1: [number, number], n2: [number, number], rs: number, T = 300): { n: number; is: number } {
  const u1 = n1[0] - n1[1] * rs;
  const u2 = n2[0] - n2[1] * rs;
  let n = (u2 - u1) / (vt(T) * Math.log(n2[1] / n1[1]));
  let is = n1[1] / (Math.exp(u1 / (n * vt(T))) - 1);
  for (let k = 0; k < 30; k++) {
    n = (u2 - u1) / (vt(T) * (Math.log(n2[1] / is + 1) - Math.log(n1[1] / is + 1)));
    is = n1[1] / (Math.exp(u1 / (n * vt(T))) - 1);
  }
  return { n, is };
}

/** Ters yönde (V < 0) toplam akım: sızıntı + delinme. İşaret: ters yön negatif. */
export function tersAkim(v: number, p: DiyotPar): number {
  const vr = -v;
  const d = p.delinme;
  const kacak = p.kacak.ir * Math.min(vr / p.kacak.vr, 1) + p.is;
  const br = vr < d.vb ? d.it * Math.exp((vr - d.vb) / d.kose) : d.it + (vr - d.vb) / d.rd;
  return -(kacak + br);
}

/** Uçlardaki V için akım (A). İleri yön pozitif. Rs dahil. */
export function akim(v: number, p: DiyotPar, T = 300): number {
  if (v < 0) return tersAkim(v, p);
  // V = Vj + Rs·Is·(exp(Vj/(n Vt)) − 1): Vj'ye göre artan, ikili arama
  let a = 0;
  let b = v;
  for (let k = 0; k < 90; k++) {
    const m = (a + b) / 2;
    const g = v - m - p.rs * p.is * (Math.exp(Math.min(m / (p.n * vt(T)), 600)) - 1);
    if (g > 0) a = m;
    else b = m;
  }
  const vj = (a + b) / 2;
  return p.is * (Math.exp(Math.min(vj / (p.n * vt(T)), 600)) - 1);
}

/** Eklemin kendi gerilimi: uç gerilimi eksi gövdedeki düşüş */
export function eklemGerilimi(v: number, p: DiyotPar, T = 300): number {
  if (v <= 0) return v;
  return v - akim(v, p, T) * p.rs;
}

/** Tepenin yüksekliği (eV). İleri yönde gerilimin 1/n'i tepeyi alçaltır; ters yönde gerilimin tamamı tepeyi yükseltir. */
export function tepe(vj: number, p: Pick<DiyotPar, 'phi0' | 'n'>): number {
  return Math.max(0.02, vj >= 0 ? p.phi0 - vj / p.n : p.phi0 - vj);
}

/** Tepeyi aşan elektronların oranı (Boltzmann kuyruğu) */
export function asanOran(vj: number, p: Pick<DiyotPar, 'phi0' | 'n'>, T = 300): number {
  return Math.exp(-tepe(vj, p) / vt(T));
}

/** Tepe hiç olmasaydı akacak akım: Is·exp(Φ0/Vt). Aşan oranla çarpılınca ileri geçiş akımı çıkar. */
export function denemeAkimi(p: Pick<DiyotPar, 'is' | 'phi0'>, T = 300): number {
  return p.is * Math.exp(p.phi0 / vt(T));
}

/** Saniyede tepeyi aşan elektron sayısı: akımın e'ye bölümü. ileri − geri. */
export function gecisHizi(vj: number, p: Pick<DiyotPar, 'is' | 'phi0' | 'n'>, T = 300): number {
  return (denemeAkimi(p, T) * (asanOran(vj, p, T) - asanOran(0, p, T))) / Q_E;
}

/** Aynı sayımdan akım (A): ileri geçiş − geri kaçak. Shockley ile aynı değerdir. */
export function sayimdanAkim(vj: number, p: Pick<DiyotPar, 'is' | 'phi0' | 'n'>, T = 300): number {
  return gecisHizi(vj, p, T) * Q_E;
}

// ---------- Eklem genişliği ----------

/** Doğal gerilim (built-in): Vbi = Vt·ln(Na·Nd/ni²) */
export function vbi(p: Pick<DiyotPar, 'na' | 'nd'>, T = 300): number {
  return vt(T) * Math.log((p.na * p.nd) / (NI_SI * NI_SI));
}

/** Boşaltılmış bölgenin toplam genişliği (m). Ters yönde V negatif. İleri yönde Vbi'nin %90'ında kesilir. */
export function genislik(v: number, p: Pick<DiyotPar, 'na' | 'nd'>, T = 300): number {
  const vb = vbi(p, T);
  const vj = Math.min(v, 0.9 * vb);
  return Math.sqrt(((2 * EPS_SI * EPS0 * (vb - vj)) / Q_E) * (1 / p.na + 1 / p.nd));
}

/** Genişliğin n tarafındaki payı (0..1): ağır katkılı taraf çok az içeri girer */
export function nPayi(p: Pick<DiyotPar, 'na' | 'nd'>): number {
  return p.na / (p.na + p.nd);
}

// ---------- Görev: yarım dalga, pil, anahtar ----------

export const GOREV = {
  tepeV: 12, // kaynak tepe gerilimi (V), 12 V'luk bir trafo ikincili gibi
  pilV: 6, // pil (V)
  r: 6, // seri direnç (Ω)
  periyot: 1, // s (ekranda yavaşlatılmış; şebekede 20 ms)
  sure: 8, // s
} as const;

export const dalga = (t: number) => GOREV.tepeV * Math.sin((2 * Math.PI * t) / GOREV.periyot);

/** Anahtar kapalıyken pile giden akım (A). Pile doğru pozitif. */
export const anahtarAkimi = (v: number) => (v - GOREV.pilV) / GOREV.r;

/** Diyot araya girince pile giden akım: (v − pil) = I·R + V_diyot(I). Pozitif ya da sıfır; ters yönde sızıntı eksi. */
export function diyotAkimi(v: number, p: DiyotPar, T = 300): number {
  const e = v - GOREV.pilV;
  if (e <= 0) return tersAkim(e, p); // pile doğru değil: yalnız sızıntı (µA mertebesi)
  let a = 0;
  let b = e / GOREV.r;
  for (let k = 0; k < 80; k++) {
    const m = (a + b) / 2;
    if (gerilimBul(m, p, T) + m * GOREV.r > e) b = m;
    else a = m;
  }
  return (a + b) / 2;
}

/** Köprüde pile giden akım: yol boyunca iki diyot var. (|v| − pil) = I·R + 2·V_diyot(I) */
export function koprAkimi(v: number, p: DiyotPar, T = 300): number {
  const e = Math.abs(v) - GOREV.pilV;
  if (e <= 0) return 0;
  let a = 0;
  let b = e / GOREV.r;
  for (let k = 0; k < 80; k++) {
    const m = (a + b) / 2;
    if (2 * gerilimBul(m, p, T) + m * GOREV.r > e) b = m;
    else a = m;
  }
  return (a + b) / 2;
}

/** Dört anahtarla köprü görevi: A çifti pozitif yarıda, B çifti negatif yarıda kapanır. İkisi birden kapalıysa kaynak kısa devre, pile giden 0. */
export function koprSonucu(dt: number, A: boolean[], B: boolean[], p: DiyotPar, T = 300) {
  let ben = 0;
  let diyot = 0;
  let ideal = 0;
  let kisa = 0;
  for (let k = 0; k < A.length; k++) {
    const v = dalga((k + 0.5) * dt);
    if (A[k] && B[k]) kisa += dt;
    else if (A[k]) ben += anahtarAkimi(v) * dt;
    else if (B[k]) ben += anahtarAkimi(-v) * dt;
    diyot += koprAkimi(v, p, T) * dt;
    ideal += Math.max(0, anahtarAkimi(Math.abs(v))) * dt;
  }
  return { ben, diyot, ideal, kisa };
}

/** Bir kaydı, anahtarın kapalı olduğu aralıklara göre sonuçlandırır. acik[k] k. adımda anahtar kapalı mı. */
export function gorevSonucu(dt: number, kapali: boolean[], p: DiyotPar, T = 300) {
  let ben = 0;
  let diyot = 0;
  let ideal = 0;
  for (let k = 0; k < kapali.length; k++) {
    const v = dalga((k + 0.5) * dt);
    if (kapali[k]) ben += anahtarAkimi(v) * dt;
    diyot += diyotAkimi(v, p, T) * dt;
    ideal += Math.max(0, anahtarAkimi(v)) * dt;
  }
  return { ben, diyot, ideal };
}

// ---------- Zener görevi: kaynak dalgalanırken çıkışı 5,1 V'ta tut ----------

export const ZGOREV = { hedef: 5.1, rYuk: 330, rSeri: 100, sure: 12, rMin: 50, rMax: 700 } as const;

/** Kaynak gerilimi (V): 10,5 V civarında yavaşça ve ara sıra hızlıca oynuyor */
export const vinZ = (t: number) => 10.5 + 1.6 * Math.sin((2 * Math.PI * t) / 4.5) + 0.6 * Math.sin((2 * Math.PI * t) / 1.3 + 1);

/** Yalnız dirençle ayarlanan bölücü: çıkış = Vin·R_yük / (R + R_yük) */
export const direncCikis = (vin: number, r: number) => (vin * ZGOREV.rYuk) / (r + ZGOREV.rYuk);

/** Seri direnç + paralel (Zener ‖ yük): (Vin − Vo)/R = Vo/R_yük + I_Zener(Vo) */
export function zenerCikis(vin: number, p: DiyotPar, r: number = ZGOREV.rSeri): number {
  let a = 0;
  let b = vin;
  for (let k = 0; k < 80; k++) {
    const m = (a + b) / 2;
    const f = (vin - m) / r - m / ZGOREV.rYuk + tersAkim(-m, p); // tersAkim negatif: Zener'den geçen akımı çıkarır
    if (f > 0) a = m;
    else b = m;
  }
  return (a + b) / 2;
}

// ---------- Ters toparlanma (Schottky görevi) ----------
// Yük denetimi: n tarafında depolanan azınlık yükü, devre akımı sıfıra ve tersine çekerken geri süpürülür.
// Qrr = IF·τ·exp(−IF/(a·τ)): yavaş inişte yük yeniden birleşip gider, hızlıda hepsi geri kaçar. Schottky'de azınlık yükü yok;
// yalnız eklem kapasitesi dolar: Qrr = Cj·VR. Dalga şekli üçgen (yumuşak toparlanma, S = 1): Irr = √(a·Qrr).
export interface Toparlanma { tau: number; cj: number; parca: string; baglanti: string }
export const TOPARLANMA: Record<'redresor' | 'schottky', Toparlanma> = {
  // τ tipik değer: Vishay 1N4007 datasheet'i t_rr vermiyor. Cj = 15 pF @ 4 V, 1 MHz (datasheet).
  redresor: { tau: 3e-6, cj: 15e-12, parca: '1N4007 (Vishay)', baglanti: 'https://alessandra-flammini.unibs.it/EG_FED/EG_AA2324/FE/Laboratorio/Datasheet%20componenti/diodo%201n4007.pdf' },
  // Cj = 110 pF tipik (1N5819, Diodes Inc. DS23001)
  schottky: { tau: 0, cj: 110e-12, parca: '1N5819 (Diodes Inc.)', baglanti: 'https://mrsdprojects.ri.cmu.edu/2025teamb/wp-content/uploads/sites/84/2025/05/diodes.pdf' },
};
export const TOPAR = { IF: 1, VR: 12, f: 100e3, dusmeOran: 0.05 } as const;

export function toparlanma(t: Toparlanma, a: number) {
  const qrr = t.tau > 0 ? TOPAR.IF * t.tau * Math.exp(-TOPAR.IF / (a * t.tau)) + t.cj * TOPAR.VR : t.cj * TOPAR.VR;
  const irr = Math.sqrt(a * qrr);
  const t0 = TOPAR.IF / a; // akım sıfırı geçiyor
  const bitis = t0 + (2 * irr) / a;
  const dusme = t0; // akımın sıfıra inme süresi
  const kayip = qrr * TOPAR.VR * TOPAR.f; // W
  const yetisir = dusme <= TOPAR.dusmeOran / TOPAR.f;
  return { qrr, irr, t0, bitis, kayip, yetisir };
}
/** Diyot akımı (A) t anında; a: A/s */
export function toparlanmaAkimi(r: ReturnType<typeof toparlanma>, a: number, t: number): number {
  if (t < 0) return TOPAR.IF;
  if (t <= r.t0 + r.irr / a) return TOPAR.IF - a * t;
  if (t <= r.bitis) return -r.irr + a * (t - (r.t0 + r.irr / a));
  return 0;
}

// ---------- TVS görevi: 8/20 µs darbe ----------
export const TGOREV = { voc: 100, cipSinir: 24, t1: 3.9e-6, t2: 28e-6 } as const; // darbe: çift üstel, tepe ≈ 8 µs'de
const DARBE_NORM = (() => {
  let m = 0;
  for (let t = 0; t < 100e-6; t += 0.05e-6) m = Math.max(m, Math.exp(-t / TGOREV.t2) - Math.exp(-t / TGOREV.t1));
  return m;
})();
/** Darbenin şekli (0..1) */
export const darbe = (t: number) => (t <= 0 ? 0 : (Math.exp(-t / TGOREV.t2) - Math.exp(-t / TGOREV.t1)) / DARBE_NORM);
/** Kaynak iç direnci: 100 V'ta TVS'in 30,2 A / 19,9 V noktasına uysun diye */
export const TVS_RS = (TGOREV.voc - 19.9) / 30.2;
/** TVS hatta bağlıyken çipin gördüğü gerilim: (Voc·s − V)/Rs = I_tvs(V) */
export function tvsGerilimi(voc: number, p: DiyotPar): number {
  let a = 0;
  let b = voc;
  for (let k = 0; k < 80; k++) {
    const m = (a + b) / 2;
    if ((voc - m) / TVS_RS + tersAkim(-m, p) > 0) a = m;
    else b = m;
  }
  return (a + b) / 2;
}

// ---------- Boz: sınırı geçince ne oluyor ----------
export interface Boz {
  x: { ad: string; birim: string; min: number; max: number; varsayilan: number };
  y: { ad: string; birim: string; limit: number; limitAd: string };
  /** x'e karşılık y; sonsuz (kaçak) olabilir */
  y_: (x: number) => number;
  /** bozulma sonrası sahneye yazılacak cümle */
  sonuc: string;
  /** değerlerin kaynağı */
  not: string;
}

/** Sıcaklık sabit noktası: Tj = Ta + Rθ·P(Tj). Yakınsamıyorsa kaçak (Infinity). */
function sabitNokta(ta: number, rth: number, guc: (tj: number) => number): number {
  let tj = ta;
  for (let k = 0; k < 400; k++) {
    const yeni = ta + rth * guc(tj);
    if (!Number.isFinite(yeni) || yeni > 400) return Infinity;
    if (Math.abs(yeni - tj) < 1e-6) return yeni;
    tj = yeni;
  }
  return Infinity;
}
const SCHOTTKY_IR = (tj: number) => 1e-3 * Math.pow(10, (tj - 25) / 75); // 1 mA @ 25 °C, 10 mA @ 100 °C (datasheet iki nokta)

// Not: Tj = Ta + Rθ_JA·P. Rθ ve ısıl değerler datasheet'ten; DB107 için tipik.
export const BOZ: Record<DiyotId, Boz> = {
  redresor: {
    x: { ad: 'Sürekli ileri akım', birim: 'A', min: 0, max: 4, varsayilan: 1 },
    y: { ad: 'Eklem sıcaklığı', birim: '°C', limit: 150, limitAd: 'T_J en çok 150 °C' },
    y_: (x) => 25 + 50 * x * gerilimBul(Math.max(x, 1e-9), D1N4007),
    sonuc: 'Eklem 150 °C sınırını aştı: lehim yumuşuyor, çip ile bakır başlık arasındaki bağlantı çatlıyor, diyot açık devre ya da kısa devre kalıyor.',
    not: 'Rθ_JA = 50 °C/W ve T_J en çok 150 °C 1N4007 datasheet\'inden; ileri gerilim modelden. Çevre 25 °C.',
  },
  kopru: {
    x: { ad: 'Sürekli çıkış akımı', birim: 'A', min: 0, max: 6, varsayilan: 1 },
    y: { ad: 'Eklem sıcaklığı', birim: '°C', limit: 150, limitAd: 'T_J en çok 150 °C' },
    y_: (x) => 25 + 40 * (2 * x * gerilimBul(Math.max(x, 1e-9), D1N4007)) / 2,
    sonuc: 'Yoldaki iki diyottan biri 150 °C sınırını aştı; plastik gövde ısıyı dışarı veremedi.',
    not: 'T_J en çok 150 °C DB107 datasheet\'inden. Rθ = 40 °C/W tipik değer (okunabilen sayfada yok); yolda iki diyot var, ısı kol başına dağılıyor.',
  },
  zener: {
    x: { ad: 'Kaynak gerilimi', birim: 'V', min: 6, max: 40, varsayilan: 12 },
    y: { ad: 'Eklem sıcaklığı', birim: '°C', limit: 200, limitAd: 'T_J en çok 200 °C' },
    y_: (x) => {
      const iz = Math.max(0, (x - 5.1) / ZGOREV.rSeri);
      return 25 + 175 * (5.1 * iz + 7 * iz * iz);
    },
    sonuc: 'Zener 1 W sınırını aştı: gerilim sabit kalıyor ama güç ısıya dönüyor; eklem 200 °C\'yi geçince çip kısa devre oluyor.',
    not: 'Vz = 5,1 V, Zzt = 7 Ω, Rθ_JA = 175 °C/W, 1 W ve T_J en çok 200 °C 1N4733A datasheet\'inden. Seri direnç 100 Ω.',
  },
  schottky: {
    x: { ad: 'Çevre sıcaklığı', birim: '°C', min: 25, max: 125, varsayilan: 25 },
    y: { ad: 'Eklem sıcaklığı', birim: '°C', limit: 125, limitAd: 'T_J en çok 125 °C' },
    y_: (x) => sabitNokta(x, 80, (tj) => 40 * SCHOTTKY_IR(tj)),
    sonuc: 'Isıl kaçak: sıcaklık arttıkça kaçak akım arttı, kaçak arttıkça ısındı, ısındıkça kaçak daha da arttı. Dengeye varamadı.',
    not: '40 V ters gerilim sürekli. Kaçak 25 °C\'de 1 mA, 100 °C\'de 10 mA, Rθ_JA = 80 °C/W, T_J en çok 125 °C: 1N5819 (onsemi) datasheet\'i. Aradaki üstel yaklaşım modelden.',
  },
  tvs: {
    x: { ad: 'Tepe darbe akımı', birim: 'A', min: 2, max: 60, varsayilan: 30 },
    y: { ad: 'Tepe güç (V_C·I)', birim: 'W', limit: 600, limitAd: 'P_PK 600 W' },
    y_: (x) => x * (19.9 + (x - 30.2) * TVS_RD),
    sonuc: 'Darbe gücü 600 W sınırını aştı: eklem erimeye başlıyor; TVS kısa devre kalır ve hattı toprağa bağlı bırakır.',
    not: 'P_PK = 600 W (10/1000 µs), V_C = 19,9 V @ 30,2 A SMBJ12A (onsemi) datasheet\'inden; V_C\'nin akımla artışı modelden.',
  },
};
const TVS_RD = (19.9 - 13.75) / (30.2 - 1e-3);

// ---------- Parçalar ----------

const DELINME_YOK = (vb: number): Delinme => ({ vb, it: 1e-3, kose: 3, rd: 50 });

function kur(p: Omit<DiyotPar, 'is' | 'rs'> & { is?: number; rs?: number }, ikili?: [[number, number], [number, number]]): DiyotPar {
  let is = p.is ?? 0;
  let rs = p.rs ?? 0;
  if (ikili) ({ is, rs } = iki(ikili[0], ikili[1], p.n));
  else if (!p.is) is = isUydur(p.ileri[0], p.n, rs);
  return { ...p, is, rs };
}

// 1N4007: tipik ileri eğri. Noktalar: 0,60 V'ta 50 µA (tipik ileri eğrinin okunan noktası) ve 1 A'de 0,93 V (onsemi 1N4007 datasheet'i, tipik).
// "En çok 1,1 V" satırı bir üst sınır, eğri değil; uydurmada kullanılmıyor. Rs = 0,03 Ω tipik değer (datasheet'te yok).
// n = 1,8 ile iki nokta Rs'yi eksi çıkarıyordu (−0,13 Ω), fiziksel değil; bu yüzden n ve Is iki noktadan, Rs sabit alınarak çıkarılıyor.
const IKI_4007 = ikiN([0.6, 50e-6], [0.93, 1], 0.03);
const D1N4007 = kur({
  id: 'redresor',
  parca: '1N4007 (Vishay; tipik VF: onsemi)',
  baglanti: 'https://www.onsemi.com/download/data-sheet/pdf/1n4001-d.pdf',
  n: IKI_4007.n,
  is: IKI_4007.is,
  rs: 0.03,
  phi0: 0,
  na: 1e26, // 1e20 cm^-3: yoğun katkılı anot yüzeyi (tipik)
  nd: 1e20, // 1e14 cm^-3 taban (tipik)
  kacak: { ir: 5e-6, vr: 1000 },
  delinme: { vb: 1100, it: 1e-4, kose: 15, rd: 20 },
  ileri: [[0.93, 1]],
  tipik: ['Rs', 'katkı yoğunlukları', 'delinme eğrisi', '0,60 V noktası (tipik ileri eğriden okundu)'],
});
D1N4007.phi0 = vbi(D1N4007);

// 1N4733A Zener (1 W): Vz 5,1 V @ 49 mA, Zzt 7 Ω max, VF 1,2 V @ 200 mA
const ZT = 7;
const D1N4733A = kur({
  id: 'zener',
  parca: '1N4733A (Vishay, Diodes Inc., onsemi aynı değerler)',
  baglanti: 'https://www.farnell.com/datasheets/4744121.pdf',
  n: 1.9,
  rs: 0.5,
  phi0: 0.72,
  na: 1e25,
  nd: 1e25, // ağır katkılı: ince eklem, tünelleme ağır basıyor (tipik)
  kacak: { ir: 10e-6, vr: 1 },
  delinme: { vb: 5.1, it: 49e-3, kose: ZT * 49e-3, rd: ZT },
  ileri: [[1.2, 0.2]],
  tipik: ['n', 'Rs', 'katkı yoğunlukları', 'Φ0'],
});

// 1N5819 Schottky (onsemi): 0,34 V @ 0,1 A ve 0,9 V @ 3 A; n = 1,1 sabit
const D1N5819 = kur(
  {
    id: 'schottky',
    parca: '1N5819 (onsemi)',
    baglanti: 'https://www.onsemi.com/pdf/datasheet/1n5817-d.pdf',
    n: 1.1,
    phi0: 0.6,
    na: 1e30, // metal: p tarafı yok sayılır
    nd: 1e22, // 1e16 cm^-3 (tipik)
    kacak: { ir: 1e-3, vr: 40 },
    delinme: DELINME_YOK(45),
    ileri: [[0.34, 0.1], [0.9, 3]],
    tipik: ['n', 'Φ0', 'katkı yoğunluğu', 'delinme eğrisi'],
  },
  [[0.34, 0.1], [0.9, 3]],
);

// DB107 köprü (Rectron): her kol 1N4007 gibi, VF en çok 1,1 V @ 1 A
const DB107 = { ...D1N4007, id: 'kopru' as DiyotId, parca: 'DB107 (Rectron), dört kol', baglanti: 'https://www.mouser.com/datasheet/2/345/db101_107-32844.pdf' };

// SMBJ12A TVS (onsemi): VRWM 12 V, VBR 13,2–14,3 V @ 1 mA, IR 5 µA @ 12 V, VC 19,9 V @ 30,2 A
const VBR = 13.75; // tipik, @ 1 mA
const TVS_KOSE = (VBR - 12) / Math.log(1e-3 / 5e-6);
const D_SMBJ12A = kur({
  id: 'tvs',
  parca: 'SMBJ12A (onsemi)',
  baglanti: 'https://www.onsemi.com/download/data-sheet/pdf/smbj12aont3-d.pdf',
  n: 1.9,
  rs: 0.05,
  phi0: 0.72,
  na: 1e25,
  nd: 1e24,
  kacak: { ir: 5e-6, vr: 12 },
  delinme: { vb: VBR, it: 1e-3, kose: TVS_KOSE, rd: (19.9 - VBR) / (30.2 - 1e-3) },
  ileri: [[3.5, 30]],
  tipik: ['n', 'Rs', 'katkı yoğunlukları', 'ileri uç (VF en çok 3,5 V @ 30 A)'],
});

export const PARCALAR: Record<DiyotId, DiyotPar> = {
  redresor: D1N4007,
  zener: D1N4733A,
  schottky: D1N5819,
  kopru: DB107,
  tvs: D_SMBJ12A,
};

// ---------- Küçük yardımcılar (sahne için) ----------

/** Tohumlu rastgele (mulberry32) */
export function rng(tohum: number) {
  let a = tohum >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Beklenen sayısı lambda olan Poisson örneği (küçük lambda: Knuth, büyük: normal yaklaşık) */
export function poisson(lambda: number, r: () => number): number {
  if (lambda <= 0) return 0;
  if (lambda > 40) {
    const u1 = Math.max(r(), 1e-12);
    const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * r());
    return Math.max(0, Math.round(lambda + Math.sqrt(lambda) * z));
  }
  const L = Math.exp(-lambda);
  let k = 0;
  let p = 1;
  do {
    k++;
    p *= r();
  } while (p > L);
  return k - 1;
}

/** Üstel (Boltzmann kuyruğu) ısıl enerji örneği, eV: ortalama Vt */
export function isilEnerji(r: () => number, T = 300): number {
  return -vt(T) * Math.log(Math.max(r(), 1e-12));
}
