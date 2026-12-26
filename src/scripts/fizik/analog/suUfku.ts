// SUDA UFUK (v0.45.0): hesap. Saf: DOM yok, three yok. Sahne ve testler aynı işlevleri kullanır.
//
// Kanal: genişliği sabit, sürtünmesiz, birim genişlik başına debi q = U·h. Taban z(x) pürüzsüz bir tümsek (Gauss).
//   süreklilik : q = U·h sabit
//   Bernoulli  : q²/(2 g h²) + h + z = E sabit (sıçrama dışında)
//   dalga hızı : c = √(g h)   (uzun dalga; kısa dalga için dağınım aşağıda)
//   Froude     : Fr = U/c;  ufuk Fr = 1 olan yer
// Ufuk neden tümseğin tepesinde: h'·(1 − Fr²) = −z'. Fr = 1 yerinde sol taraf sıfır, sağ taraf da sıfır olmak zorunda,
// yani z' = 0: taban eğimi yalnız tepede sıfır. Başka yerde Fr = 1 geçişi pürüzsüz olamaz.
// Sıçrama: enerji kaybolur, Bernoulli geçmez; momentum akısı korunur: q²/(g h₁) + h₁²/2 = q²/(g h₂) + h₂²/2.

export const G = 9.81;
export const KANAL = { xa: -1.5, xb: 2.0 } as const;

export const kritikDerinlik = (q: number) => Math.cbrt((q * q) / G);
export const dalgaHizi = (h: number) => Math.sqrt(G * h);
export const froude = (q: number, h: number) => q / (h * dalgaHizi(h));
/** Bernoulli yüksekliği (m): hız yüksekliği + derinlik + taban */
export const enerji = (q: number, h: number, z = 0) => (q * q) / (2 * G * h * h) + h + z;

/** E ve z verilince derinlik. dal 'alt': h ≥ h_c (yavaş, derin); 'ust': h ≤ h_c (hızlı, sığ). E yetmezse null. */
export function derinlikDali(q: number, E: number, z: number, dal: 'alt' | 'ust'): number | null {
  const hc = kritikDerinlik(q), dip = 1.5 * hc + z;
  if (E < dip - 1e-12) return null;
  if (E <= dip + 1e-12) return hc;
  const F = (h: number) => enerji(q, h, z) - E;
  let a = dal === 'alt' ? hc : hc * 1e-4, b = dal === 'alt' ? E - z : hc;
  for (let i = 0; i < 90; i++) {
    const m = (a + b) / 2;
    if ((F(m) > 0) === (dal === 'alt')) b = m; else a = m;
  }
  return (a + b) / 2;
}

/** Sıçramanın öteki derinliği (Bélanger): momentum akısının korunumundan */
export const konjuge = (h1: number, q: number) => (h1 / 2) * (Math.sqrt(1 + (8 * q * q) / (G * h1 ** 3)) - 1);
export const momentumAkisi = (h: number, q: number) => (q * q) / (G * h) + (h * h) / 2;
/** Sıçramada kaybolan enerji yüksekliği (m) */
export const sicramaKaybi = (h1: number, h2: number) => (h2 - h1) ** 3 / (4 * h1 * h2);

// ---------------------------------------------------------------- tümsek ve kanal
export interface Parametre {
  /** üst akım hızı (m/s) ve derinliği (m) */
  U0: number; h0: number;
  /** tümsek: yükseklik, tepe konumu, genişlik (Gauss σ) */
  A: number; x0: number; w: number;
  /** çıkış kapağı 0..1: sıçramanın yeri (0: düz tabanda, 1: tepeye kadar çıkıp ufku boğar) */
  kapak: number;
}
export const VARSAYILAN: Parametre = { U0: 0.35, h0: 0.1, A: 0.04, x0: -0.1, w: 0.25, kapak: 0.1 };

