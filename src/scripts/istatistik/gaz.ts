// TAM GERİ SARILABİLEN GAZ. Konumlar tam sayı (kutu boyunun milyonda biri) ve adım Levesque–Verlet 1993'ün yöntemi:
//   yeni = 2·şimdi − önceki + yuvarla(ivme·dt²)
// İvme yalnız şimdiki konuma bağlı olduğundan şimdi ile önceki yer değiştirince hareket son basamağına kadar geriye döner.
export const BIR = 1e6, EN = 1.5, BOY = 1, DT = 1 / 240, K = 2600;
export class Gaz {
  n: number; cap: number; x: Float64Array; y: Float64Array; ex: Float64Array; ey: Float64Array; private fx: Float64Array; private fy: Float64Array; bas: Int32Array; son: Int32Array; private gx: number; private gy: number;
  /** n top; cap: çap (kutu boyu 1). Toplar x < bolge içinde başlar */
  constructor(n: number, cap: number, bolge: number, tohum = 1, hiz = 0.3) {
    this.n = n; this.cap = cap; this.x = new Float64Array(n); this.y = new Float64Array(n); this.ex = new Float64Array(n); this.ey = new Float64Array(n); this.fx = new Float64Array(n); this.fy = new Float64Array(n); this.gx = Math.max(1, Math.floor(EN / cap)); this.gy = Math.max(1, Math.floor(BOY / cap)); this.bas = new Int32Array(this.gx * this.gy); this.son = new Int32Array(n);
    let t = (tohum * 48271) % 2147483647; const rs = () => ((t = (t * 48271) % 2147483647) / 2147483647); for (let i = 0; i < 5; i++) rs(); const c = cap;
    for (let i = 0; i < n; i++) for (let d = 0; ; d++) { const a = c + rs() * (bolge - 2 * c), b = c + rs() * (BOY - 2 * c); let ok = true; for (let j = 0; j < i && ok; j++) if ((a * BIR - this.x[j]) ** 2 + (b * BIR - this.y[j]) ** 2 < (c * BIR) ** 2) ok = false; if (ok || d > 4000) { this.x[i] = Math.round(a * BIR); this.y[i] = Math.round(b * BIR); break; } }
    for (let i = 0; i < n; i++) { const f = 2 * Math.PI * rs(), v = hiz * Math.sqrt(-Math.log(1 - 0.98 * rs())); this.ex[i] = this.x[i] - Math.round(v * Math.cos(f) * DT * BIR); this.ey[i] = this.y[i] - Math.round(v * Math.sin(f) * DT * BIR); }
  }
  /** duvar: ortadaki bölmenin yeri (yoksa EN) */
  adim(duvar = EN) {
    const { n, x, y, ex, ey, fx, fy, gx, gy, bas, son } = this, c = this.cap * BIR, R = c / 2, W = duvar * BIR, H = BOY * BIR, k = K * DT * DT; fx.fill(0); fy.fill(0); bas.fill(-1);
    const hx = (EN * BIR) / gx, hy = H / gy, q = (v: number, g: number) => (v < 0 ? 0 : v >= g ? g - 1 : v);
    for (let i = 0; i < n; i++) { const g = q(Math.floor(x[i] / hx), gx) + gx * q(Math.floor(y[i] / hy), gy); son[i] = bas[g]; bas[g] = i; }
    for (let i = 0; i < n; i++) {
      const a = q(Math.floor(x[i] / hx), gx), b = q(Math.floor(y[i] / hy), gy);
      for (let v = Math.max(0, b - 1); v <= Math.min(gy - 1, b + 1); v++) for (let u = Math.max(0, a - 1); u <= Math.min(gx - 1, a + 1); u++) for (let j = bas[u + gx * v]; j >= 0; j = son[j]) if (j < i) { const dx = x[i] - x[j], dy = y[i] - y[j], r2 = dx * dx + dy * dy; if (r2 < c * c && r2 > 0) { const r = Math.sqrt(r2), f = (k * (c - r)) / r; fx[i] += f * dx; fy[i] += f * dy; fx[j] -= f * dx; fy[j] -= f * dy; } }
      if (x[i] < R) fx[i] += 2 * k * (R - x[i]); if (x[i] > W - R) fx[i] -= 2 * k * (x[i] - W + R); if (y[i] < R) fy[i] += 2 * k * (R - y[i]); if (y[i] > H - R) fy[i] -= 2 * k * (y[i] - H + R);
    }
    for (let i = 0; i < n; i++) { const a = 2 * x[i] - ex[i] + Math.round(fx[i]), b = 2 * y[i] - ey[i] + Math.round(fy[i]); ex[i] = x[i]; ey[i] = y[i]; x[i] = a; y[i] = b; }
  }
  /** Bütün hızları ters çevir */
  geri() { [this.x, this.ex] = [this.ex, this.x]; [this.y, this.ey] = [this.ey, this.y]; }
  /** Bir topu kutunun milyonda biri kadar kaydır */
  durt(i: number) { this.x[i] += 1; this.ex[i] += 1; }
  solda(sinir: number) { let s = 0; for (let i = 0; i < this.n; i++) if (this.x[i] < sinir * BIR) s++; return s; }
  enerji() { let e = 0; for (let i = 0; i < this.n; i++) e += ((this.x[i] - this.ex[i]) ** 2 + (this.y[i] - this.ey[i]) ** 2) / 2; return e / (BIR * DT) ** 2; }
}
/** n toptan k'sinin solda olma olasılığı (yarı yarıya) */
export function binom(n: number, k: number): number { let l = -n * Math.LN2; for (let i = 1; i <= k; i++) l += Math.log(n - k + i) - Math.log(i); return Math.exp(l); }
const tr = (v: number, b = 0) => v.toFixed(b).replace('.', ',');
const buyuk = (v: number) => (v < 1e3 ? `${Math.round(v)}` : v < 1e6 ? `${tr(v / 1e3, v < 1e4 ? 1 : 0).replace(',0', '')} bin` : v < 1e9 ? `${tr(v / 1e6, v < 1e7 ? 1 : 0).replace(',0', '')} milyon` : v < 1e12 ? `${tr(v / 1e9, v < 1e10 ? 1 : 0).replace(',0', '')} milyar` : v < 1e15 ? `${tr(v / 1e12, 0)} trilyon` : '');
/** Saniyede bir yeni dizilişle, hepsinin solda çıkması için ortalama bekleyiş (2^n saniye) */
export function bekleyis(n: number): string {
  const s = 2 ** n, y = s / 3.156e7, evren = y / 1.38e10; if (s < 100) return `${s} saniye`; if (s < 5400) return `${Math.round(s / 60)} dakika`; if (s < 1.7e5) return `${Math.round(s / 3600)} saat`; if (y < 1) return `${Math.round(s / 86400)} gün`; if (evren < 1) return `${buyuk(y)} yıl`; return buyuk(evren) ? `evrenin yaşının ${buyuk(evren) === '1' ? 'bir' : buyuk(evren)} katı` : `evrenin yaşının 1 ve ${Math.floor(Math.log10(evren))} sıfırlı bir sayı katı`;
}
