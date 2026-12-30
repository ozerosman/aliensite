// DÖNEN KARA DELİK (Kerr), G = c = M = 1. a: dönüş, 0 (durgun) – 1 (en çok). eps = 1 − a, sınıra çok yakında da duyarlı kalsın diye ayrı.
// Bardeen, Press ve Teukolsky 1972. Yalnız ekvator düzlemi, yörünge delikle aynı yöne.
export const ufuk = (a: number) => 1 + Math.sqrt(Math.max(0, (1 - a) * (1 + a)));
/** Kararlı en iç çember yörünge (ISCO) */
export function kararli(a: number, eps = 1 - a): number {
  const z1 = 1 + Math.cbrt(eps * (1 + a)) * (Math.cbrt(1 + a) + Math.cbrt(eps)), z2 = Math.sqrt(3 * a * a + z1 * z1);
  return 3 + z2 - Math.sqrt((3 - z1) * (3 + z1 + 2 * z2));
}
/** Işığın çember çizdiği yer; daha içeride yörünge yok */
export const isikCember = (a: number) => 2 * (1 + Math.cos((2 / 3) * Math.acos(-a)));
/** Çember yörüngede uzaktaki saate göre açısal hız */
export const acisal = (r: number, a: number) => 1 / (r ** 1.5 + a);
/** Çember yörüngedeki 1 saat, uzakta kaç saat (dt/dtau) */
export function carpan(r: number, a: number): number { const q = r ** -1.5; return (1 + a * q) / Math.sqrt(1 - 3 / r + 2 * a * q); }
/** En içteki kararlı yörüngede 1 saat, uzakta kaç saat */
export const enCok = (eps: number) => carpan(kararli(1 - eps, eps), 1 - eps);
/** Uzayın sürüklenme hızı (dönmeden düşenin açısal hızı) */
export const surukleme = (r: number, a: number) => (2 * a * r) / A(r, a);
const D = (r: number, a: number) => r * r - 2 * r + a * a, A = (r: number, a: number) => (r * r + a * a) ** 2 - a * a * D(r, a);

export interface Cisim { r: number; f: number; vr: number; E: number; L: number }
/** Çember yörüngeye koy; içeri çok hafif itilmiş. Yörünge olmayan yerde dönmeden bırakılmış */
export function yorungeye(r: number, a: number, itis = 1e-3): Cisim {
  if (r <= isikCember(a) * 1.002) return { r, f: 0, vr: 0, E: Math.sqrt((D(r, a) * r * r) / A(r, a)), L: 0 };
  const q = r ** -1.5, n = Math.sqrt(1 - 3 / r + 2 * a * q);
  return { r, f: 0, vr: -itis, E: (1 - 2 / r + a * q) / n, L: (Math.sqrt(r) * (1 - 2 * a * q + (a * a) / (r * r))) / n };
}
/** Çok uzaktan, hiç döndürülmeden düşen cisim */
export const dusen = (r: number, f: number, a: number): Cisim => ({ r, f, vr: -Math.sqrt((2 / r) * (1 + (a * a) / (r * r))), E: 1, L: 0 });
const turev = (r: number, vr: number, c: Cisim, a: number) => { const { E, L } = c, d = D(r, a), ts = ((r * r + a * a + (2 * a * a) / r) * E - (2 * a * L) / r) / d; return [vr / ts, (-1 / r ** 2 + (L * L - a * a * (E * E - 1)) / r ** 3 - (3 * (L - a * E) ** 2) / r ** 4) / ts, ((1 - 2 / r) * L + (2 * a * E) / r) / d / ts]; };
/** Uzaktaki saatle dt kadar ilerletir (jeodezik, RK4). Ufka yaklaşınca cisim dışarıdan bakana göre orada asılı kalıp delikle döner */
export function ilerlet(c: Cisim, a: number, dt: number): void {
  const n = Math.max(1, Math.ceil(dt / 0.02)), h = dt / n, u = ufuk(a);
  for (let i = 0; i < n; i++) {
    if (c.r < u * 1.004) { c.vr = 0; c.f += surukleme(c.r, a) * h; continue; }
    const k1 = turev(c.r, c.vr, c, a), k2 = turev(c.r + (h / 2) * k1[0], c.vr + (h / 2) * k1[1], c, a), k3 = turev(c.r + (h / 2) * k2[0], c.vr + (h / 2) * k2[1], c, a), k4 = turev(c.r + h * k3[0], c.vr + h * k3[1], c, a), g = (j: number) => (h / 6) * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j]);
    c.r = Math.max(u * 1.002, c.r + g(0)); c.vr += g(1); c.f += g(2);
  }
}
/** Filmdeki "1 saat = 7 yıl" ve bunun istediği dönüş (enCok = 7 yıl) */
export const FILM = 7 * 8766;
export const filmEps = (() => { let a = -16, b = -2; for (let i = 0; i < 80; i++) { const m = (a + b) / 2; if (enCok(10 ** m) > FILM) a = m; else b = m; } return 10 ** ((a + b) / 2); })();
/** 100 milyon Güneş (filmdeki kara delik): uzunluk ve zaman birimi */
export const G_KM = 1.476625e8, G_SN = 492.549;
