// Alan integrali tezgâhının saf hesap tarafı: DOM yok, Three.js yok; testler doğrudan bunu çağırır.
//
// Bir eğri = parçalar; her parça bir r(t), t ∈ [a, b] (kare yol dört parça, çember tek parça).
// Bir yüzey = parçalar; her parça bir r(u, v), u ∈ [u0, u1], v ∈ [v0, v1] (kapalı kutu altı parça).
// Yüzeyin normali parametre sırasından gelir: N = ∂r/∂u × ∂r/∂v. Hazır yüzeyler dışa (ya da
// yukarı) bakacak şekilde parametrelendi; "yönü ters çevir" u'yu tersine çevirerek normali döndürür.
//
// Çizgi integrali ∫ F · dr = ∫ F(r(t)) · r'(t) dt, skaler ∫ f ds = ∫ f(r(t)) |r'(t)| dt.
// Akı ∬ F · n dA = ∬ F(r(u, v)) · (∂r/∂u × ∂r/∂v) du dv. |r'(t)| ve |∂r/∂u × ∂r/∂v| v0.6'daki
// Jakobiyenin eğri ve yüzey hali: "unut" düğmesi onları 1 alır.
//
// Bütün integraller SAYISAL: tek katlılar uyarlamalı Gauss–Kronrod (integral.ts → integral1), yüzey
// integralleri iç içe, hacim integrali katliIntegral ile. Türevler (r', ∂r/∂u, div, curl) 5 noktalı
// merkezi farkla.
import { derle, MatHata, type Derlenmis, type Degerler } from '../mat/index.ts';
import { integral1, butceAc, katliIntegral, type Butce, type Kurulum, type ISistem } from './integral.ts';
import { nokta, boy, type V3 } from './koordinat.ts';
import type { Alan } from './alan.ts';

// ---------------------------------------------------------------------------------------------
//  Vektör yardımcıları
// ---------------------------------------------------------------------------------------------

const ekle = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const cikar = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const kat = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const capraz = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const sonluV = (a: V3) => Number.isFinite(a[0]) && Number.isFinite(a[1]) && Number.isFinite(a[2]);

/** Normal yönü iki açıyla: eğim (z ekseninden, derece) ve yön (x ekseninden, derece). */
export function normalYonu(egimDerece: number, yonDerece: number): V3 {
  const e = (egimDerece * Math.PI) / 180;
  const y = (yonDerece * Math.PI) / 180;
  return [Math.sin(e) * Math.cos(y), Math.sin(e) * Math.sin(y), Math.cos(e)];
}

/** n'ye dik iki birim vektör, e1 × e2 = n. n = ẑ iken e1 = x̂, e2 = ŷ (alışılmış yön). */
export function duzlemEksenleri(n: V3): [V3, V3] {
  const u = kat(n, 1 / boy(n));
  // ẑ'den n'ye en kısa dönüşle x̂ ve ŷ'yi taşı (n = ẑ'de değişmesin)
  const c = u[2];
  if (c < -1 + 1e-9) return [[1, 0, 0], [0, -1, 0]];
  const k = 1 / (1 + c);
  const e1: V3 = [1 - (u[0] * u[0]) * k, -(u[0] * u[1]) * k, -u[0]];
  const e2: V3 = [-(u[0] * u[1]) * k, 1 - (u[1] * u[1]) * k, -u[1]];
  return [e1, e2];
}

// ---------------------------------------------------------------------------------------------
//  Türevler
// ---------------------------------------------------------------------------------------------

/** Vektör değerli tek değişkenli fonksiyonun türevi, 5 noktalı merkezi fark (uçta tek yanlı). */
function vTurev(f: (t: number) => V3, t: number, h: number): V3 {
  const a = f(t + h);
  const b = f(t - h);
  const a2 = f(t + 2 * h);
  const b2 = f(t - 2 * h);
  const d: V3 = [0, 0, 0];
  for (let i = 0; i < 3; i++) d[i] = (-a2[i] + 8 * a[i] - 8 * b[i] + b2[i]) / (12 * h);
  if (sonluV(d)) return d;
  // Formül t'nin dışında tanımsızsa (ör. sqrt) tek yanlı dene
  const f0 = f(t);
  const ileri: V3 = [0, 0, 0];
  const geri: V3 = [0, 0, 0];
  for (let i = 0; i < 3; i++) {
    ileri[i] = (-3 * f0[i] + 4 * a[i] - a2[i]) / (2 * h);
    geri[i] = (3 * f0[i] - 4 * b[i] + b2[i]) / (2 * h);
  }
  return sonluV(ileri) ? ileri : geri;
}

/** F'nin Jacobi matrisi J[k][i] = ∂F_k/∂x_i (5 noktalı merkezi fark). */
function jacobi(F: (p: V3) => V3, p: V3): number[][] {
  const h = 1e-3 * Math.max(1, Math.abs(p[0]), Math.abs(p[1]), Math.abs(p[2]));
  const J = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  const q: V3 = [p[0], p[1], p[2]];
  for (let i = 0; i < 3; i++) {
    q[i] = p[i] + h;
    const a = F(q);
    q[i] = p[i] - h;
    const b = F(q);
    q[i] = p[i] + 2 * h;
    const a2 = F(q);
    q[i] = p[i] - 2 * h;
    const b2 = F(q);
    q[i] = p[i];
    for (let k = 0; k < 3; k++) J[k][i] = (-a2[k] + 8 * a[k] - 8 * b[k] + b2[k]) / (12 * h);
  }
  return J;
}

/** ∇ × F (sayısal). */
export function rotasyonel(F: (p: V3) => V3, p: V3): V3 {
  const J = jacobi(F, p);
  return [J[2][1] - J[1][2], J[0][2] - J[2][0], J[1][0] - J[0][1]];
}

/** ∇ · F (sayısal). */
export function diverjans(F: (p: V3) => V3, p: V3): number {
  const J = jacobi(F, p);
  return J[0][0] + J[1][1] + J[2][2];
}

// ---------------------------------------------------------------------------------------------
//  Eğri
// ---------------------------------------------------------------------------------------------

export interface EgriParca {
  r(t: number): V3;
  a: number;
  b: number;
}

export interface Egri {
  parcalar: EgriParca[];
  kapali: boolean;
  /** Her parçanın yaklaşık boyunun toplam boya oranı (boncuk eğri üstünde düzgün yürüsün diye). */
  paylar: number[];
}

/** Parçalardan eğri kurar: payları (yaklaşık boy oranlarını) hesaplar. */
export function egriKur(parcalar: EgriParca[], kapali?: boolean): Egri {
  const boylar = parcalar.map((p) => {
    let L = 0;
    let onceki = p.r(p.a);
    for (let i = 1; i <= 64; i++) {
      const s = p.r(p.a + ((p.b - p.a) * i) / 64);
      const d = boy(cikar(s, onceki));
      if (Number.isFinite(d)) L += d;
      onceki = s;
    }
    return L;
  });
  const top = boylar.reduce((a, b) => a + b, 0);
  const paylar = top > 0 ? boylar.map((L) => L / top) : parcalar.map(() => 1 / parcalar.length);
  const bas = parcalar[0].r(parcalar[0].a);
  const sonP = parcalar[parcalar.length - 1];
  const son = sonP.r(sonP.b);
  return { parcalar, kapali: kapali ?? (sonluV(bas) && boy(cikar(bas, son)) < 1e-9 * Math.max(1, boy(bas))), paylar };
}

/** r'(t), parçanın kendi parametresiyle. */
export function egriTurev(p: EgriParca, t: number): V3 {
  return vTurev(p.r, t, 1e-4 * Math.max(1, Math.abs(p.b - p.a)));
}

