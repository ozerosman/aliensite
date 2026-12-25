// BOBİN AİLESİNİN HESABI (v0.34.1). Saf sayı işi: Three.js ve DOM yok, testler doğrudan bunu çağırır.
// Geometri: bobin.aile.ts. Veri (ad, etiket, kaydırıcı): bobin.tanim.ts. Her değer SI birimindedir (metre, amper, volt, henry).
import { birimYaz, ondalik } from './direnc-fizik.ts';
import { rk4 } from '../sim/ode.ts';

export { ondalik };
export const MU0 = 4e-7 * Math.PI;
export const henryYaz = (L: number) => birimYaz(L, 'H');
export const akimYaz = (i: number) => birimYaz(i, 'A');
export const voltYaz = (V: number) => birimYaz(V, 'V');
export const akiYaz = (l: number) => birimYaz(l, 'Wb');
export const jul = (E: number) => birimYaz(E, 'J');

// ---------------------------------------------------------------- Boyutlardan endüktans
/** Uzun solenoit: L = μ0 μ N² A / l. Kısa bobinde yaklaşık (uç etkisi yok); sayfada "temsilî" diye geçer. */
export const solenoitL = (N: number, A: number, l: number, mu = 1) => (MU0 * mu * N * N * A) / l;

/**
 * Çubuk çekirdeğin demanyetizasyon çarpanı D (uzun ekseni boyunca). Çubuğu, boyu/çapı m = l/d olan
 * uzun elipsoit sayarız; kapalı bir ifadesi var: m→∞ için D ≈ (ln 2m − 1)/m², m = 1 (küre) için D = 1/3.
 */
export function demanyetizasyon(m: number): number {
  if (m < 1.0005) return 1 / 3;
  const s = Math.sqrt(m * m - 1);
  return ((m / s) * Math.log(m + s) - 1) / (m * m - 1);
}
/** Çubuğun etkin geçirgenliği: malzemenin μr'si ne kadar büyük olursa olsun, alan çubuğun uçlarından havaya taşar. */
export const cubukMuEtkin = (mur: number, m: number) => 1 + (mur - 1) / (1 + demanyetizasyon(m) * (mur - 1));

/** Halka (toroid) çekirdek: içeride B = μ0 μr N I / (2π r), dışarıda ≈ 0 */
export const toroidB = (N: number, I: number, mur: number, r: number) => (MU0 * mur * N * I) / (2 * Math.PI * r);

// ---------------------------------------------------------------- Doyan çekirdek (tanh modeli)
/**
 * B = Bs·tanh(H/Hs): küçük H'de B = μ0 μi H, büyük H'de Bs'te düzleşir. Akım H ile orantılıdır (H = N i / le),
 * demek ki λ(i) = N·B·A = L0·Isat·tanh(i/Isat). Burada x = i/Isat = H/Hs.
 * Çekirdek bilgisi: L0 (küçük akımdaki endüktans), Isat (alanın Hs'e ulaştığı akım), lamS = L0·Isat (doyum akısı).
 */