export const tumsekZ = (p: Pick<Parametre, 'A' | 'x0' | 'w'>, x: number) => p.A * Math.exp(-((x - p.x0) ** 2) / (2 * p.w * p.w));
/** Tepede taban eğriliği |z''| = A/w² */
export const tepeEgriligi = (p: Pick<Parametre, 'A' | 'w'>) => p.A / (p.w * p.w);
/** Yüzey çekimi κ = d(U − c)/dx ufukta (1/s). Kapalı biçim: κ = (√3/2)·√(g|z''|), debiye bağlı değil. */
export const yuzeyCekimiKapali = (p: Pick<Parametre, 'A' | 'w'>) => (Math.sqrt(3) / 2) * Math.sqrt(G * tepeEgriligi(p));

export const SINIR = { U0: [0.05, 0.6], h0: [0.05, 0.2], A: [0, 0.08], w: [0.1, 0.35], kapak: [0, 1] } as const;
const kisit = (v: number, [a, b]: readonly [number, number]) => Math.min(b, Math.max(a, v));
/** Girdiyi sınırlara çeker; üst akım Fr < 1 kalır; tümsek kanalın içinde ve sıçramaya yer bırakır. */
export function duzelt(p: Parametre): Parametre {
  const h0 = kisit(p.h0, SINIR.h0), w = kisit(p.w, SINIR.w), A = kisit(p.A, SINIR.A);
  const U0 = Math.min(kisit(p.U0, SINIR.U0), 0.97 * dalgaHizi(h0));
  const x0 = Math.min(Math.max(p.x0, KANAL.xa + 3.2 * w), KANAL.xb - 3.5 * w - 0.4);
  return { U0, h0, A, x0, w, kapak: kisit(p.kapak, SINIR.kapak) };
}

export type Rejim = 'ufuksuz' | 'ufuklu' | 'bogulmus';
export interface Sicrama { x: number; h1: number; h2: number; fr1: number; kayip: number; kapak: number }

export interface Kanal {
  p: Parametre;
  rejim: Rejim;
  q: number;
  /** tıkanma varsa yükselen üst akım derinliği; yoksa girdiyle aynı */
  h0: number; U0: number; tikandi: boolean;
  hc: number; ch: number;
  /** ufuk (Fr = 1) yeri ve yüzey çekimi; ufuk yoksa null / 0 */
  xh: number | null; kappa: number;
  frMax: number;
  /** verilen h₀ ve A için ufuğun başladığı en küçük üst akım hızı; tümsek su yüzünü aşıyorsa 0 */
  esikU0: number | null;
  sicrama: Sicrama | null;
  xs: Float64Array; h: Float64Array; z: Float64Array;
  hAt(x: number): number; zAt(x: number): number; U(x: number): number; c(x: number): number; fr(x: number): number;
}

const N = 1301;
const dx = (KANAL.xb - KANAL.xa) / (N - 1);
function ornekle(a: Float64Array, x: number) {
  const f = (Math.min(KANAL.xb, Math.max(KANAL.xa, x)) - KANAL.xa) / dx, i = Math.min(N - 2, Math.floor(f)), t = f - i;
  return a[i] * (1 - t) + a[i + 1] * t;
}

/** Ufuk için gereken en küçük üst akım hızı: E(q) = 1,5 h_c(q) + A denkleminin kökü (ikiye bölme). */
export function esikHizi(h0: number, A: number): number | null {
  if (A < 1e-6) return null;
  if (h0 <= A) return 0;
  const f = (q: number) => enerji(q, h0, 0) - 1.5 * kritikDerinlik(q) - A;
  let a = 0, b = h0 * dalgaHizi(h0) * 0.999999;
  if (f(b) > 0) return null;
  for (let i = 0; i < 80; i++) { const m = (a + b) / 2; if (f(m) > 0) a = m; else b = m; }
  return (a + b) / 2 / h0;
}