/** Global u ∈ [0, 1] → (parça, t). Parçalar boylarına göre pay alır. */
export function egriKonum(e: Egri, u: number): { parca: number; t: number } {
  let kalan = Math.min(1, Math.max(0, u));
  for (let i = 0; i < e.parcalar.length; i++) {
    const p = e.parcalar[i];
    const pay = e.paylar[i];
    if (kalan <= pay || i === e.parcalar.length - 1) {
      const k = pay > 0 ? Math.min(1, kalan / pay) : 1;
      return { parca: i, t: p.a + (p.b - p.a) * k };
    }
    kalan -= pay;
  }
  const s = e.parcalar.length - 1;
  return { parca: s, t: e.parcalar[s].b };
}

export const egriNokta = (e: Egri, u: number): V3 => {
  const { parca, t } = egriKonum(e, u);
  return e.parcalar[parca].r(t);
};

/** Eğrinin u'daki birim teğeti (yönlü). */
export function egriTegeti(e: Egri, u: number): V3 {
  const { parca, t } = egriKonum(e, u);
  const d = egriTurev(e.parcalar[parca], t);
  const L = boy(d);
  return L > 0 ? kat(d, 1 / L) : [0, 0, 0];
}

/** Yönü ters çevrilmiş eğri: r(a + b − t), parçalar da ters sırada. */
export function tersEgri(e: Egri): Egri {
  const parcalar = [...e.parcalar].reverse().map((p) => ({ a: p.a, b: p.b, r: (t: number) => p.r(p.a + p.b - t) }));
  return { parcalar, kapali: e.kapali, paylar: [...e.paylar].reverse() };
}

export interface IntegralSecenek {
  /** ∫ f ds'de |r'(t)|'yi, akıda |∂r/∂u × ∂r/∂v|'yi 1 al. */
  unut?: boolean;
  butce?: Butce;
}

export interface Deger {
  deger: number;
  /** Değerlendirme bütçesi bittiyse değer yaklaşık. */
  yaklasik: boolean;
}

/** Eğri üstündeki integrand: vektörde F · r', skalerde f |r'| (unut: f). */
function cizgiIntegrandi(alan: Alan, p: EgriParca, unut: boolean): (t: number) => number {
  if (alan.F) {
    const F = alan.F;
    return (t) => nokta(F(p.r(t)), egriTurev(p, t));
  }
  const f = alan.f!;
  return unut ? (t) => f(p.r(t)) : (t) => f(p.r(t)) * boy(egriTurev(p, t));
}

/** Vektörde ∫ F · dr (iş, dolaşım), skalerde ∫ f ds. */
export function cizgiIntegrali(alan: Alan, e: Egri, { unut = false, butce = butceAc(4e5) }: IntegralSecenek = {}): Deger {
  let top = 0;
  for (const p of e.parcalar) {
    top += integral1(cizgiIntegrandi(alan, p, unut), p.a, p.b, { gTol: 1e-10, mTol: 1e-13, enCok: 400, butce }).deger;
  }
  return { deger: top, yaklasik: butce.asildi };
}

// 8 noktalı Gauss–Legendre ([−1, 1]): parça parça birikim ve kutu/halka yüzleri için.
const GL8_X = [-0.9602898564975363, -0.7966664774136267, -0.5255324099163290, -0.1834346424956498, 0.1834346424956498, 0.5255324099163290, 0.7966664774136267, 0.9602898564975363];
const GL8_W = [0.1012285362903763, 0.2223810344533745, 0.3137066458778873, 0.3626837833783620, 0.3626837833783620, 0.3137066458778873, 0.2223810344533745, 0.1012285362903763];
function gl8(g: (x: number) => number, a: number, b: number): number {
  const m = (a + b) / 2;
  const h = (b - a) / 2;
  let t = 0;
  for (let i = 0; i < 8; i++) t += GL8_W[i] * g(m + h * GL8_X[i]);
  return t * h;
}

export interface Birikim {
  /** Global konum u ∈ [0, 1], K + 1 tane. */
  u: number[];
  /** Başından u'ya kadar biriken integral. */
  toplam: number[];
  /** u'daki yerel katkı yoğunluğu: vektörde F · T̂ (teğet bileşen), skalerde f. Renk için. */
  yogunluk: number[];
}

/**
 * Boncuk oynatıcısı için: eğri K küçük aralığa bölünür, her aralık 8 noktalı Gauss–Legendre ile
 * alınır, toplamlar birikir. K büyükken son toplam kesin değere çok yakın.
 */
export function birikim(alan: Alan, e: Egri, K = 240, { unut = false } = {}): Birikim {
  const u: number[] = [0];
  const toplam: number[] = [0];
  const yogunluk: number[] = [];
  // Her parçaya payına göre aralık (en az 4)
  const adetler = e.paylar.map((p) => Math.max(4, Math.round(K * p)));
  const topAdet = adetler.reduce((a, b) => a + b, 0);
  let birikmis = 0;
  let uSimdi = 0;
  const yerel = (p: EgriParca, t: number) => {
    if (alan.F) {
      const d = egriTurev(p, t);
      const L = boy(d);
      return L > 0 ? nokta(alan.F(p.r(t)), d) / L : 0;
    }
    return alan.f!(p.r(t));
  };
  e.parcalar.forEach((p, i) => {
    const n = adetler[i];
    const g = cizgiIntegrandi(alan, p, unut);
    if (i === 0) yogunluk.push(yerel(p, p.a));
    for (let j = 0; j < n; j++) {
      const t0 = p.a + ((p.b - p.a) * j) / n;
      const t1 = p.a + ((p.b - p.a) * (j + 1)) / n;
      const v = gl8(g, t0, t1);
      if (Number.isFinite(v)) birikmis += v;
      uSimdi += 1 / topAdet;
      u.push(Math.min(1, uSimdi));
      toplam.push(birikmis);
      yogunluk.push(yerel(p, t1));
    }
  });
  u[u.length - 1] = 1;
  return { u, toplam, yogunluk };
}

/** Birikim dizisinde u'daki değer (doğrusal ara değer). */
export function birikimde(b: Birikim, u: number): number {
  const n = b.u.length - 1;
  if (u <= 0) return 0;
  if (u >= 1) return b.toplam[n];
  let lo = 0;
  let hi = n;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (b.u[m] <= u) lo = m;
    else hi = m;
  }
  const k = (u - b.u[lo]) / (b.u[hi] - b.u[lo] || 1);
  return b.toplam[lo] + (b.toplam[hi] - b.toplam[lo]) * k;
}

export interface CizgiParcasi {
  bas: V3;
  son: V3;
  /** Parçanın katkısı: vektörde F(orta) · Δr, skalerde f(orta) |Δr| (unut: f(orta) Δt). */
  katki: number;
}

/** İki global konum arasında parametre farkı (∫ f dt için). */
function tFarki(e: Egri, u0: number, u1: number): number {
  const A = egriKonum(e, u0);
  const B = egriKonum(e, u1);
  if (A.parca === B.parca) return B.t - A.t;
  let d = e.parcalar[A.parca].b - A.t + (B.t - e.parcalar[B.parca].a);
  for (let i = A.parca + 1; i < B.parca; i++) d += e.parcalar[i].b - e.parcalar[i].a;
  return d;
}

/**
 * Eğri N doğru parçasına bölünür (kirişler); her parçanın katkısı ortasındaki alanla.
 * N arttıkça toplam kesin değere yaklaşır: v0.6'daki Riemann toplamının eğri hali.
 */
export function cizgiParcalari(alan: Alan, e: Egri, N: number, { unut = false } = {}): { parcalar: CizgiParcasi[]; toplam: number } {
  const parcalar: CizgiParcasi[] = [];
  let toplam = 0;
  let onceki = egriNokta(e, 0);
  for (let i = 1; i <= N; i++) {
    const s = egriNokta(e, i / N);
    const orta = egriNokta(e, (i - 0.5) / N);
    const dr = cikar(s, onceki);
    let katki: number;
    if (alan.F) katki = nokta(alan.F(orta), dr);
    else katki = alan.f!(orta) * (unut ? tFarki(e, (i - 1) / N, i / N) : boy(dr));
    if (!Number.isFinite(katki)) katki = NaN;
    parcalar.push({ bas: onceki, son: s, katki });
    toplam += katki;
    onceki = s;
  }
  return { parcalar, toplam };
}