export interface Cekirdek { N: number; Ae: number; le: number; mui: number; Bs: number; Hs: number; L0: number; Isat: number; lamS: number }
export function cekirdekKur(a: { N: number; Ae: number; le: number; mui: number; Bs: number }): Cekirdek {
  const L0 = solenoitL(a.N, a.Ae, a.le, a.mui);
  const Hs = a.Bs / (MU0 * a.mui);
  const Isat = Number.isFinite(Hs) ? (Hs * a.le) / a.N : Infinity;
  return { ...a, Hs, L0, Isat, lamS: L0 * Isat };
}
const dogrusal = (c: Cekirdek) => !Number.isFinite(c.Isat);
const lnCosh = (x: number) => { const a = Math.abs(x); return a + Math.log1p(Math.exp(-2 * a)) - Math.LN2; };
/** x = i / Isat: çekirdeğin B–H eğrisindeki yeri (0 = başlangıç, 1 = H = Hs, ≫1 = doymuş) */
export const konum = (c: Cekirdek, i: number) => (dogrusal(c) ? 0 : i / c.Isat);
/** B/Bs; hava çekirdekte doyma yok, B ≈ μ0 H orantılı kalır, burada 0 döner */
export const bOran = (c: Cekirdek, i: number) => (dogrusal(c) ? 0 : Math.tanh(i / c.Isat));
/** Çekirdekteki (hava çekirdekte eksendeki) akı yoğunluğu B (T); B = Bs·tanh(H/Hs), hava çekirdekte μ0 N i / l */
export const Bnet = (c: Cekirdek, i: number) => (dogrusal(c) ? (MU0 * c.mui * c.N * i) / c.le : c.Bs * Math.tanh(i / c.Isat));
/** Bağlaşan akı λ = N·Φ (Wb) */
export const aki = (c: Cekirdek, i: number) => (dogrusal(c) ? c.L0 * i : c.lamS * Math.tanh(i / c.Isat));
/** Diferansiyel endüktans L_d = dλ/di: gerilim v = L_d · di/dt'yi bu verir */
export const Ld = (c: Cekirdek, i: number) => (dogrusal(c) ? c.L0 : c.L0 / Math.cosh(i / c.Isat) ** 2);
/** Kiriş endüktansı λ/i (i = 0'da L0'a gider) */
export const Lkiris = (c: Cekirdek, i: number) => (Math.abs(i) < 1e-12 * (Number.isFinite(c.Isat) ? c.Isat : 1) ? c.L0 : aki(c, i) / i);
/** Depolanan enerji E = ∫ i dλ. Doğrusalda ½ L0 i²; doymada daha az: aynı akımda alan artık o kadar yük taşımıyor. */
export function enerji(c: Cekirdek, i: number): number {
  if (dogrusal(c)) return 0.5 * c.L0 * i * i;
  const x = i / c.Isat;
  return c.L0 * c.Isat * c.Isat * (x * Math.tanh(x) - lnCosh(x));
}
/** Sabit V gerilimi uygulanınca akım: v = L_d di/dt'yi çözer. Doğrusalda i = V t / L0 (düz çizgi), doymada eğri yukarı kıvrılır. */
export function sabitGerilimAkim(c: Cekirdek, V: number, t: number): number {
  if (dogrusal(c)) return (V * t) / c.L0;
  const u = (V * t) / c.lamS;
  return u >= 1 ? Infinity : c.Isat * Math.atanh(u);
}
/** Akısı λs'e ulaştıran süre: sonrası çekirdek doyar, akım patlar (devrede başka sınır yoksa). */
export const doymaSuresi = (c: Cekirdek, V: number) => (dogrusal(c) ? Infinity : c.lamS / V);

/** Ekranda ≈6 s süren akım yükselişi gerçekte bu kadar sürer: di/dt ve V = L di/dt bu gerçek süreyle hesaplanır. */
export const GERCEK_SURE = 200e-6;

// ---------------------------------------------------------------- Sayfada kullanılan temsilî parçalar
/**
 * Beş parçanın temsilî ölçüleri (SI). Model, testler ve sayfa aynı sayıları kullanır; gerçek bir katalog parçası değildir.
 * Doyma (Bs, μ) için tipik ferrit ve silisli çelik değerleri alındı; çubukta μr malzemenin, μ_etkin şeklin sonucudur.
 */
