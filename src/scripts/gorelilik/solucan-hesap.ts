// SOLUCAN DELİĞİ HESAPLARI (c = 1; Kruskal kısmında G M = 1).
/** Lambert W, x > −1/e */
export function lambertW(x: number): number { let w = x < 1 ? Math.max(-0.99, x) : Math.log(x); if (x < -0.25) w = -1 + Math.sqrt(Math.max(0, 2 * (Math.E * x + 1))); for (let i = 0; i < 60; i++) { const e = Math.exp(w), f = w * e - x, d = f / (e * (w + 1) - ((w + 2) * f) / (2 * w + 2) || 1e-12); w -= d; if (Math.abs(d) < 1e-13) break; } return w; }
/** Madde konmamış tünelin (Einstein–Rosen köprüsü) X yerinde T anındaki yarıçapı; yoksa 0. (r/2 − 1) e^(r/2) = X² − T² */
export const kopru = (X: number, T: number) => { const q = X * X - T * T; return q <= -1 ? 0 : 2 * (1 + lambertW(q / Math.E)); };
/** T = 0'da X0'dan (X0 < 0) sağa yollanan ışığın tünel kapanırken bulunduğu an */
export const yakalanma = (X0: number) => (1 / -X0 - X0) / 2;
/** Güneş kadar ağır tünelin en geniş andan kapanışa boğazdaki süresi (s): pi G M / c³ */
export const KAPANMA_SN = Math.PI * 4.925490947e-6;

/** Yolculuk: evde T yıl süren gidiş dönüş, hız v. B ağzı t anında nerede, kendi saati kaç */
export interface Yol { T: number; v: number }
export const yer = ({ T, v }: Yol, t: number) => (t <= 0 || t >= T ? 0 : v * (t < T / 2 ? t : T - t));
export const saat = ({ T, v }: Yol, t: number) => (t <= 0 ? t : Math.min(t, T) * Math.sqrt(1 - v * v) + Math.max(0, t - T));
/** B'ye t anında giren, evdeki A'dan hangi yılda çıkıyor (tünel kısa, iki ağzın kendi saatleri eşit) */
export const cikis = saat;
/** Evden ışık hızıyla koşup B'ye yetişen birinin çıktığı ana göre kazancı: t − x − tau. Artıysa kendi geçmişine dönebiliyor */
export const kazanc = (y: Yol, t: number) => t - yer(y, t) - saat(y, t);
/** Döngünün ilk mümkün olduğu an: B'ye giriş (t) ve A'dan çıkış (tau). Olmuyorsa null */
export function esik(y: Yol): { t: number; tau: number } | null { let a = y.T / 2, b = y.T; if (kazanc(y, b) <= 1e-9) return null; if (kazanc(y, a) > 0) return { t: a, tau: saat(y, a) }; for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (kazanc(y, m) > 0) b = m; else a = m; } return { t: b, tau: saat(y, b) }; }
/** Ellis tüneli: r² = b² + l². l0'dan (dl, h) ile çıkan ışık; bittiği taraf ve açısı */
export function ellis(l0: number, sinA: number, iceri: boolean, b = 1) { let l = l0, f = 0; const h = Math.hypot(b, l0) * sinA; let v = (iceri ? -1 : 1) * Math.sqrt(Math.max(0, 1 - sinA * sinA)); for (let i = 0; i < 20000 && Math.abs(l) < 400; i++) { const d = 0.01 * Math.hypot(b, l), a = (q: number) => (h * h * q) / (b * b + q * q) ** 2; const v2 = v + (d / 2) * a(l), l2 = l + d * v2; f += (d * h) / (b * b + ((l + l2) / 2) ** 2); v = v2 + (d / 2) * a(l2); l = l2; } return { taraf: Math.sign(l), aci: f }; }
