// ============================================================================
//  KARA CİSİM RENGİ VE İNCE DİSKİN SICAKLIĞI
//
//  Kara delik motorunun (kara-delik.js) renk tarafı. Sayfadan ve WebGL'den bağımsız,
//  saf hesap; bu yüzden testlerde doğrudan denenebiliyor.
//
//  1) Kara cisim ışıması → ekran rengi
//     Planck yasası B(λ, T) her dalga boyunda ne kadar ışık çıktığını verir. Gözün üç renk
//     duyarlılığıyla (CIE 1931 renk eşleme fonksiyonları x̄, ȳ, z̄) çarpıp 380–780 nm arasında
//     topladığımızda X, Y, Z sayılarını buluruz. Y, gözün gördüğü parlaklıktır. X, Y, Z'yi
//     ekranın renk uzayına (doğrusal sRGB) çeviren sabit bir matris var.
//
//  2) İnce diskin sıcaklığı (Shakura–Sunyaev, Newton yaklaşımı)
//     T(r) ∝ r^(−3/4) · (1 − √(r_iç / r))^(1/4)
//     İç kenarda sıfır (madde orada artık yörüngede kalamıyor, düşüyor), r = (49/36) r_iç'te
//     en yüksek, dışarı doğru r^(−3/4) gibi azalıyor.
//
//  3) Gözlemcinin gördüğü sıcaklık
//     Işık bize gelirken frekansı g kadar değişiyorsa (Doppler + kütleçekimi), kara cisim
//     tayfı yine kara cisim tayfı olarak kalır, sadece sıcaklığı g·T olur (I_ν / ν³ korunur).
//     Bu yüzden rengi ve parlaklığı ayrı ayrı kaydırmaya gerek yok: tabloya g·T ile bakılır.
// ============================================================================

// CIE 1931 renk eşleme fonksiyonları için çok tepeli Gauss yaklaşımı (Wyman, Sloan, Shirley 2013).
const parcali = (x, mu, s1, s2) => {
  const t = (x - mu) / (x < mu ? s1 : s2);
  return Math.exp(-0.5 * t * t);
};
const xBar = (l) => 1.056 * parcali(l, 599.8, 37.9, 31.0) + 0.362 * parcali(l, 442.0, 16.0, 26.7) - 0.065 * parcali(l, 501.1, 20.4, 26.2);
const yBar = (l) => 0.821 * parcali(l, 568.8, 46.9, 40.5) + 0.286 * parcali(l, 530.9, 16.3, 31.1);
const zBar = (l) => 1.217 * parcali(l, 437.0, 11.8, 36.0) + 0.681 * parcali(l, 459.0, 26.0, 13.8);

/** Planck: dalga boyu nm, sıcaklık K. Ortak sabit çarpanlar atılmış (sadece oranlar kullanılıyor). */
function planck(nm, T) {
  const l = nm * 1e-9;
  const c2 = 1.4388e-2; // hc/k, m·K
  return 1 / (Math.pow(l, 5) * (Math.exp(c2 / (l * T)) - 1));
}

/**
 * T sıcaklığındaki kara cismin rengi.
 * @returns {{ r: number, g: number, b: number, Y: number }}
 *   r, g, b: doğrusal sRGB, en büyüğü 1 olacak şekilde (sadece renk tonu);
 *   Y: parlaklık (göreli birim; iki sıcaklığı karşılaştırmak için).
 */
export function karaCisim(T) {
  let X = 0;
  let Y = 0;
  let Z = 0;
  for (let nm = 380; nm <= 780; nm += 5) {
    const B = planck(nm, T);
    X += B * xBar(nm);
    Y += B * yBar(nm);
    Z += B * zBar(nm);
  }
  // XYZ → doğrusal sRGB (D65)
  let r = 3.2406 * X - 1.5372 * Y - 0.4986 * Z;
  let g = -0.9689 * X + 1.8758 * Y + 0.0415 * Z;
  let b = 0.0557 * X - 0.204 * Y + 1.057 * Z;
  // Soğuk cisimlerde mavi kanal ekranın gösterebildiği aralığın dışına (eksiye) düşer; sıfırla.
  r = Math.max(r, 0);
  g = Math.max(g, 0);
  b = Math.max(b, 0);
  const m = Math.max(r, g, b) || 1;
  return { r: r / m, g: g / m, b: b / m, Y };
}

/** Tablonun sıcaklık aralığı (K). Tablo logaritmik aralıklı. */
export const TABLO_T_MIN = 800;
export const TABLO_T_MAX = 40000;
/** Tablodaki parlaklık log10(Y / Y(6500 K)) olarak bu aralığa sıkıştırılıyor. */
export const TABLO_LOG_MIN = -11;
export const TABLO_LOG_ARALIK = 14;

/**
 * Shader'a doku olarak gidecek kara cisim tablosu: n tane RGBA bayt.
 * RGB = renk tonu, A = parlaklığın logaritması (TABLO_LOG_MIN … +TABLO_LOG_ARALIK).
 */
export function karaCisimTablosu(n = 256) {
  const veri = new Uint8Array(n * 4);
  const Yref = karaCisim(6500).Y;
  for (let i = 0; i < n; i++) {
    const T = TABLO_T_MIN * Math.pow(TABLO_T_MAX / TABLO_T_MIN, i / (n - 1));
    const k = karaCisim(T);
    const lg = (Math.log10(k.Y / Yref) - TABLO_LOG_MIN) / TABLO_LOG_ARALIK;
    veri[i * 4] = Math.round(k.r * 255);
    veri[i * 4 + 1] = Math.round(k.g * 255);
    veri[i * 4 + 2] = Math.round(k.b * 255);
    veri[i * 4 + 3] = Math.round(Math.min(Math.max(lg, 0), 1) * 255);
  }
  return veri;
}

/** İnce diskin sıcaklık profilinin şekli (birimsiz): r^(−3/4) (1 − √(rIc/r))^(1/4). */
export function diskProfili(r, rIc) {
  if (r <= rIc) return 0;
  return Math.pow(r, -0.75) * Math.pow(1 - Math.sqrt(rIc / r), 0.25);
}

/** Profilin en yüksek olduğu yarıçap: türevi sıfıra eşitlenince r = (49/36) r_iç çıkar. */
export const diskTepeYaricapi = (rIc) => (49 / 36) * rIc;