/** Parça sayısı arttıkça toplam: yakınsama grafiği için. */
export function cizgiSerisi(alan: Alan, e: Egri, nEnCok = 64, { unut = false } = {}): { n: number; toplam: number }[] {
  const nler = [1, 2, 3, 4, 6, 8, 12, 16, 24, 32, 48, 64, 96, 128].filter((n) => n <= nEnCok);
  return nler.map((n) => ({ n, toplam: cizgiParcalari(alan, e, n, { unut }).toplam }));
}

// ---------------------------------------------------------------------------------------------
//  Yüzey
// ---------------------------------------------------------------------------------------------

export interface YuzeyParca {
  r(u: number, v: number): V3;
  u: [number, number];
  v: [number, number];
}

/** Kapalı yüzeyin içindeki hacim: bir koordinat kutusunun gerçek uzaya bükülmüş hali. */
export interface Govde {
  sistem: 'kartezyen' | 'silindirik' | 'kuresel';
  /** Sistemin değişkenleri sırasıyla (x y z | s φ z | r θ φ) sabit sınırlar. */
  sinir: [number, number][];
  /** Koordinat → gerçek nokta. */
  x(q: ArrayLike<number>): V3;
  /** dV = J dq1 dq2 dq3 */
  J(q: ArrayLike<number>): number;
  /** Nokta hacmin içinde mi? */
  icerir(p: V3): boolean;
}

export interface Yuzey {
  parcalar: YuzeyParca[];
  kapali: boolean;
  /** Yüzeyin sınır eğrisi (Stokes için); yoksa parametre dikdörtgeninin kenarları kullanılır. */
  sinir?: Egri;
  /** Kapalı yüzeyin içi (diverjans teoremi için). */
  govde?: Govde;
}

/** ∂r/∂u ve ∂r/∂v. */
export function yuzeyTurevleri(p: YuzeyParca, u: number, v: number): [V3, V3] {
  const hu = 1e-4 * Math.max(1, Math.abs(p.u[1] - p.u[0]));
  const hv = 1e-4 * Math.max(1, Math.abs(p.v[1] - p.v[0]));
  return [vTurev((x) => p.r(x, v), u, hu), vTurev((x) => p.r(u, x), v, hv)];
}

/** N = ∂r/∂u × ∂r/∂v: yönü normal, büyüklüğü yüzey elemanının alan çarpanı. */
export function yuzeyNormali(p: YuzeyParca, u: number, v: number): V3 {
  const [ru, rv] = yuzeyTurevleri(p, u, v);
  return capraz(ru, rv);
}

/** Normali ters çevrilmiş yüzey (u tersine). Sınır eğrisi de ters döner. */
export function tersYuzey(y: Yuzey): Yuzey {
  return {
    parcalar: y.parcalar.map((p) => ({ u: p.u, v: p.v, r: (u: number, v: number) => p.r(p.u[0] + p.u[1] - u, v) })),
    kapali: y.kapali,
    sinir: y.sinir ? tersEgri(y.sinir) : undefined,
    govde: y.govde,
  };
}

/** Parametre dikdörtgeninin kenarları, normalle sağ el yönünde: Stokes'un genel sınırı. */
export function parametreSiniri(y: Yuzey): Egri {
  const parcalar: EgriParca[] = [];
  for (const p of y.parcalar) {
    const [u0, u1] = p.u;
    const [v0, v1] = p.v;
    parcalar.push(
      { a: u0, b: u1, r: (t) => p.r(t, v0) },
      { a: v0, b: v1, r: (t) => p.r(u1, t) },
      { a: u0, b: u1, r: (t) => p.r(u0 + u1 - t, v1) },
      { a: v0, b: v1, r: (t) => p.r(u0, v0 + v1 - t) },
    );
  }
  return egriKur(parcalar, true);
}

/** Yüzeyin sınırı: hazır yüzeyde kendi eğrisi, değilse parametre kenarları. */
export const yuzeySiniri = (y: Yuzey): Egri => y.sinir ?? parametreSiniri(y);

/** ∬ g(r, N) du dv, iç içe uyarlamalı. */
function yuzeyToplami(y: Yuzey, g: (p: V3, N: V3) => number, butce: Butce): number {
  let top = 0;
  for (const par of y.parcalar) {
    const ic = (u: number) =>
      integral1((v) => g(par.r(u, v), yuzeyNormali(par, u, v)), par.v[0], par.v[1], { gTol: 1e-9, mTol: 1e-13, enCok: 60, butce }).deger;
    top += integral1(ic, par.u[0], par.u[1], { gTol: 1e-8, mTol: 1e-12, enCok: 60, butce }).deger;
  }
  return top;
}

/** Akı ∬ F · n dA. unut: yüzey elemanı çarpanı 1 alınır (F · n̂ du dv). */
export function aki(alan: Alan, y: Yuzey, { unut = false, butce = butceAc(6e5) }: IntegralSecenek = {}): Deger {
  const F = alan.F!;
  const g = unut
    ? (p: V3, N: V3) => {
        const L = boy(N);
        return L > 1e-14 ? nokta(F(p), N) / L : 0;
      }
    : (p: V3, N: V3) => nokta(F(p), N);
  return { deger: yuzeyToplami(y, g, butce), yaklasik: butce.asildi };
}

/** Rotasyonel akısı ∬ (∇ × F) · n dA. */
export function rotasyonelAkisi(alan: Alan, y: Yuzey, { butce = butceAc(1.2e5) }: IntegralSecenek = {}): Deger {
  const F = alan.F!;
  return { deger: yuzeyToplami(y, (p, N) => nokta(rotasyonel(F, p), N), butce), yaklasik: butce.asildi };
}

/** Yüzeyin alanı ∬ |N| du dv. */
export function yuzeyAlani(y: Yuzey): number {
  return yuzeyToplami(y, (_p, N) => boy(N), butceAc(2e5));
}

export interface Yama {
  /** Hangi parça, parametre aralıkları. */
  parca: number;
  u: [number, number];
  v: [number, number];
  /** Ortadaki nokta ve N (Δu Δv ile çarpılmamış). */
  merkez: V3;
  N: V3;
  /** Kenar uzunlukları |∂r/∂u| Δu, |∂r/∂v| Δv ve alanı |N| Δu Δv. */
  kenarU: number;
  kenarV: number;
  alan: number;
  /** Katkı: F(orta) · N Δu Δv (unut: F · n̂ Δu Δv; rot: (∇×F) · N Δu Δv). */
  katki: number;
}

/**
 * Her parça n × n yamaya bölünür; her yamanın katkısı ortasındaki değerle (orta nokta kuralı).
 * n arttıkça toplam kesin değere yaklaşır.
 */
export function yamalar(alan: Alan, y: Yuzey, n: number, { unut = false, rot = false } = {}): { yamalar: Yama[]; toplam: number } {
  const F = alan.F!;
  const liste: Yama[] = [];
  let toplam = 0;
  y.parcalar.forEach((par, pi) => {
    const du = (par.u[1] - par.u[0]) / n;
    const dv = (par.v[1] - par.v[0]) / n;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const u = par.u[0] + (i + 0.5) * du;
        const v = par.v[0] + (j + 0.5) * dv;
        const merkez = par.r(u, v);
        const [ru, rv] = yuzeyTurevleri(par, u, v);
        const N = capraz(ru, rv);
        const L = boy(N);
        const alanY = Math.abs(L * du * dv);
        const vek = rot ? rotasyonel(F, merkez) : F(merkez);
        let katki = unut ? (L > 1e-14 ? (nokta(vek, N) / L) * du * dv : 0) : nokta(vek, N) * du * dv;
        if (!Number.isFinite(katki)) katki = NaN;
        liste.push({
          parca: pi,
          u: [par.u[0] + i * du, par.u[0] + (i + 1) * du],
          v: [par.v[0] + j * dv, par.v[0] + (j + 1) * dv],
          merkez,
          N,
          kenarU: Math.abs(boy(ru) * du),
          kenarV: Math.abs(boy(rv) * dv),
          alan: alanY,
          katki,
        });
        toplam += katki;
      }
  });
  return { yamalar: liste, toplam };
}