export const ORNEK = {
  hava: { N: 40, r: 5e-3, l: 20e-3 },
  cubuk: { N: 60, mur: 800, d: 8e-3, l: 50e-3, lw: 24e-3, Bs: 0.3 },
  toroid: { N: 40, R: 12e-3, rc: 4e-3, mur: 2000, Bs: 0.4 },
  smd: { N: 12, r: 1.7e-3, le: 6e-3, mui: 40, Bs: 0.35 },
  trafo: { N1: 500, Ae: 4e-4, le: 0.2, mui: 4000, Bs: 1.5, f: 50 },
};
export const havaCekirdek = () => cekirdekKur({ N: ORNEK.hava.N, Ae: Math.PI * ORNEK.hava.r ** 2, le: ORNEK.hava.l, mui: 1, Bs: Infinity });
export function cubukCekirdek(ferrit = true) {
  const o = ORNEK.cubuk, A = Math.PI * (o.d / 2) ** 2;
  return cekirdekKur({ N: o.N, Ae: A, le: o.lw, mui: ferrit ? cubukMuEtkin(o.mur, o.l / o.d) : 1, Bs: ferrit ? o.Bs : Infinity });
}
export const toroidCekirdek = () => cekirdekKur({ N: ORNEK.toroid.N, Ae: Math.PI * ORNEK.toroid.rc ** 2, le: 2 * Math.PI * ORNEK.toroid.R, mui: ORNEK.toroid.mur, Bs: ORNEK.toroid.Bs });
export const smdCekirdek = () => cekirdekKur({ N: ORNEK.smd.N, Ae: Math.PI * ORNEK.smd.r ** 2, le: ORNEK.smd.le, mui: ORNEK.smd.mui, Bs: ORNEK.smd.Bs });
export const trafoCekirdek = () => cekirdekKur({ N: ORNEK.trafo.N1, Ae: ORNEK.trafo.Ae, le: ORNEK.trafo.le, mui: ORNEK.trafo.mui, Bs: ORNEK.trafo.Bs });

// ---------------------------------------------------------------- Akımı aniden kesmek
export interface KesmeAyar { L: number; R: number; Vs: number; Cp: number; Vf: number; Rd: number }
export interface KesmeIz { t: number[]; i: number[]; v: number[]; tepe: number }
/** Anahtar kapalıyken kararlı akım */
export const kararliAkim = (a: KesmeAyar) => a.Vs / a.R;
/**
 * Koruma yok: anahtar açılınca bobin akımı düğümün parazit sığasına (Cp) dolar.
 * Enerji ½ L I0² → ½ Cp u² (u = v − Vs); tepe: Vs + √(Vs² + I0² L/Cp). Direnç ihmal edilirse tam, çok az düşer.
 */
export const kesmeTepesi = (a: KesmeAyar) => a.Vs + Math.sqrt(a.Vs ** 2 + (kararliAkim(a) ** 2 * a.L) / a.Cp);
/** Çalkalanma periyodu 2π√(L Cp) */
export const kesmePeriyodu = (a: KesmeAyar) => 2 * Math.PI * Math.sqrt(a.L * a.Cp);
/** Koruma yok: L i' = Vs − R i − v, Cp v' = i; başlangıç i = I0, v = 0 (RK4) */
export function kesmeKorumasiz(a: KesmeAyar, tSon: number, n = 800): KesmeIz {
  const h = tSon / n;
  let y = [kararliAkim(a), 0];
  const f = (_t: number, s: number[]) => [(a.Vs - a.R * s[0] - s[1]) / a.L, s[0] / a.Cp];
  const iz: KesmeIz = { t: [0], i: [y[0]], v: [y[1]], tepe: 0 };
  for (let k = 1; k <= n; k++) {
    y = rk4(f, (k - 1) * h, y, h);
    iz.t.push(k * h); iz.i.push(y[0]); iz.v.push(y[1]);
    if (y[1] > iz.tepe) iz.tepe = y[1];
  }
  return iz;
}
/**
 * Koruma diyotu (bobine ters paralel: anot düğümde, katot Vs'de): düğüm Vs + Vf + Rd·i'de kenetlenir ve akım
 * L i' = −(R + Rd) i − Vf ile sönerek diyottan döner. Sıfıra inince diyot keser.
 */