export function kanalKur(girdi: Parametre): Kanal {
  const p = duzelt(girdi), q = p.U0 * p.h0, hc = kritikDerinlik(q), z = (x: number) => tumsekZ(p, x);
  const E0 = enerji(q, p.h0, 0), Ec = 1.5 * hc + p.A;
  const esikU0 = esikHizi(p.h0, p.A);
  const xs = new Float64Array(N), h = new Float64Array(N), zz = new Float64Array(N);
  for (let i = 0; i < N; i++) { xs[i] = KANAL.xa + i * dx; zz[i] = z(xs[i]); }
  let rejim: Rejim = 'ufuksuz', h0 = p.h0, sic: Sicrama | null = null, tikandi = false, xh: number | null = null;

  if (p.A >= 1e-6 && E0 < Ec) {
    // Tıkanma: debi sabit kalır, kanalın üstünde su tepe ttam kritik olana kadar yükselir (hidrolik denetim).
    tikandi = true; rejim = 'ufuklu'; xh = p.x0;
    h0 = derinlikDali(q, Ec, 0, 'alt')!;
    const ust = (x: number) => derinlikDali(q, Ec, z(x), 'ust')!;
    // Sıçramadan sonraki çıkış derinliği, sıçrama x_j'de olursa
    const cikis = (xj: number) => { const h1 = ust(xj), h2 = konjuge(h1, q); return derinlikDali(q, enerji(q, h2, z(xj)), z(KANAL.xb), 'alt')!; };
    const xf = p.x0 + 3.5 * p.w, xd = Math.min(KANAL.xb - 0.25, Math.max(p.x0 + 0.2, xf + 0.25));
    const S = 0.2; // kapağın ilk %20'si düz tabanda kaydırır (sürtünmesiz düz tabanda yer belirsiz; elle yerleştiriyorum)
    let xj: number;
    if (p.kapak <= S) xj = xd + (xf - xd) * (p.kapak / S);
    else {
      const hedef = cikis(xf) + ((p.kapak - S) / (1 - S)) * (h0 - cikis(xf));
      let a = p.x0, b = xf;
      for (let i = 0; i < 70; i++) { const m = (a + b) / 2; if (cikis(m) > hedef) a = m; else b = m; }
      xj = (a + b) / 2;
    }
    if (xj - p.x0 < 0.02) { rejim = 'bogulmus'; xh = null; }
    if (rejim === 'ufuklu') {
      const h1 = ust(xj), h2 = konjuge(h1, q), E2 = enerji(q, h2, z(xj));
      sic = { x: xj, h1, h2, fr1: froude(q, h1), kayip: sicramaKaybi(h1, h2), kapak: p.kapak };
      for (let i = 0; i < N; i++) h[i] = xs[i] <= p.x0 ? derinlikDali(q, Ec, zz[i], 'alt')! : xs[i] <= xj ? ust(xs[i]) : derinlikDali(q, E2, zz[i], 'alt')!;
    } else for (let i = 0; i < N; i++) h[i] = derinlikDali(q, Ec, zz[i], 'alt')!;
  } else {
    for (let i = 0; i < N; i++) h[i] = derinlikDali(q, E0, zz[i], 'alt')!;
  }

  const U = (x: number) => q / ornekle(h, x), c = (x: number) => dalgaHizi(ornekle(h, x));
  let frMax = 0; for (let i = 0; i < N; i++) frMax = Math.max(frMax, froude(q, h[i]));
  return {
    p, rejim, q, h0, U0: q / h0, tikandi, hc, ch: dalgaHizi(hc), xh, kappa: xh === null ? 0 : yuzeyCekimiKapali(p), frMax, esikU0, sicrama: sic,
    xs, h, z: zz, hAt: (x) => ornekle(h, x), zAt: z, U, c, fr: (x) => U(x) / c(x),
  };
}