export function yamaSerisi(alan: Alan, y: Yuzey, nEnCok = 24, secenek: { unut?: boolean; rot?: boolean } = {}): { n: number; toplam: number }[] {
  const nler = [1, 2, 3, 4, 6, 8, 12, 16, 24, 32].filter((n) => n <= nEnCok);
  return nler.map((n) => ({ n, toplam: yamalar(alan, y, n, secenek).toplam }));
}

// ---------------------------------------------------------------------------------------------
//  Stokes: küçük halkalar
// ---------------------------------------------------------------------------------------------

export interface Halka {
  parca: number;
  u: [number, number];
  v: [number, number];
  merkez: V3;
  N: V3;
  /** Yamanın kenarı boyunca dolaşım (normalle sağ el yönünde). */
  dolasim: number;
}

/**
 * Yüzey m × m yamaya bölünür; her yamanın kenarında dolaşım. Komşu iki yama ortak kenarı ters
 * yönde dolaşır, o kenarların katkısı birbirini götürür: toplam = dış sınırdaki dolaşım.
 */
export function halkalar(alan: Alan, y: Yuzey, m: number): { halkalar: Halka[]; toplam: number; icKenarEnBuyuk: number } {
  const F = alan.F!;
  const liste: Halka[] = [];
  let toplam = 0;
  /** Bir kenar boyunca ∫ F · dr (8 noktalı GL, 2 alt aralık). */
  const kenar = (r: (t: number) => V3, a: number, b: number) => {
    const h = 1e-4 * Math.max(1, Math.abs(b - a));
    const g = (t: number) => nokta(F(r(t)), vTurev(r, t, h));
    const m2 = (a + b) / 2;
    return gl8(g, a, m2) + gl8(g, m2, b);
  };
  let icKenarEnBuyuk = 0;
  y.parcalar.forEach((par, pi) => {
    const du = (par.u[1] - par.u[0]) / m;
    const dv = (par.v[1] - par.v[0]) / m;
    // v sabit kenarlar (u yönünde) ve u sabit kenarlar (v yönünde), her biri bir kez hesaplanır
    const uKenar: number[][] = []; // [j][i]: v = v0 + j dv, u ∈ [u_i, u_i+1]
    const vKenar: number[][] = []; // [i][j]: u = u0 + i du, v ∈ [v_j, v_j+1]
    for (let j = 0; j <= m; j++) {
      uKenar.push([]);
      const v = par.v[0] + j * dv;
      for (let i = 0; i < m; i++) uKenar[j].push(kenar((t) => par.r(t, v), par.u[0] + i * du, par.u[0] + (i + 1) * du));
    }
    for (let i = 0; i <= m; i++) {
      vKenar.push([]);
      const u = par.u[0] + i * du;
      for (let j = 0; j < m; j++) vKenar[i].push(kenar((t) => par.r(u, t), par.v[0] + j * dv, par.v[0] + (j + 1) * dv));
    }
    for (let j = 1; j < m; j++) for (let i = 0; i < m; i++) icKenarEnBuyuk = Math.max(icKenarEnBuyuk, Math.abs(uKenar[j][i]) || 0);
    for (let i = 1; i < m; i++) for (let j = 0; j < m; j++) icKenarEnBuyuk = Math.max(icKenarEnBuyuk, Math.abs(vKenar[i][j]) || 0);
    for (let i = 0; i < m; i++)
      for (let j = 0; j < m; j++) {
        // alt (u ileri) + sağ (v ileri) − üst (u ileri) − sol (v ileri)
        const d = uKenar[j][i] + vKenar[i + 1][j] - uKenar[j + 1][i] - vKenar[i][j];
        const u = par.u[0] + (i + 0.5) * du;
        const v = par.v[0] + (j + 0.5) * dv;
        liste.push({
          parca: pi,
          u: [par.u[0] + i * du, par.u[0] + (i + 1) * du],
          v: [par.v[0] + j * dv, par.v[0] + (j + 1) * dv],
          merkez: par.r(u, v),
          N: yuzeyNormali(par, u, v),
          dolasim: d,
        });
        if (Number.isFinite(d)) toplam += d;
      }
  });
  return { halkalar: liste, toplam, icKenarEnBuyuk };
}

// ---------------------------------------------------------------------------------------------
//  Diverjans teoremi: hacim integrali ve küçük kutular
// ---------------------------------------------------------------------------------------------

const GOVDE_ADLARI: Record<Govde['sistem'], string[]> = { kartezyen: ['x', 'y', 'z'], silindirik: ['s', 'φ', 'z'], kuresel: ['r', 'θ', 'φ'] };

/** Gövdede h'nin hacim integrali için Kurulum (integral.ts'teki katliIntegral bunu alır). */
export function hacimKurulumu(g: Govde, h: (p: V3) => number): Kurulum {
  const adlar = GOVDE_ADLARI[g.sistem];
  const sira = [0, 1, 2];
  const sinirlar: Record<string, [string, string]> = {};
  adlar.forEach((a, i) => (sinirlar[a] = [String(g.sinir[i][0]), String(g.sinir[i][1])]));
  return {
    tanim: { katlilik: 3, sistem: g.sistem as ISistem, f: '', sira: adlar, sinirlar },
    katlilik: 3,
    sistem: g.sistem as ISistem,
    adlar,
    sira,
    f: (q) => h(g.x(q)),
    J: (q) => g.J(q),
    sinir: (seviye) => g.sinir[sira[seviye]],
    sinirTex: g.sinir.map(([a, b]) => [String(a), String(b)] as [string, string]),
    fTex: '',
    kartezyen: (q, c = [0, 0, 0]) => {
      const p = g.x(q);
      c[0] = p[0];
      c[1] = p[1];
      c[2] = p[2];
      return c;
    },
  };
}

/** ∭ ∇ · F dV, katliIntegral ile (Jakobiyen gövdenin kendi J'si). */
export function hacimIntegrali(alan: Alan, g: Govde, butce: Butce = butceAc(2.5e4)): Deger {
  const F = alan.F!;
  const k = hacimKurulumu(g, (p) => diverjans(F, p));
  const s = katliIntegral(k, { butce });
  // Sonuç 0'a yakınken göreli tolerans hiç sağlanmaz, bütçe biter; o zaman hatayı integrandın
  // tipik büyüklüğüne (∭ |div F| kaba tahmini) göre değerlendir.
  let olcek = 0;
  const n = 5;
  for (let a = 0; a < n; a++)
    for (let b = 0; b < n; b++)
      for (let c = 0; c < n; c++) {
        const q = [a, b, c].map((x, i) => g.sinir[i][0] + ((g.sinir[i][1] - g.sinir[i][0]) * (x + 0.5)) / n);
        const v = Math.abs(k.f(q) * k.J(q));
        if (Number.isFinite(v)) olcek += v;
      }
  olcek *= g.sinir.reduce((t, [lo, hi]) => t * (hi - lo), 1) / n ** 3;
  return { deger: s.deger, yaklasik: s.yaklasik && !(s.hata <= 1e-7 * Math.max(olcek, Math.abs(s.deger), 1e-12)) };
}

/** Gövdenin hacmi. */
export const hacim = (g: Govde) => katliIntegral(hacimKurulumu(g, () => 1)).deger;

export interface Hucre {
  /** Koordinat aralıkları. */
  alt: number[];
  ust: number[];
  /** Hücrenin ortası (gerçek uzayda). */
  merkez: V3;
  /** Hücreden çıkan net akı (≈ div F · dV). */
  aki: number;
}