export function kesmeDiyotlu(a: KesmeAyar, tSon: number, n = 800): KesmeIz {
  const Rt = a.R + a.Rd, I0 = kararliAkim(a), h = tSon / n;
  const akim = (t: number) => Math.max(0, (I0 + a.Vf / Rt) * Math.exp((-Rt * t) / a.L) - a.Vf / Rt);
  const iz: KesmeIz = { t: [], i: [], v: [], tepe: 0 };
  for (let k = 0; k <= n; k++) {
    const t = k * h, i = akim(t), v = i > 0 ? a.Vs + a.Vf + a.Rd * i : a.Vs;
    iz.t.push(t); iz.i.push(i); iz.v.push(v);
    if (v > iz.tepe) iz.tepe = v;
  }
  return iz;
}
/** Diyotlu sönmenin bitiş süresi: i(t) = 0 */
export const diyotSonum = (a: KesmeAyar) => { const Rt = a.R + a.Rd; return (a.L / Rt) * Math.log(1 + (kararliAkim(a) * Rt) / a.Vf); };

// ---------------------------------------------------------------- Trafo
export interface TrafoAyar { c: Cekirdek; N1: number; N2: number; V1: number; f: number; Rload: number; Idc: number }
export interface TrafoDurum { v1: number; v2: number; i1: number; i2: number; im: number; lam: number; phi: number; b: number }
/**
 * Birincil gerilim v1 = V1·sin(ωt). Akı gerilimin integrali: λ(t) = λdc − (V1/ω) cos ωt. λdc, birincilden akan
 * doğru akımın (Idc) çekirdekte bıraktığı akı. Mıknatıslanma akımı doymalı eğrinin tersidir: i_m = Isat·atanh(λ/λs).
 * İkincil: v2 = (N2/N1) v1, i2 = v2/R. Birincil akımı i1 = i_m + (N2/N1)·i2.
 */
export function trafoDurum(p: TrafoAyar, t: number): TrafoDurum {
  const w = 2 * Math.PI * p.f, n = p.N2 / p.N1, c = p.c;
  const lam = aki(c, p.Idc) - (p.V1 / w) * Math.cos(w * t);
  const v1 = p.V1 * Math.sin(w * t), v2 = n * v1, i2 = v2 / p.Rload;
  const im = dogrusal(c) ? lam / c.L0 : c.Isat * Math.atanh(Math.max(-0.999, Math.min(0.999, lam / c.lamS)));
  return { v1, v2, i1: im + n * i2, i2, im, lam, phi: lam / p.N1, b: dogrusal(c) ? 0 : Math.max(-0.999, Math.min(0.999, lam / c.lamS)) };
}
/** Doyma akısına ulaştıran birincil gerilim tepe değeri: V1 = ω λs */
export const trafoDoymaGerilimi = (p: TrafoAyar) => 2 * Math.PI * p.f * p.c.lamS;

// ---------------------------------------------------------------- LC ↔ yaylı kütle
export interface LcAyar { L: number; C: number; R: number }
/** LC: L q'' + R q' + q/C = 0. Durum [q, i]. */
export const lcTurev = (a: LcAyar) => (_t: number, s: number[]) => [s[1], -(a.R * s[1]) / a.L - s[0] / (a.L * a.C)];
/** Eşleme: x = γ q, v = γ i  ⇒  m = L/γ², k = 1/(C γ²), b = R/γ² (γ, C·m cinsinden uzunluk/yük) */
export interface YayAyar { m: number; k: number; b: number; gamma: number }
export const yayEsle = (a: LcAyar, gamma: number): YayAyar => ({ m: a.L / gamma ** 2, k: 1 / (a.C * gamma ** 2), b: a.R / gamma ** 2, gamma });
/** Yay: m x'' + b x' + k x = 0. Durum [x, v]. */
export const yayTurev = (y: YayAyar) => (_t: number, s: number[]) => [s[1], -(y.b * s[1]) / y.m - (y.k * s[0]) / y.m];
export const lcOmega = (a: LcAyar) => 1 / Math.sqrt(a.L * a.C);
/** Sönümlü açısal frekans √(ω0² − (R/2L)²); aşırı sönümlüde 0 */
export const lcOmegaSonumlu = (a: LcAyar) => { const w0 = lcOmega(a), g = a.R / (2 * a.L); return w0 > g ? Math.sqrt(w0 * w0 - g * g) : 0; };