// ---------------------------------------------------------------- ışın yolları (uzun dalga, dağınımsız)
/** Dalganın yürüdüğü akış: yerel hız U, yerel derinlik h (c = √(g h)). xj: sıçrama (varsa dalga orada tutulur). */
export interface Akis { U(x: number): number; c(x: number): number; h(x: number): number; xa: number; xb: number; xj?: number | null }
export const kanalAkisi = (k: Kanal): Akis => ({ U: k.U, c: k.c, h: k.hAt, xa: KANAL.xa, xb: KANAL.xb, xj: k.sicrama?.x ?? null });

export interface Nokta { t: number; x: number }
export type Son = 'sinir-sol' | 'sinir-sag' | 'sicrama' | 'zaman';
/** dx/dt = U ± c boyunca (RK4). yon −1: akıntıya karşı giden dalga, +1: akıntıyla giden. */
export function isinYolu(a: Akis, x0: number, yon: -1 | 1, tMax: number, dt = 0.004): { yol: Nokta[]; son: Son } {
  const v = (x: number) => a.U(x) + yon * a.c(x), yol: Nokta[] = [{ t: 0, x: x0 }];
  let x = x0, t = 0;
  while (t < tMax - 1e-12) {
    const k1 = v(x), k2 = v(x + 0.5 * dt * k1), k3 = v(x + 0.5 * dt * k2), k4 = v(x + dt * k3), xn = x + (dt * (k1 + 2 * k2 + 2 * k3 + k4)) / 6;
    if (a.xj != null && yon === -1 && xn < x && (x - a.xj) * (xn - a.xj) < 0) { t += (dt * (a.xj - x)) / (xn - x); yol.push({ t, x: a.xj }); return { yol, son: 'sicrama' }; }
    x = xn; t += dt;
    if (x <= a.xa) { yol.push({ t, x: a.xa }); return { yol, son: 'sinir-sol' }; }
    if (x >= a.xb) { yol.push({ t, x: a.xb }); return { yol, son: 'sinir-sag' }; }
    yol.push({ t, x });
  }
  return { yol, son: 'zaman' };
}

/** x0'dan x1'e varış zamanı: ∫ dx / (U ± c) (Simpson). Hız işaret değiştirirse ya da sıfırlanırsa Infinity. */
export function varisZamani(a: Akis, x0: number, x1: number, yon: -1 | 1, n = 4000): number {
  if (x0 === x1) return 0;
  const m = n % 2 ? n + 1 : n, hh = (x1 - x0) / m, v = (x: number) => a.U(x) + yon * a.c(x), s0 = Math.sign(v(x0));
  let toplam = 0;
  for (let i = 0; i <= m; i++) {
    const vi = v(x0 + i * hh);
    if (Math.abs(vi) < 1e-9 || Math.sign(vi) !== s0) return Infinity;
    toplam += (i === 0 || i === m ? 1 : i % 2 ? 4 : 2) / vi;
  }
  const t = (toplam * hh) / 3;
  return t > 0 ? t : Infinity; // yönü ters hız: o yönde varılamaz
}

/** Ufka çok yakın: c − U = −κ(x − x_h) ise (κ > 0) dışarı giden ışın x − x_h = (x₀ − x_h)·e^{κt} ile ufuktan uzaklaşır. */
export const ufukYakinYol = (xh: number, x0: number, kappa: number, t: number) => xh + (x0 - xh) * Math.exp(kappa * t);