/** Koordinat kutusunun bir yüzünden çıkan akı (4×4 değil 8×8 GL; yüz koordinat yüzeyi). */
function hucreYuzAkisi(F: (p: V3) => V3, g: Govde, alt: number[], ust: number[], i: number, isaret: 1 | -1): number {
  const j = (i + 1) % 3;
  const k = (i + 2) % 3;
  const q = [0, 0, 0];
  q[i] = isaret > 0 ? ust[i] : alt[i];
  const hj = 1e-4 * Math.max(1, ust[j] - alt[j]);
  const hk = 1e-4 * Math.max(1, ust[k] - alt[k]);
  const r = (a: number, b: number): V3 => {
    const qq = [0, 0, 0];
    qq[i] = q[i];
    qq[j] = a;
    qq[k] = b;
    return g.x(qq);
  };
  const ic = (a: number) =>
    gl8((b) => {
      const da = vTurev((x) => r(x, b), a, hj);
      const db = vTurev((x) => r(a, x), b, hk);
      // q_j × q_k sırası sağ el: (i, j, k) döngüsel
      return nokta(F(r(a, b)), capraz(da, db));
    }, alt[k], ust[k]);
  return isaret * gl8(ic, alt[j], ust[j]);
}

/**
 * Hacmi koordinatlarında m × m × m hücreye böler; her hücreden çıkan net akı. Komşu hücrelerin ortak
 * yüzündeki akı birinde +, ötekinde − sayılır: hepsinin toplamı = dış yüzeyden çıkan akı.
 */
export function hucreler(alan: Alan, g: Govde, m: number): { hucreler: Hucre[]; toplam: number; icYuzEnBuyuk: number } {
  const F = alan.F!;
  const d = g.sinir.map(([a, b]) => (b - a) / m);
  const liste: Hucre[] = [];
  let toplam = 0;
  let icYuzEnBuyuk = 0;
  // Ortak yüzleri bir kez hesapla: yuz[i][a][b][c] = q_i yönündeki yüz (alt köşe indeksiyle)
  const anahtar = (i: number, a: number, b: number, c: number) => `${i}:${a}:${b}:${c}`;
  const yuzler = new Map<string, number>();
  const yuz = (i: number, idx: number[]) => {
    const k = anahtar(i, idx[0], idx[1], idx[2]);
    let v = yuzler.get(k);
    if (v === undefined) {
      const alt = idx.map((n, s) => g.sinir[s][0] + n * d[s]);
      const ust = alt.map((x, s) => x + d[s]);
      // idx[i] düzlemindeki yüz, +q_i yönünde (hücrenin "alt" yüzü olarak alt[i]'de)
      v = hucreYuzAkisi(F, g, alt, ust, i, -1) * -1;
      if (!Number.isFinite(v)) v = NaN;
      yuzler.set(k, v);
    }
    return v;
  };
  for (let a = 0; a < m; a++)
    for (let b = 0; b < m; b++)
      for (let c = 0; c < m; c++) {
        const idx = [a, b, c];
        let net = 0;
        for (let i = 0; i < 3; i++) {
          const ust = [...idx];
          ust[i] += 1;
          // + yüz: idx[i] + 1 düzlemindeki +q_i akısı; − yüz: idx[i] düzlemindeki, ters işaretle
          net += yuz(i, ust) - yuz(i, idx);
          if (idx[i] > 0) icYuzEnBuyuk = Math.max(icYuzEnBuyuk, Math.abs(yuz(i, idx)) || 0);
        }
        const alt = idx.map((n, s) => g.sinir[s][0] + n * d[s]);
        const ust = alt.map((x, s) => x + d[s]);
        liste.push({ alt, ust, merkez: g.x(alt.map((x, s) => (x + ust[s]) / 2)), aki: net });
        if (Number.isFinite(net)) toplam += net;
      }
  return { hucreler: liste, toplam, icYuzEnBuyuk };
}

// ---------------------------------------------------------------------------------------------
//  Tekil yer kontrolü
// ---------------------------------------------------------------------------------------------

const tekilMi = (v: V3) => !sonluV(v) || boy(v) > 1e9;

/** F eğrinin üstünde bir yerde sonsuz mu? */
export function egriTekil(alan: Alan, e: Egri, n = 400): boolean {
  const g = alan.F ? (p: V3) => tekilMi(alan.F!(p)) : (p: V3) => !(Math.abs(alan.f!(p)) < 1e9);
  for (let i = 0; i <= n; i++) if (g(egriNokta(e, i / n))) return true;
  return false;
}

/** F yüzeyin üstünde bir yerde sonsuz mu? Izgara kenarları da (kutup, merkez) dahil. */
export function yuzeyTekil(alan: Alan, y: Yuzey, n = 40): boolean {
  const F = alan.F!;
  for (const par of y.parcalar)
    for (let i = 0; i <= n; i++)
      for (let j = 0; j <= n; j++) {
        const u = par.u[0] + ((par.u[1] - par.u[0]) * i) / n;
        const v = par.v[0] + ((par.v[1] - par.v[0]) * j) / n;
        if (tekilMi(F(par.r(u, v)))) return true;
      }
  return false;
}

/**
 * F hacmin içinde bir yerde sonsuz mu? Koordinat ızgarası, orijin ve z ekseni (1/r ve 1/s türü
 * alanların tekil yerleri) denenir. Tekilse nerede olduğunu söyler.
 */
export function govdeTekil(alan: Alan, g: Govde, n = 12): string | null {
  const F = alan.F!;
  if (g.icerir([0, 0, 0]) && tekilMi(F([0, 0, 0]))) return 'orijinde';
  for (let k = -40; k <= 40; k++) {
    const p: V3 = [0, 0, k * 0.1];
    if (g.icerir(p) && tekilMi(F(p))) return 'z ekseninde';
  }
  for (let a = 0; a <= n; a++)
    for (let b = 0; b <= n; b++)
      for (let c = 0; c <= n; c++) {
        const q = [a, b, c].map((x, s) => g.sinir[s][0] + ((g.sinir[s][1] - g.sinir[s][0]) * x) / n);
        if (tekilMi(F(g.x(q)))) return 'hacmin içinde bir yerde';
      }
  return null;
}

// ---------------------------------------------------------------------------------------------
//  Hazır şekiller
// ---------------------------------------------------------------------------------------------

export type Mod = 'cizgi' | 'aki' | 'stokes' | 'diverjans';

export interface ParamTanim {
  ad: string;
  /** Panelde görünen ad (düz yazı). */
  etiket: string;
  min: number;
  max: number;
  adim: number;
  birim?: string;
}

