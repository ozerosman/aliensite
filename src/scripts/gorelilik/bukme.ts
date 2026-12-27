// UZAYI BÜK: ışığın Schwarzschild çevresindeki yolu (saf hesap, çizim yok).
// Birim: kürenin yarıçapı 1. Göz KAMERA uzaklığında, durağan. rs = 2GM/c² (küre yarıçapı cinsinden).
// Yol bir düzlemde kalır; u = 1/r için u″ = −u + (3/2) rs u² (Binet). φ gözün yönünden ölçülür.
export const KAMERA = 30;
/** Küre 12 km yarıçaplı; Güneş kütlesinin rs'si 2,953 km. */
export const KURE_KM = 12;
export const GUNES_RS_KM = 2.953;
export const kutleden = (gunes: number) => (gunes * GUNES_RS_KM) / KURE_KM;
/** Buchdahl sınırı: durağan bir küre 9/8 rs'den küçük olamaz. */
export const COKME_RS = 8 / 9;

export type Son = 'kacti' | 'kure' | 'ufuk';
export interface Yol { son: Son; /** kaçtıysa yönün, çarptıysa çarpma yerinin φ açısı */ phi: number; noktalar?: [number, number][] }

/**
 * Gözden, kütle doğrultusuyla `teta` açısı yaparak çıkan ışını geriye doğru izler.
 * `R`: kürenin yarıçapı; 0 ise küre yok, kara delik.
 */
export function izle(teta: number, rs: number, R: number, r0 = KAMERA, noktali = false, adim = 0.02): Yol {
  const f0 = Math.sqrt(1 - rs / r0);
  let u = 1 / r0, v = (Math.cos(teta) / Math.max(1e-9, Math.sin(teta))) * u * f0, phi = 0;
  const uSon = R > 0 ? 1 / R : 1 / rs, noktalar: [number, number][] | undefined = noktali ? [[r0, 0]] : undefined;
  const g = (x: number) => -x + 1.5 * rs * x * x;
  // Kütleye neredeyse dümdüz giden ışında u çok hızlı büyür: adım küçülür
  for (let i = 0; i < 6000 && phi < 8 * Math.PI; i++) {
    const h = Math.min(adim, 0.12 * (u + 0.02) / (Math.abs(v) + 1e-9) + 1e-6);
    const k1u = v, k1v = g(u), k2u = v + (h / 2) * k1v, k2v = g(u + (h / 2) * k1u), k3u = v + (h / 2) * k2v, k3v = g(u + (h / 2) * k2u), k4u = v + h * k3v, k4v = g(u + h * k3u);
    const u2 = u + (h / 6) * (k1u + 2 * k2u + 2 * k3u + k4u), v2 = v + (h / 6) * (k1v + 2 * k2v + 2 * k3v + k4v);
    if (u2 <= 0) {
      // u = 0'ı kübik Hermite üstünde ikiye bölerek bul
      let a = 0, b = 1;
      for (let k = 0; k < 40; k++) { const s = (a + b) / 2, s2 = s * s, s3 = s2 * s, d = (2 * s3 - 3 * s2 + 1) * u + (s3 - 2 * s2 + s) * h * v + (-2 * s3 + 3 * s2) * u2 + (s3 - s2) * h * v2; if (d > 0) a = s; else b = s; }
      return { son: 'kacti', phi: phi + a * h, noktalar };
    }
    if (u2 >= uSon) { const s = (uSon - u) / (u2 - u); phi += s * h; noktalar?.push([1 / uSon, phi]); return { son: R > 0 ? 'kure' : 'ufuk', phi, noktalar }; }
    u = u2; v = v2; phi += h;
    noktalar?.push([1 / u, phi]);
  }
  return { son: 'ufuk', phi, noktalar };
}

/** Kürenin (ya da gölgenin) görünen yarıçapı, radyan: bu açının içindeki ışın geri dönmez. Kapalı biçim. */
export function kenarAcisi(rs: number, R: number, r0 = KAMERA): number {
  const b = R > 1.5 * rs ? R / Math.sqrt(1 - rs / R) : 1.5 * Math.sqrt(3) * rs;
  return Math.asin(Math.min(1, (b * Math.sqrt(1 - rs / r0)) / r0));
}

/** Kaynağın kütleye göre gerçek açısı: ekranda `teta`da görülen ışık nereden geldi. Sapma yoksa β = θ. */
export const beta = (teta: number, rs: number, R: number, r0 = KAMERA) => { const y = izle(teta, rs, R, r0); return y.son === 'kacti' ? Math.PI - y.phi : NaN; };

/** Einstein halkasının açısı (β = 0). Küre halkayı örtüyorsa null. */
export function halkaAcisi(rs: number, R: number, r0 = KAMERA): number | null {
  let a = kenarAcisi(rs, R, r0) * 1.0005 + 1e-6, b = Math.PI * 0.9;
  if (!(beta(a, rs, R, r0) < 0)) return null;
  for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (beta(m, rs, R, r0) < 0) a = m; else b = m; }
  return (a + b) / 2;
}

export const TABLO_N = 1024;
/**
 * Gölgelendiricinin okuduğu tablo, iki satır. Satır 0 kenarın dışı: θ = θk + (π−θk) s², değer β.
 * Satır 1 kenarın içi: θ = θk (1 − (1−s)²), değer çarpma yerinin φ'si. Karesel dağılım, değerin hızlı değiştiği kenara sık örnek koyar.
 */
export function tablo(rs: number, R: number, r0 = KAMERA, hedef = new Float32Array(TABLO_N * 2)): Float32Array {
  const k = kenarAcisi(rs, R, r0), n = TABLO_N - 1;
  for (let i = 0; i <= n; i++) {
    const s = i / n, th = k + (Math.PI - k) * Math.max(s, 0.25 / n) ** 2, y = izle(Math.min(th, Math.PI - 1e-6), rs, R, r0);
    hedef[i] = y.son === 'kacti' ? Math.PI - y.phi : i ? 0 : -20;
    if (R > 0) { const ti = k * (1 - (1 - s) ** 2) * 0.99999 + 1e-7, z = izle(ti, rs, R, r0); hedef[TABLO_N + i] = z.phi; } else hedef[TABLO_N + i] = 0;
  }
  return hedef;
}