// ---------------------------------------------------------------- dağınım: gerçek (yalnız yerçekimi) su dalgası
export type Dal = 'sag' | 'uzun' | 'kisa' | 'negatif';
/** Suya göre açısal frekans Ω(κ): dağınımlıda √(g κ tanh κh), dağınımsızda κ√(g h). κ ≥ 0 */
export const Omega = (kap: number, h: number, dag: boolean) => (dag ? Math.sqrt(G * kap * Math.tanh(kap * h)) : kap * Math.sqrt(G * h));
/** Ω'(κ): suya göre grup hızı */
export function dOmega(kap: number, h: number, dag: boolean) {
  if (!dag) return Math.sqrt(G * h);
  if (kap < 1e-9) return Math.sqrt(G * h);
  const th = Math.tanh(kap * h), s2 = 1 - th * th;
  return (G * (th + kap * h * s2)) / (2 * Math.sqrt(G * kap * th));
}
const bol = (f: (k: number) => number, a: number, b: number) => { // f(a)·f(b) < 0
  const fa = f(a) > 0; for (let i = 0; i < 90; i++) { const m = (a + b) / 2; if ((f(m) > 0) === fa) a = m; else b = m; } return (a + b) / 2;
};
/** f(κ) = Ω − Uκ en büyük değeri ve yeri (akıntıya karşı giden dalgaların alabileceği en büyük ω). U < c olmalı. */
export function enBuyukKarsi(U: number, h: number): { kap: number; ds: number } {
  let a = 1e-9, b = 1;
  while (dOmega(b, h, true) > U && b < 1e7) b *= 2;
  if (dOmega(a, h, true) <= U) return { kap: 0, ds: 0 };
  const kap = bol((k) => dOmega(k, h, true) - U, a, b);
  return { kap, ds: Omega(kap, h, true) - U * kap };
}
/**
 * Sabit lab frekansı ω için dalga sayısı (≥ 0; 'uzun' ve 'kisa' dalgaların gerçek k'si −κ'dır). Yoksa null.
 *  sag: ω = U k + Ω(k), akıntıyla giden.  uzun/kisa: ω = −Uκ + Ω(κ), akıntıya karşı (uzun: kaçan; kısa: dağınımın getirdiği, sürüklenen).
 *  negatif: ω = U k − Ω(k): suya göre negatif frekanslı (negatif enerjili) ortak; ufkun içinde ve dışında kısa dalgada.
 */
export function dalgaSayisi(dal: Dal, om: number, U: number, h: number, dag: boolean): number | null {
  const c = dalgaHizi(h);
  if (!dag) {
    if (dal === 'sag') return om / (U + c);
    if (dal === 'uzun') return U < c ? om / (c - U) : null;
    if (dal === 'negatif') return U > c ? om / (U - c) : null;
    return null;
  }
  if (dal === 'sag') { let b = 1; while (U * b + Omega(b, h, true) < om) b *= 2; return bol((k) => U * k + Omega(k, h, true) - om, 0, b); }
  if (dal === 'negatif') {
    let a = 0;
    if (U < c) a = enBuyukKarsi(U, h).kap || 0; // G(k) = Uk − Ω(k) − ω: dibi dOmega = U yerinde
    const g = (k: number) => U * k - Omega(k, h, true) - om; let b = Math.max(a, 1e-3) * 2 + 1;
    while (g(b) < 0 && b < 1e8) b *= 2;
    return g(b) < 0 ? null : g(a) > 0 ? null : bol(g, a, b);
  }
  if (U >= c) return null;
  const e = enBuyukKarsi(U, h);
  if (e.ds < om) return null; // engelleme noktasının ötesi: bu frekansta karşı giden dalga yok
  if (dal === 'uzun') return bol((k) => Omega(k, h, true) - U * k - om, 0, e.kap);
  let b = e.kap * 2 + 1; while (Omega(b, h, true) - U * b > om && b < 1e8) b *= 2;
  return bol((k) => Omega(k, h, true) - U * k - om, e.kap, b);
}
/** Lab çerçevesinde grup hızı */
export function grupHizi(dal: Dal, kap: number, U: number, h: number, dag: boolean) {
  const d = dOmega(kap, h, dag);
  return dal === 'sag' ? U + d : U - d;
}
export const dalgaBoyu = (kap: number) => (kap > 0 ? (2 * Math.PI) / kap : Infinity);