/** Bütün şekillerin ortak parametreleri: şekil değişince aynı adlı değerler korunur. */
export const PARAMLAR: Record<string, ParamTanim & { varsayilan: number }> = {
  cx: { ad: 'cx', etiket: 'merkez x', min: -2, max: 2, adim: 0.05, varsayilan: 0 },
  cy: { ad: 'cy', etiket: 'merkez y', min: -2, max: 2, adim: 0.05, varsayilan: 0 },
  cz: { ad: 'cz', etiket: 'merkez z', min: -2, max: 2, adim: 0.05, varsayilan: 0 },
  R: { ad: 'R', etiket: 'yarıçap', min: 0.2, max: 2.5, adim: 0.05, varsayilan: 1.5 },
  h: { ad: 'h', etiket: 'yükseklik', min: 0.2, max: 3, adim: 0.05, varsayilan: 1.5 },
  a: { ad: 'a', etiket: 'boy x', min: 0.2, max: 4, adim: 0.05, varsayilan: 2 },
  b: { ad: 'b', etiket: 'boy y', min: 0.2, max: 4, adim: 0.05, varsayilan: 2 },
  c: { ad: 'c', etiket: 'boy z', min: 0.2, max: 4, adim: 0.05, varsayilan: 2 },
  kenar: { ad: 'kenar', etiket: 'kenar', min: 0.2, max: 4, adim: 0.05, varsayilan: 2 },
  egim: { ad: 'egim', etiket: 'normal eğimi', min: 0, max: 180, adim: 1, birim: '°', varsayilan: 0 },
  yon: { ad: 'yon', etiket: 'normal yönü', min: 0, max: 360, adim: 1, birim: '°', varsayilan: 0 },
  Ax: { ad: 'Ax', etiket: 'A x', min: -2.5, max: 2.5, adim: 0.05, varsayilan: -1.5 },
  Ay: { ad: 'Ay', etiket: 'A y', min: -2.5, max: 2.5, adim: 0.05, varsayilan: -1 },
  Az: { ad: 'Az', etiket: 'A z', min: -2.5, max: 2.5, adim: 0.05, varsayilan: 0 },
  Bx: { ad: 'Bx', etiket: 'B x', min: -2.5, max: 2.5, adim: 0.05, varsayilan: 1.5 },
  By: { ad: 'By', etiket: 'B y', min: -2.5, max: 2.5, adim: 0.05, varsayilan: 1 },
  Bz: { ad: 'Bz', etiket: 'B z', min: -2.5, max: 2.5, adim: 0.05, varsayilan: 0.5 },
  bukum: { ad: 'bukum', etiket: 'ikinci yolun bükümü', min: -2, max: 2, adim: 0.05, varsayilan: 1.2 },
  adimS: { ad: 'adimS', etiket: 'tur başına yükselme', min: 0.1, max: 2, adim: 0.05, varsayilan: 0.6 },
  tur: { ad: 'tur', etiket: 'tur sayısı', min: 0.25, max: 5, adim: 0.25, varsayilan: 3 },
};

export type Degerler3 = Record<string, number>;
export const varsayilanParamlar = (): Degerler3 => Object.fromEntries(Object.entries(PARAMLAR).map(([k, v]) => [k, v.varsayilan]));

export interface EgriSekli {
  id: string;
  ad: string;
  params: string[];
  kur(p: Degerler3): { egri: Egri; ikinci?: Egri };
}

export interface YuzeySekli {
  id: string;
  ad: string;
  params: string[];
  kapali: boolean;
  /** Stokes'ta kapak olarak seçilebilir mi (sınırı R yarıçaplı çember)? */
  kapak?: boolean;
  kur(p: Degerler3): Yuzey;
}

const merkez = (p: Degerler3): V3 => [p.cx, p.cy, p.cz];

/** c merkezli, n'ye dik, R yarıçaplı çember; n'ye göre sağ el yönünde. */
export function cember(c: V3, R: number, n: V3): Egri {
  const [e1, e2] = duzlemEksenleri(n);
  return egriKur([{ a: 0, b: 2 * Math.PI, r: (t) => ekle(c, ekle(kat(e1, R * Math.cos(t)), kat(e2, R * Math.sin(t)))) }], true);
}

/** A'dan B'ye doğru parçası. */
export const dogru = (A: V3, B: V3): Egri => egriKur([{ a: 0, b: 1, r: (t) => ekle(A, kat(cikar(B, A), t)) }], false);

/** A'dan B'ye bükülmüş yol: doğrunun ortası, doğruya ve z'ye dik yönde (dikse x'e) "büküm" kadar kayar. */
export function bukukYol(A: V3, B: V3, bukum: number): Egri {
  const d = cikar(B, A);
  let w = capraz(d, [0, 0, 1]);
  if (boy(w) < 1e-9) w = capraz(d, [1, 0, 0]);
  w = kat(w, 1 / boy(w));
  return egriKur([{ a: 0, b: 1, r: (t) => ekle(ekle(A, kat(d, t)), kat(w, bukum * Math.sin(Math.PI * t) + 0.35 * bukum * Math.sin(2 * Math.PI * t))) }], false);
}

export const EGRILER: EgriSekli[] = [
  {
    id: 'dogru',
    ad: 'Doğru parçası (A → B)',
    params: ['Ax', 'Ay', 'Az', 'Bx', 'By', 'Bz'],
    kur: (p) => ({ egri: dogru([p.Ax, p.Ay, p.Az], [p.Bx, p.By, p.Bz]) }),
  },
  {
    id: 'cember',
    ad: 'Çember',
    params: ['cx', 'cy', 'cz', 'R', 'egim', 'yon'],
    kur: (p) => ({ egri: cember(merkez(p), p.R, normalYonu(p.egim, p.yon)) }),
  },
  {
    id: 'sarmal',
    ad: 'Sarmal',
    params: ['cx', 'cy', 'cz', 'R', 'adimS', 'tur'],
    kur: (p) => {
      const T = 2 * Math.PI * p.tur;
      const z0 = p.cz - (p.adimS * p.tur) / 2;
      return {
        egri: egriKur([{ a: 0, b: T, r: (t) => [p.cx + p.R * Math.cos(t), p.cy + p.R * Math.sin(t), z0 + (p.adimS * t) / (2 * Math.PI)] }], false),
      };
    },
  },
  {
    id: 'kare',
    ad: 'Kare yol',
    params: ['cx', 'cy', 'cz', 'kenar', 'egim', 'yon'],
    kur: (p) => {
      const c = merkez(p);
      const [e1, e2] = duzlemEksenleri(normalYonu(p.egim, p.yon));
      const k = p.kenar / 2;
      const kose = (a: number, b: number) => ekle(c, ekle(kat(e1, a * k), kat(e2, b * k)));
      const koseler = [kose(1, -1), kose(1, 1), kose(-1, 1), kose(-1, -1), kose(1, -1)];
      // Yarım kenardan başla ki çemberle aynı yerden (e1 ucundan) başlasın
      const parcalar: EgriParca[] = [];
      const bas = kose(1, 0);
      parcalar.push({ a: 0, b: 1, r: (t) => ekle(bas, kat(cikar(koseler[1], bas), t)) });
      for (let i = 1; i < 4; i++) {
        const A = koseler[i];
        const B = koseler[i + 1];
        parcalar.push({ a: 0, b: 1, r: (t) => ekle(A, kat(cikar(B, A), t)) });
      }
      parcalar.push({ a: 0, b: 1, r: (t) => ekle(koseler[0], kat(cikar(bas, koseler[0]), t)) });
      return { egri: egriKur(parcalar, true) };
    },
  },
  {
    id: 'iki-yol',
    ad: 'İki yol (A → B)',
    params: ['Ax', 'Ay', 'Az', 'Bx', 'By', 'Bz', 'bukum'],
    kur: (p) => {
      const A: V3 = [p.Ax, p.Ay, p.Az];
      const B: V3 = [p.Bx, p.By, p.Bz];
      return { egri: dogru(A, B), ikinci: bukukYol(A, B, p.bukum) };
    },
  },
];

/** Disk: (ρ, φ) parametreli, N = ρ n. */
function disk(c: V3, R: number, n: V3): YuzeyParca {
  const [e1, e2] = duzlemEksenleri(n);
  return { u: [0, R], v: [0, 2 * Math.PI], r: (r, f) => ekle(c, ekle(kat(e1, r * Math.cos(f)), kat(e2, r * Math.sin(f)))) };
}

/** Küre (θ, φ): N = R² sinθ r̂ (dışa). */
const kureParca = (c: V3, A: number, B: number, C: number, thetaUst = Math.PI): YuzeyParca => ({
  u: [0, thetaUst],
  v: [0, 2 * Math.PI],
  r: (t, f) => [c[0] + A * Math.sin(t) * Math.cos(f), c[1] + B * Math.sin(t) * Math.sin(f), c[2] + C * Math.cos(t)],
});

function kutuParcalari(c: V3, a: number, b: number, h: number): YuzeyParca[] {
  const [x0, x1] = [c[0] - a / 2, c[0] + a / 2];
  const [y0, y1] = [c[1] - b / 2, c[1] + b / 2];
  const [z0, z1] = [c[2] - h / 2, c[2] + h / 2];
  return [
    { u: [y0, y1], v: [z0, z1], r: (y, z) => [x1, y, z] }, // +x
    { u: [z0, z1], v: [y0, y1], r: (z, y) => [x0, y, z] }, // −x
    { u: [z0, z1], v: [x0, x1], r: (z, x) => [x, y1, z] }, // +y
    { u: [x0, x1], v: [z0, z1], r: (x, z) => [x, y0, z] }, // −y
    { u: [x0, x1], v: [y0, y1], r: (x, y) => [x, y, z1] }, // +z
    { u: [y0, y1], v: [x0, x1], r: (y, x) => [x, y, z0] }, // −z
  ];
}

