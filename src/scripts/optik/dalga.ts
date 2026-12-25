// DALGA OPTİĞİ, saf hesap (v0.29.0). Yarıklarda uzunluklar mikrometre; girişimölçerde de mikrometre. Testler: tests/dalga.test.ts
// Yarıklar y ekseninde dizili ve z boyunca uzun; dalga +x yönünde ilerliyor. Alan açısal tayfla (angular spectrum) yayılıyor:
// yarık düzlemindeki alanı düzlem dalgalara ayır, her birini kendi fazıyla x kadar ilerlet, geri topla. Skaler ve yaklaşıksız.

// ---------- Fourier ----------
/** Yerinde FFT (uzunluk 2'nin kuvveti); yon −1 ileri, +1 geri (bölme yok) */
export function fft(re: Float64Array, im: Float64Array, yon: 1 | -1) {
  const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let L = 2; L <= n; L <<= 1) { const a = (yon * 2 * Math.PI) / L, wr = Math.cos(a), wi = Math.sin(a), h = L >> 1; for (let i = 0; i < n; i += L) { let cr = 1, ci = 0; for (let k = i; k < i + h; k++) { const ur = re[k + h] * cr - im[k + h] * ci, ui = re[k + h] * ci + im[k + h] * cr; re[k + h] = re[k] - ur; im[k + h] = im[k] - ui; re[k] += ur; im[k] += ui; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } } }
}

// ---------- Yarıklar ----------
export interface Yarik { /** yarık sayısı */ N: number; /** merkezden merkeze aralık */ d: number; /** genişlik */ a: number }
export const NG = 2048, DY = 1 / 16; // 128 µm'lik ızgara: kenardan dolanan dalga ekrana yetişmesin
export const merkezler = (y: Yarik): number[] => Array.from({ length: y.N }, (_, i) => (i - (y.N - 1) / 2) * y.d);
export const yer = (i: number) => (i - NG / 2) * DY;
/** Yarık düzlemindeki alan; `yalniz` verilirse sadece o yarık açık. Kenardaki hücre örtüldüğü oran kadar geçirir. */
export function perde(y: Yarik, yalniz = -1): Float64Array { const u = new Float64Array(NG); merkezler(y).forEach((m, k) => { if (yalniz >= 0 && k !== yalniz) return; for (let i = Math.floor((m - y.a / 2) / DY) + NG / 2 - 1; i <= Math.ceil((m + y.a / 2) / DY) + NG / 2 + 1; i++) { const p = yer(i), o = Math.min(p + DY / 2, m + y.a / 2) - Math.max(p - DY / 2, m - y.a / 2); if (o > 0) u[i] = Math.min(1, u[i] + o / DY); } }); return u; }
/** Alanı bir kez Fourier'e açar; sonra her x için sütun ister */
export function yayici(u0: Float64Array, nm: number, v0?: Float64Array) {
  const k = (2 * Math.PI) / (nm / 1000), R = Float64Array.from(u0), I = v0 ? Float64Array.from(v0) : new Float64Array(NG); fft(R, I, -1);
  const kx = Float64Array.from({ length: NG }, (_, i) => { const q = ((i < NG / 2 ? i : i - NG) * 2 * Math.PI) / (NG * DY), s = k * k - q * q; return s >= 0 ? Math.sqrt(s) : -Math.sqrt(-s); }); // eksi: sönen dalga
  return (x: number): { re: Float64Array; im: Float64Array } => { const re = new Float64Array(NG), im = new Float64Array(NG); for (let i = 0; i < NG; i++) { const q = kx[i], w = q <= 0 || q > 0.2 * k ? 1 : Math.sin((Math.PI * q) / (0.4 * k)) ** 2; /* yüzeye 12°'den yatık giden dalga ızgaranın kenarından dolanmasın */ let c: number, s: number; if (q >= 0) { c = Math.cos(q * x); s = Math.sin(q * x); } else { c = Math.exp(q * x); s = 0; } re[i] = (w * (R[i] * c - I[i] * s)) / NG; im[i] = (w * (R[i] * s + I[i] * c)) / NG; } fft(re, im, 1); return { re, im }; };
}
/** İdeal (silindir) mercek: düzlem dalgayı kendinden f ötede toplar; açıklığı ±h */
export interface Mercek { x: number; f: number; h: number }
/** Perdeden sonra varsa mercekten geçen dalganın x'teki sütunu */
export function zincir(u0: Float64Array, nm: number, m?: Mercek) {
  const p = yayici(u0, nm); if (!m) return p; const { re, im } = p(m.x), k = (2 * Math.PI) / (nm / 1000); for (let i = 0; i < NG; i++) { const y = yer(i), g = 1 / (1 + Math.exp((Math.abs(y) - m.h) * 8)), f = -k * (Math.hypot(m.f, y) - m.f), c = Math.cos(f), s = Math.sin(f), a = re[i]; re[i] = g * (a * c - im[i] * s); im[i] = g * (a * s + im[i] * c); }
  const q = yayici(re, nm, im); return (x: number) => (x < m.x ? p(x) : q(x - m.x));
}
/** Ekrandaki şiddet; ayri: her yarığın katkısı ayrı ayrı (hangi yarıktan geçtiği belliyse) toplanır */
export function ekran(y: Yarik, nm: number, X: number, ayri = false, m?: Mercek): Float64Array { const o = new Float64Array(NG); for (let k = ayri ? 0 : -1; k < (ayri ? y.N : 0); k++) { const { re, im } = zincir(perde(y, k), nm, m)(X); for (let i = 0; i < NG; i++) o[i] += re[i] ** 2 + im[i] ** 2; } return o; }
const sinc2 = (b: number) => (Math.abs(b) < 1e-9 ? 1 : (Math.sin(b) / b) ** 2);
/** Uzak ekran (Fraunhofer) formülü, tepe 1 */
export function uzak(y: Yarik, nm: number, sin: number, ayri = false): number { const l = nm / 1000, b = (Math.PI * y.a * sin) / l, g = (Math.PI * y.d * sin) / l, s = Math.sin(g); return sinc2(b) * (ayri || y.N === 1 ? 1 : Math.abs(s) < 1e-9 ? 1 : (Math.sin(y.N * g) / (y.N * s)) ** 2); }
/** Olasılığı şiddetle orantılı rastgele yer: r 0..1; [bas, son) aralığındaki hücreler */
export function fotonYeri(top: Float64Array, r: number, bas: number): number { const t = r * top[top.length - 1]; let u = 0, v = top.length - 1; while (u < v) { const m = (u + v) >> 1; if (top[m] < t) u = m + 1; else v = m; } const once = u ? top[u - 1] : 0, pay = top[u] > once ? (t - once) / (top[u] - once) : 0.5; return yer(bas + u) + (pay - 0.5) * DY; }
export function birikimli(s: Float64Array, bas: number, son: number): Float64Array { const o = new Float64Array(son - bas); let t = 0; for (let i = bas; i < son; i++) { t += s[i]; o[i - bas] = t; } return o; }