/** Engelleme noktası: bu ω ile akıntıya karşı giden dalganın var olduğu en uzak x (ufuktan önce); yoksa null. */
export function engellemeNoktasi(a: Akis, om: number, xh: number | null, n = 700): number | null {
  const son = xh ?? a.xb; let onceki: number | null = null;
  for (let i = 0; i <= n; i++) {
    const x = a.xa + (i / n) * (son - a.xa), U = a.U(x), h = a.h(x), ok = U < dalgaHizi(h) && enBuyukKarsi(U, h).ds >= om;
    if (!ok) { if (onceki === null) return null; let lo = onceki, hi = x; for (let j = 0; j < 50; j++) { const m = (lo + hi) / 2; const Um = a.U(m), hm = a.h(m); if (Um < dalgaHizi(hm) && enBuyukKarsi(Um, hm).ds >= om) lo = m; else hi = m; } return (lo + hi) / 2; }
    onceki = x;
  }
  return null; // ufka kadar engellenmiyor
}

// ---------------------------------------------------------------- dalga paketi (WKB: ışın + yerel dalga sayısı + eylem korunumu)
export interface Paket {
  dal: Dal; x: number; om: number;
  /** ∫k dx (rad): taşıyıcı dalganın fazı = faz0 − ω t */
  faz: number;
  k: number; vg: number;
  /** zarf genişliği (m) ve genlik (m); ilk değerler a0, s0 */
  sigma: number; a: number; a0: number; s0: number; wrel0: number; vg0: number;
  durum: 'yasiyor' | 'sicrama' | 'sinir';
  t: number;
  /** kısa dalga engelleme noktasında uzun dalgaya dönüştü mü */
  donustu?: boolean;
}
/** Genlik üst sınırı (doğrusal kuram ufka yakın geçersiz) */
export const GENLIK_KAT = 2.5;

const karsi = (d: Dal) => d === 'uzun' || d === 'kisa';
/** zorla: kısa dalga ('kisa') ile başlatmak için; öteki durumda yön ve frekanstan seçilir. */
export function paketKur(a: Akis, x: number, yon: -1 | 1, om: number, dag: boolean, a0 = 0.004, s0 = 0.06, zorla?: Dal): Paket | null {
  const U = a.U(x), h = a.h(x);
  let dal: Dal = zorla ?? 'sag';
  if (!zorla && yon === -1) dal = dalgaSayisi('uzun', om, U, h, dag) !== null ? 'uzun' : 'negatif';
  const kap = dalgaSayisi(dal, om, U, h, dag);
  if (kap === null) return null;
  const vg = grupHizi(dal, kap, U, h, dag), wrel = Omega(kap, h, dag);
  return { dal, x, om, faz: 0, k: karsi(dal) ? -kap : kap, vg, sigma: s0, a: a0, a0, s0, wrel0: wrel, vg0: vg, durum: 'yasiyor', t: 0 };
}
/** Paketi dt kadar ilerletir. Yeni durumu yerinde değiştirir. */
export function paketIlerle(a: Akis, P: Paket, dt: number, dag: boolean) {
  if (P.durum !== 'yasiyor') return;
  const xOnce = P.x;
  const hiz = (x: number) => { const U = a.U(x), h = a.h(x), k = dalgaSayisi(P.dal, P.om, U, h, dag); return k === null ? U : grupHizi(P.dal, k, U, h, dag); };
  const k1 = hiz(P.x), k2 = hiz(P.x + 0.5 * dt * k1), k3 = hiz(P.x + 0.5 * dt * k2), k4 = hiz(P.x + dt * k3), xn = P.x + (dt * (k1 + 2 * k2 + 2 * k3 + k4)) / 6;
  if (a.xj != null && P.dal !== 'sag' && xn < P.x && (P.x - a.xj) * (xn - a.xj) < 0) { P.x = a.xj; P.durum = 'sicrama'; return; }
  P.x = xn; P.t += dt;
  if (P.x <= a.xa || P.x >= a.xb) { P.x = Math.min(a.xb, Math.max(a.xa, P.x)); P.durum = 'sinir'; return; }
  const U = a.U(P.x), h = a.h(P.x), kap = dalgaSayisi(P.dal, P.om, U, h, dag);
  if (kap === null && P.dal === 'kisa') {
    // Engelleme noktası: kısa dalganın grup hızı sıfırlanır, aynı frekansta uzun dalgaya dönüşüp akıntıya karşı kaçar.
    P.x = xOnce; P.dal = 'uzun';
    const k2 = dalgaSayisi('uzun', P.om, a.U(xOnce), a.h(xOnce), dag);
    if (k2 === null) { P.durum = 'sinir'; return; }
    P.k = -k2; P.vg = grupHizi('uzun', k2, a.U(xOnce), a.h(xOnce), dag); P.donustu = true; return;
  }
  if (kap === null) { P.durum = 'sinir'; return; }
  P.k = karsi(P.dal) ? -kap : kap; P.vg = grupHizi(P.dal, kap, U, h, dag);
  P.faz += P.k * (xn - (xn - dt * hiz(P.x))); // dΦ = k dx
  // Eylem korunumu: a² σ / Ω_rel sabit; zarf uzunluğu grup hızıyla ölçeklenir
  const wrel = Omega(kap, h, dag); P.sigma = P.s0 * Math.min(Math.abs(P.vg) / Math.max(Math.abs(P.vg0), 1e-9), 50);
  P.a = Math.min(GENLIK_KAT * P.a0, P.a0 * Math.sqrt((wrel / P.wrel0) * (P.s0 / Math.max(P.sigma, 1e-4))));
}

