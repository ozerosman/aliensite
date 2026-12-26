// GİZA: Orion kuşağı ile üç piramidin yerleşimi (SPEKÜLASYON, "Orion ilişkisi"). Saf hesap, testli.
// Yaptığım iş: kuşağın üç yıldızını o yıla ilerletiyorum (presesyon), gökteki dizilimi düzleme alıyorum ve üç piramidin merkezine en iyi oturacak
// benzerlik dönüşümünü (döndürme + ölçek + öteleme, istenirse ayna) buluyorum; kalan uyuşmazlığı metre olarak veriyorum.
// Kuşak yıldızlarının öz hareketini hesaba katmadım (bu yıldızlar için küçük). Piramit merkezleri yaklaşık koordinatlar.
const RAD = Math.PI / 180;
const ARCSEC = RAD / 3600;

export interface Yildiz { ad: string; ra: number; dec: number } // derece, J2000
export const KUSAK: Yildiz[] = [
  // Hufu = Alnitak, Hafre = Alnilam, Menkaure = Mintaka (Bauval'in eşleştirmesi). Değerler yaklaşık J2000.
  { ad: 'Alnitak', ra: 5.6793 * 15, dec: -1.943 },
  { ad: 'Alnilam', ra: 5.6036 * 15, dec: -1.202 },
  { ad: 'Mintaka', ra: 5.5334 * 15, dec: -0.299 },
];

/** J2000'den T Jülyen yüzyılı sonrasına presesyon (IAU 1976 polinomu; 4500 yıl için doğruluğu derece mertebesinde). Girdi/çıktı: derece. */
export function presesyon(ra: number, dec: number, T: number): { ra: number; dec: number } {
  const zeta = (2306.2181 * T + 0.30188 * T * T + 0.017998 * T ** 3) * ARCSEC;
  const z = (2306.2181 * T + 1.09468 * T * T + 0.018203 * T ** 3) * ARCSEC;
  const th = (2004.3109 * T - 0.42665 * T * T - 0.041833 * T ** 3) * ARCSEC;
  const a0 = ra * RAD, d0 = dec * RAD;
  const A = Math.cos(d0) * Math.sin(a0 + zeta);
  const B = Math.cos(th) * Math.cos(d0) * Math.cos(a0 + zeta) - Math.sin(th) * Math.sin(d0);
  const C = Math.sin(th) * Math.cos(d0) * Math.cos(a0 + zeta) + Math.cos(th) * Math.sin(d0);
  let r = (Math.atan2(A, B) + z) / RAD; r = ((r % 360) + 360) % 360;
  return { ra: r, dec: Math.asin(Math.max(-1, Math.min(1, C))) / RAD };
}
/** Takvim yılı (MÖ n → −(n−1)) için T. */
export const yilT = (astroYil: number) => (astroYil - 2000) / 100;

/** Teğet düzlem (gnomonik) koordinatları, derece: x doğu, y kuzey; merkez (ra0, dec0). */
export function teget(ra: number, dec: number, ra0: number, dec0: number) {
  const a = ra * RAD, d = dec * RAD, a0 = ra0 * RAD, d0 = dec0 * RAD;
  const c = Math.sin(d0) * Math.sin(d) + Math.cos(d0) * Math.cos(d) * Math.cos(a - a0);
  return { x: (Math.cos(d) * Math.sin(a - a0)) / c / RAD, y: (Math.cos(d0) * Math.sin(d) - Math.sin(d0) * Math.cos(d) * Math.cos(a - a0)) / c / RAD };
}

export interface Nk { x: number; y: number }
export interface Benzerlik { olcek: number; donus: number; kalan: number[]; rms: number; donusmus: Nk[] }
/** P (yıldızlar, derece) → Q (piramit merkezleri, m): Q ≈ s R P + t. aynala: P'nin x'ini ters çevir (gökyüzünü içeriden/dışarıdan görmek). */
export function benzerlik(P: Nk[], Q: Nk[], aynala = false): Benzerlik {
  const p = P.map((v) => ({ x: aynala ? -v.x : v.x, y: v.y }));
  const n = p.length;
  const mp = { x: p.reduce((a, b) => a + b.x, 0) / n, y: p.reduce((a, b) => a + b.y, 0) / n };
  const mq = { x: Q.reduce((a, b) => a + b.x, 0) / n, y: Q.reduce((a, b) => a + b.y, 0) / n };
  let re = 0, im = 0, den = 0;
  for (let i = 0; i < n; i++) {
    const a = { x: p[i].x - mp.x, y: p[i].y - mp.y }, b = { x: Q[i].x - mq.x, y: Q[i].y - mq.y };
    re += a.x * b.x + a.y * b.y; im += a.x * b.y - a.y * b.x; den += a.x * a.x + a.y * a.y;
  }
  const s = Math.hypot(re, im) / den, th = Math.atan2(im, re);
  const c = Math.cos(th), sn = Math.sin(th);
  const don = p.map((v) => ({ x: mq.x + s * (c * (v.x - mp.x) - sn * (v.y - mp.y)), y: mq.y + s * (sn * (v.x - mp.x) + c * (v.y - mp.y)) }));
  const kalan = don.map((v, i) => Math.hypot(v.x - Q[i].x, v.y - Q[i].y));
  return { olcek: s, donus: th / RAD, kalan, rms: Math.sqrt(kalan.reduce((a, b) => a + b * b, 0) / n), donusmus: don };
}

/** Kuşağın (Mintaka → Alnitak) çizgisinin kuzeyden sapması (derece, doğuya doğru +) ve yıldızların teğet düzlem noktaları; epoch: astronomik yıl (MÖ n → 1−n). */
export function kusakDuzlemi(astroYil: number) {
  const T = yilT(astroYil);
  const yil = KUSAK.map((s) => presesyon(s.ra, s.dec, T));
  const merkez = yil[1];
  const pts = yil.map((s) => teget(s.ra, s.dec, merkez.ra, merkez.dec));
  const dx = pts[0].x - pts[2].x, dy = pts[0].y - pts[2].y;
  return { pts, yil, egimKuzeyden: Math.atan2(dx, dy) / RAD, ayrim: Math.hypot(dx, dy) };
}