/** Gövdeler (koordinat kutuları). */
const kureGovde = (c: V3, A: number, B: number, C: number): Govde => ({
  sistem: 'kuresel',
  sinir: [
    [0, 1],
    [0, Math.PI],
    [0, 2 * Math.PI],
  ],
  x: (q) => [c[0] + A * q[0] * Math.sin(q[1]) * Math.cos(q[2]), c[1] + B * q[0] * Math.sin(q[1]) * Math.sin(q[2]), c[2] + C * q[0] * Math.cos(q[1])],
  J: (q) => A * B * C * q[0] * q[0] * Math.sin(q[1]),
  icerir: (p) => ((p[0] - c[0]) / A) ** 2 + ((p[1] - c[1]) / B) ** 2 + ((p[2] - c[2]) / C) ** 2 < 1,
});

export const YUZEYLER: YuzeySekli[] = [
  {
    id: 'disk',
    ad: 'Disk',
    params: ['cx', 'cy', 'cz', 'R', 'egim', 'yon'],
    kapali: false,
    kapak: true,
    kur: (p) => {
      const n = normalYonu(p.egim, p.yon);
      return { parcalar: [disk(merkez(p), p.R, n)], kapali: false, sinir: cember(merkez(p), p.R, n) };
    },
  },
  {
    id: 'dikdortgen',
    ad: 'Dikdörtgen',
    params: ['cx', 'cy', 'cz', 'a', 'b', 'egim', 'yon'],
    kapali: false,
    kur: (p) => {
      const c = merkez(p);
      const [e1, e2] = duzlemEksenleri(normalYonu(p.egim, p.yon));
      return { parcalar: [{ u: [-p.a / 2, p.a / 2], v: [-p.b / 2, p.b / 2], r: (u, v) => ekle(c, ekle(kat(e1, u), kat(e2, v))) }], kapali: false };
    },
  },
  {
    id: 'yarim-kure',
    ad: 'Yarım küre',
    params: ['cx', 'cy', 'cz', 'R', 'egim', 'yon'],
    kapali: false,
    kapak: true,
    kur: (p) => {
      const c = merkez(p);
      const n = normalYonu(p.egim, p.yon);
      const [e1, e2] = duzlemEksenleri(n);
      const R = p.R;
      return {
        parcalar: [
          {
            u: [0, Math.PI / 2],
            v: [0, 2 * Math.PI],
            r: (t, f) => ekle(c, ekle(ekle(kat(e1, R * Math.sin(t) * Math.cos(f)), kat(e2, R * Math.sin(t) * Math.sin(f))), kat(n, R * Math.cos(t)))),
          },
        ],
        kapali: false,
        sinir: cember(c, R, n),
      };
    },
  },
  {
    id: 'paraboloit',
    ad: 'Paraboloit kapak',
    params: ['cx', 'cy', 'cz', 'R', 'h', 'egim', 'yon'],
    kapali: false,
    kapak: true,
    kur: (p) => {
      const c = merkez(p);
      const n = normalYonu(p.egim, p.yon);
      const [e1, e2] = duzlemEksenleri(n);
      const { R, h } = p;
      return {
        parcalar: [
          {
            u: [0, R],
            v: [0, 2 * Math.PI],
            r: (r, f) => ekle(c, ekle(ekle(kat(e1, r * Math.cos(f)), kat(e2, r * Math.sin(f))), kat(n, h * (1 - (r * r) / (R * R))))),
          },
        ],
        kapali: false,
        sinir: cember(c, R, n),
      };
    },
  },
  {
    id: 'silindir',
    ad: 'Silindir yan yüzü',
    params: ['cx', 'cy', 'cz', 'R', 'h', 'egim', 'yon'],
    kapali: false,
    kur: (p) => {
      const c = merkez(p);
      const n = normalYonu(p.egim, p.yon);
      const [e1, e2] = duzlemEksenleri(n);
      const { R, h } = p;
      return {
        parcalar: [{ u: [0, 2 * Math.PI], v: [-h / 2, h / 2], r: (f, z) => ekle(c, ekle(ekle(kat(e1, R * Math.cos(f)), kat(e2, R * Math.sin(f))), kat(n, z))) }],
        kapali: false,
      };
    },
  },
  {
    id: 'kure',
    ad: 'Küre',
    params: ['cx', 'cy', 'cz', 'R'],
    kapali: true,
    kur: (p) => ({ parcalar: [kureParca(merkez(p), p.R, p.R, p.R)], kapali: true, govde: kureGovde(merkez(p), p.R, p.R, p.R) }),
  },
  {
    id: 'elipsoit',
    ad: 'Elipsoit',
    params: ['cx', 'cy', 'cz', 'a', 'b', 'c'],
    kapali: true,
    kur: (p) => {
      const [A, B, C] = [p.a / 2, p.b / 2, p.c / 2];
      return { parcalar: [kureParca(merkez(p), A, B, C)], kapali: true, govde: kureGovde(merkez(p), A, B, C) };
    },
  },
  {
    id: 'kutu',
    ad: 'Kapalı kutu',
    params: ['cx', 'cy', 'cz', 'a', 'b', 'c'],
    kapali: true,
    kur: (p) => {
      const c = merkez(p);
      return {
        parcalar: kutuParcalari(c, p.a, p.b, p.c),
        kapali: true,
        govde: {
          sistem: 'kartezyen',
          sinir: [
            [c[0] - p.a / 2, c[0] + p.a / 2],
            [c[1] - p.b / 2, c[1] + p.b / 2],
            [c[2] - p.c / 2, c[2] + p.c / 2],
          ],
          x: (q) => [q[0], q[1], q[2]],
          J: () => 1,
          icerir: (q) => Math.abs(q[0] - c[0]) < p.a / 2 && Math.abs(q[1] - c[1]) < p.b / 2 && Math.abs(q[2] - c[2]) < p.c / 2,
        },
      };
    },
  },
  {
    id: 'kapali-silindir',
    ad: 'Kapalı silindir',
    params: ['cx', 'cy', 'cz', 'R', 'h'],
    kapali: true,
    kur: (p) => {
      const c = merkez(p);
      const { R, h } = p;
      return {
        parcalar: [
          { u: [0, 2 * Math.PI], v: [-h / 2, h / 2], r: (f, z) => [c[0] + R * Math.cos(f), c[1] + R * Math.sin(f), c[2] + z] },
          disk([c[0], c[1], c[2] + h / 2], R, [0, 0, 1]),
          { u: [0, 2 * Math.PI], v: [0, R], r: (f, r) => [c[0] + r * Math.cos(f), c[1] + r * Math.sin(f), c[2] - h / 2] },
        ],
        kapali: true,
        govde: {
          sistem: 'silindirik',
          sinir: [
            [0, R],
            [0, 2 * Math.PI],
            [-h / 2, h / 2],
          ],
          x: (q) => [c[0] + q[0] * Math.cos(q[1]), c[1] + q[0] * Math.sin(q[1]), c[2] + q[2]],
          J: (q) => q[0],
          icerir: (q) => Math.hypot(q[0] - c[0], q[1] - c[1]) < R && Math.abs(q[2] - c[2]) < h / 2,
        },
      };
    },
  },
];