// ---------- Girişimölçer (Michelson) ----------
export const C_UM_S = 2.99792458e14;
/** Eş fazlılık: Gauss tayflı kaynağın (yarı yükseklik genişliği dnm) yol farkı D (µm) için görünürlüğü */
export const gorunurluk = (nm: number, dnm: number, D: number) => { const l = nm / 1000, dl = dnm / 1000, x = (Math.PI * dl * D) / (l * l); return Math.exp(-(x * x) / (4 * Math.LN2)); };
/** Görünürlüğün yarıya indiği yol farkı (µm) */
export const esFazBoyu = (nm: number, dnm: number) => { const l = nm / 1000; return (2 * Math.LN2 * l * l) / (Math.PI * (dnm / 1000)); };
/** Dedektördeki şiddet (0..1). Bölücünün tek yüzü kaplı: bir kol içeriden, öteki dışarıdan yansıyor, aradaki işaret farkı yüzünden eşit kolda karanlık. */
export const dedektor = (nm: number, dnm: number, D: number) => (1 - gorunurluk(nm, dnm, D) * Math.cos((2 * Math.PI * D) / (nm / 1000))) / 2;
/** Dedektör düzlemindeki yol farkı (µm): fark = kol farkı (µm), egim mrad, x, y mm, uzak = halkalar için etkin uzaklık (mm) */
export const yolFarki = (fark: number, egim: number, x: number, y: number, uzakMm = 100) => 2 * fark * Math.cos(Math.atan(Math.hypot(x, y) / uzakMm)) + 2 * egim * x;

// ---------- Kütleçekim dalgası ----------
/** Güneş kütlesinin saniye karşılığı, G·M/c³ */
export const GUNES_S = 4.925491e-6;
/** Birleşmeye tau saniye kala dalganın frekansı (Hz); Mc cıvıltı kütlesi (chirp mass, Güneş kütlesi). En düşük mertebe formülü. */
export const civilti = (tau: number, Mc = 30) => ((5 / (256 * tau)) ** 0.375 * (GUNES_S * Mc) ** -0.625) / Math.PI;
/** Birleşmeye kalan süreden gelme fazı (radyan, birleşmede 0): faz = 2π∫f dt */
export const civiltiFazi = (tau: number, Mc = 30) => -2 * (tau / (5 * GUNES_S * Mc)) ** 0.625;
/** Uzama, tepesi 1 olacak şekilde; t birleşmeye göre (s). Sonrası sönen çınlama (250 Hz, 4 ms), birleşme anı yumuşatıldı. */
export function gerilme(t: number, Mc = 30): number { const kes = 0.0022, A = (tau: number) => (civilti(tau, Mc) / civilti(kes, Mc)) ** (2 / 3); if (t < -kes) return A(-t) * Math.cos(civiltiFazi(-t, Mc)); const s = t + kes; return Math.exp(-s / 0.004) * Math.cos(civiltiFazi(kes, Mc) + 2 * Math.PI * 250 * s); }