// ---------------------------------------------------------------- kara delik: Painlevé–Gullstrand (2GM/c² = 1, c = 1)
/** Uzay içeri su gibi akıyor: v(r) = √(2GM/r) = r^(−1/2). Işık yerel olarak c hızıyla, ama "su"ya göre. */
export const akisPG = (r: number) => 1 / Math.sqrt(r);
/** Radyal ışının x = r_s − r üzerindeki hızı: dx/dt = v ± 1 (yon −1: dışa giden, +1: içe giden) */
export const isinHiziPG = (r: number, yon: -1 | 1) => akisPG(r) + yon;
export function isinYoluPG(r0: number, yon: -1 | 1, tMax: number, dt = 0.004): Nokta[] {
  const f = (r: number) => -isinHiziPG(r, yon); // dr/dt
  const yol: Nokta[] = [{ t: 0, x: 1 - r0 }]; let r = r0, t = 0;
  while (t < tMax) {
    const k1 = f(r), r2 = r + 0.5 * dt * k1; if (r2 <= 0.02) break;
    const k2 = f(r2), r3 = r + 0.5 * dt * k2; if (r3 <= 0.02) break;
    const k3 = f(r3), r4 = r + dt * k3; if (r4 <= 0.02) break;
    const k4 = f(r4), rn = r + (dt * (k1 + 2 * k2 + 2 * k3 + k4)) / 6;
    if (rn <= 0.02) break;
    r = rn; t += dt; yol.push({ t, x: 1 - r });
  }
  return yol;
}
/** r0 → r1 yolculuğunun süresi (kapalı çözüm). Dışa giden: u = √r için t = [u² + 2u + 2 ln|u−1|]; içe giden: t = −[u² − 2u + 2 ln(u+1)] */
export function sureKapaliPG(r0: number, r1: number, yon: -1 | 1): number {
  const u0 = Math.sqrt(r0), u1 = Math.sqrt(r1);
  if (yon === -1) { const F = (u: number) => u * u + 2 * u + 2 * Math.log(Math.abs(u - 1)); return F(u1) - F(u0); }
  const F = (u: number) => u * u - 2 * u + 2 * Math.log(u + 1); return -(F(u1) - F(u0));
}