/** Her modda seçilebilen hazır şekiller (sonda "kendi" seçeneği arayüzde eklenir). */
export const MOD_SEKILLERI: Record<Mod, string[]> = {
  cizgi: EGRILER.map((e) => e.id),
  aki: ['disk', 'dikdortgen', 'yarim-kure', 'paraboloit', 'silindir', 'kure', 'elipsoit', 'kutu', 'kapali-silindir'],
  stokes: ['disk', 'yarim-kure', 'paraboloit'],
  diverjans: ['kure', 'elipsoit', 'kutu', 'kapali-silindir'],
};

export const egriSekli = (id: string) => EGRILER.find((e) => e.id === id);
export const yuzeySekli = (id: string) => YUZEYLER.find((e) => e.id === id);

// ---------------------------------------------------------------------------------------------
//  Kendi eğrin ve yüzeyin
// ---------------------------------------------------------------------------------------------

export interface KendiEgri {
  x: string;
  y: string;
  z: string;
  a: string;
  b: string;
}
export interface KendiYuzey {
  x: string;
  y: string;
  z: string;
  u0: string;
  u1: string;
  v0: string;
  v1: string;
}

/** Hatanın hangi kutuda olduğu: 'x', 'y', 'z', 'a', 'b', 'u0', … */
export interface SHata {
  kutu: string;
  hata: MatHata;
}

const ESLER: Record<string, string> = {};

/** Sınır kutusu: sabit bir sayı (pi, 2*pi gibi ifadeler olur). */
function sinirDerle(kutu: string, kaynak: string, hatalar: SHata[]): number {
  const k = kaynak.trim();
  if (!k) {
    hatalar.push({ kutu, hata: new MatHata('Bir sayı yaz, ör. 0 ya da 2*pi.', 0, 1, '') });
    return NaN;
  }
  try {
    const v = derle(k, { degiskenler: [] }).hesapla({});
    if (typeof v !== 'number' || !Number.isFinite(v)) {
      hatalar.push({ kutu, hata: new MatHata('Sınır sonlu bir sayı olmalı.', 0, k.length, k) });
      return NaN;
    }
    return v;
  } catch (e) {
    if (!(e instanceof MatHata)) throw e;
    hatalar.push({ kutu, hata: e });
    return NaN;
  }
}

function ifadeDerle(kutu: string, kaynak: string, degiskenler: string[], hatalar: SHata[]): Derlenmis | null {
  const k = kaynak.trim();
  if (!k) {
    hatalar.push({ kutu, hata: new MatHata(`Bir ifade yaz (${degiskenler.join(', ')} kullanabilirsin).`, 0, 1, '') });
    return null;
  }
  try {
    return derle(k, { degiskenler, esler: ESLER });
  } catch (e) {
    if (!(e instanceof MatHata)) throw e;
    hatalar.push({ kutu, hata: e });
    return null;
  }
}

/** Bileşenler bir örnek noktada sayı vermeli. */
function sayiKontrol(kutular: [string, Derlenmis | null][], kaynak: Record<string, string>, deg: Degerler, hatalar: SHata[]) {
  for (const [kutu, d] of kutular) {
    if (!d) continue;
    try {
      const v = d.hesapla(deg);
      if (typeof v !== 'number') hatalar.push({ kutu, hata: new MatHata('Bu kutu sayı vermeli.', 0, kaynak[kutu].length, kaynak[kutu]) });
    } catch (e) {
      if (!(e instanceof MatHata)) throw e;
      hatalar.push({ kutu, hata: e });
    }
  }
}

/** r(t) = [x(t), y(t), z(t)], t a'dan b'ye. */
export function kendiEgriDerle(k: KendiEgri): { egri?: Egri; hatalar: SHata[] } {
  const hatalar: SHata[] = [];
  const d = (['x', 'y', 'z'] as const).map((ad) => [ad, ifadeDerle(ad, k[ad], ['t'], hatalar)] as [string, Derlenmis | null]);
  const a = sinirDerle('a', k.a, hatalar);
  const b = sinirDerle('b', k.b, hatalar);
  if (hatalar.length) return { hatalar };
  if (a === b) return { hatalar: [{ kutu: 'b', hata: new MatHata('Başlangıç ve bitiş aynı: eğri tek bir nokta.', 0, k.b.length, k.b) }] };
  sayiKontrol(d, k as unknown as Record<string, string>, { t: (a + b) / 2 + 1e-3 }, hatalar);
  if (hatalar.length) return { hatalar };
  const deg: Degerler = { t: 0 };
  const [fx, fy, fz] = d.map(([, x]) => x!);
  const r = (t: number): V3 => {
    deg.t = t;
    return [fx.hesapla(deg) as number, fy.hesapla(deg) as number, fz.hesapla(deg) as number];
  };
  return { egri: egriKur([{ a, b, r }]), hatalar };
}

/** r(u, v) = [x, y, z], u ve v sınırlarıyla. */
export function kendiYuzeyDerle(k: KendiYuzey): { yuzey?: Yuzey; hatalar: SHata[] } {
  const hatalar: SHata[] = [];
  const d = (['x', 'y', 'z'] as const).map((ad) => [ad, ifadeDerle(ad, k[ad], ['u', 'v'], hatalar)] as [string, Derlenmis | null]);
  const u0 = sinirDerle('u0', k.u0, hatalar);
  const u1 = sinirDerle('u1', k.u1, hatalar);
  const v0 = sinirDerle('v0', k.v0, hatalar);
  const v1 = sinirDerle('v1', k.v1, hatalar);
  if (hatalar.length) return { hatalar };
  if (u0 === u1) return { hatalar: [{ kutu: 'u1', hata: new MatHata('u aralığı boş.', 0, k.u1.length, k.u1) }] };
  if (v0 === v1) return { hatalar: [{ kutu: 'v1', hata: new MatHata('v aralığı boş.', 0, k.v1.length, k.v1) }] };
  sayiKontrol(d, k as unknown as Record<string, string>, { u: (u0 + u1) / 2 + 1e-3, v: (v0 + v1) / 2 + 1e-3 }, hatalar);
  if (hatalar.length) return { hatalar };
  const deg: Degerler = { u: 0, v: 0 };
  const [fx, fy, fz] = d.map(([, x]) => x!);
  const r = (u: number, v: number): V3 => {
    deg.u = u;
    deg.v = v;
    return [fx.hesapla(deg) as number, fy.hesapla(deg) as number, fz.hesapla(deg) as number];
  };
  return { yuzey: { parcalar: [{ u: [u0, u1], v: [v0, v1], r }], kapali: false }, hatalar };
}

export const KENDI_EGRI: KendiEgri = { x: 'cos(t)', y: 'sin(t)', z: 'sin(3 t)/3', a: '0', b: '2*pi' };
export const KENDI_YUZEY: KendiYuzey = { x: 'u', y: 'v', z: '(u^2 - v^2)/2', u0: '-1', u1: '1', v0: '-1', v1: '1' };

// ---------------------------------------------------------------------------------------------
//  Potansiyeller ve modların başlangıçları
// ---------------------------------------------------------------------------------------------

/**
 * Gradyan alanı olan hazır örneklerin potansiyeli (F = ∇f): yoldan bağımsızlıkta f(B) − f(A)
 * yazmak için. Örnek değiştirilmediyse kullanılır.
 */
export const POTANSIYEL: Record<string, string> = {
  gradyan: 'x y z',
  konum: 'r^2/2',
  'nokta-yuk': '-1/r',
  sabit: 'z',
};

export interface ModBaslangic {
  ornek: string;
  sekil: string;
}

/** Mod değişince alan ve şekil (hiç dokunulmadıysa) buna geçer. */
export const MOD_BASLANGIC: Record<Mod, ModBaslangic> = {
  cizgi: { ornek: 'donen', sekil: 'cember' },
  aki: { ornek: 'nokta-yuk', sekil: 'kure' },
  stokes: { ornek: 'donen', sekil: 'yarim-kure' },
  diverjans: { ornek: 'konum', sekil: 'kure' },
};

export const MOD_ADLARI: Record<Mod, string> = {
  cizgi: 'Çizgi integrali',
  aki: 'Akı',
  stokes: 'Stokes',
  diverjans: 'Diverjans',
};
