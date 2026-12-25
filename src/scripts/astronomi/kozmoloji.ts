// Düz ΛCDM kozmolojisi: uzaklık, geri bakış zamanı, evren ufku ve ölçek çarpanı a(t).
// Gezgin (v0.35) bunları galaksi kartlarında, evrenin ufkunda ve genişleme kaydırıcısında kullanır.
// Hiçbir yerde çizim yok; yalnız sayı hesabı. Testi: tests/kozmoloji.test.ts

export const C_KMS = 299792.458; // ışık hızı, km/s (tanım gereği tam)
export const MPC_KM = 3.0856775814913673e19; // 1 Mpc, km
export const GYR_S = 3.15576e16; // 1 Gyr, saniye (Jülyen yılı)

/** Kozmoloji parametreleri. `kaynak` ve `olcu` kartlarda ve sayfada olduğu gibi gösterilir. */
export interface Kozmoloji {
  H0: number; // km/s/Mpc
  Om: number; // madde (karanlık + baryonik)
  Or: number; // ışınım (foton + göreli nötrino)
  OL: number; // karanlık enerji = 1 - Om - Or (düzlük varsayımı)
}

/**
 * Planck 2018 (Planck Collaboration 2020, A&A 641, A6), TT,TE,EE+lowE+lensing.
 * ÖLÇÜLEN (makale özetinden okundu): H0 = 67,4 ± 0,5 ; Ωm = 0,315 ± 0,007 ; Neff = 3,046.
 * HESAP: Ωr h² = 2,4728e-5 · (T0/2,7255)^4 · (1 + 0,2271·Neff). T0 = 2,7255 K (FIRAS) elle girildi, yaklaşık.
 * VARSAYIM: evren uzayda düzdür (Ωk = 0) ve karanlık enerji kozmolojik sabittir (w = -1).
 */
export const PLANCK_2018_KAYNAK = 'Planck Collaboration 2020, A&A 641, A6';
export const H0_SH0ES_NOT =
  'Hubble gerilimi: cepheid ve süpernova ölçümleri (SH0ES) yaklaşık 73 km/s/Mpc, CMB\'den çıkarılan Planck değeri 67,4. İki yöntem birbirini tutmuyor; kim haklı bilinmiyor. Bu sayfa Planck\'ı kullanır, uzaklıkların yüzde 8 kadarı bu seçime bağlıdır.';

export const T0_CMB = 2.7255;
const NEFF = 3.046;
const H0_PLANCK = 67.4;
const OM_PLANCK = 0.315;

function isinim(H0: number): number {
  const h = H0 / 100;
  return (2.4728e-5 * Math.pow(T0_CMB / 2.7255, 4) * (1 + 0.2271 * NEFF)) / (h * h);
}

export function kozmolojiYap(H0 = H0_PLANCK, Om = OM_PLANCK): Kozmoloji {
  const Or = isinim(H0);
  return { H0, Om, Or, OL: 1 - Om - Or };
}

export const PLANCK: Kozmoloji = kozmolojiYap();

/** CMB'nin son saçılma yüzeyinin kırmızıya kayması. Planck 2018 Tablo 2 değeri, yaklaşık (tablo bu oturumda yeniden okunmadı). */
export const Z_CMB = 1089.9;

/** E(a) = H(a)/H0 */
export function E(a: number, k: Kozmoloji = PLANCK): number {
  return Math.sqrt(k.Or / (a * a * a * a) + k.Om / (a * a * a) + k.OL);
}

/** Simpson, n çift. */
function simpson(f: (x: number) => number, x0: number, x1: number, n = 2000): number {
  const h = (x1 - x0) / n;
  let s = f(x0) + f(x1);
  for (let i = 1; i < n; i++) s += f(x0 + i * h) * (i % 2 ? 4 : 2);
  return (s * h) / 3;
}

/** c/H0, Mpc cinsinden (Hubble uzunluğu). */
export function hubbleUzunlugu(k: Kozmoloji = PLANCK): number {
  return C_KMS / k.H0;
}
/** 1/H0, Gyr cinsinden. */
export function hubbleZamani(k: Kozmoloji = PLANCK): number {
  return (MPC_KM / k.H0 / GYR_S);
}

// a² E(a) = sqrt(Or + Om a + OL a⁴): a→0'da sonlu, böylece integraller sıfırdan başlayabilir.
const Q = (a: number, k: Kozmoloji) => Math.sqrt(k.Or + k.Om * a + k.OL * a * a * a * a);

/** Eş-hareketli uzaklık (bugünkü uzaklık), Mpc: a'da yayılan ışığın bugün bulunduğu yer. */
export function esHareketliUzaklik(z: number, k: Kozmoloji = PLANCK): number {
  if (z <= 0) return 0;
  const a = 1 / (1 + z);
  return hubbleUzunlugu(k) * simpson((x) => 1 / Q(x, k), a, 1, 4000);
}

/** Geri bakış zamanı, Gyr: ışık yola çıkalı geçen süre. */
export function geriBakis(z: number, k: Kozmoloji = PLANCK): number {
  if (z <= 0) return 0;
  const a = 1 / (1 + z);
  return hubbleZamani(k) * simpson((x) => x / Q(x, k), a, 1, 4000);
}

/** t(a): büyük patlamadan a'ya kadar geçen süre, Gyr. a > 1 gelecektir. */
export function zamanA(a: number, k: Kozmoloji = PLANCK): number {
  return hubbleZamani(k) * simpson((x) => x / Q(x, k), 0, a, 4000);
}

/** Evrenin yaşı, Gyr. */
export function evrenYasi(k: Kozmoloji = PLANCK): number {
  return zamanA(1, k);
}

/** a(t): ölçek çarpanı, t Gyr (büyük patlamadan itibaren). İkiye bölmeyle ters çevirir. */
export function olcekCarpani(tGyr: number, k: Kozmoloji = PLANCK): number {
  let lo = 1e-6;
  let hi = 1;
  while (zamanA(hi, k) < tGyr && hi < 1e6) hi *= 2;
  for (let i = 0; i < 60; i++) {
    const m = 0.5 * (lo + hi);
    if (zamanA(m, k) < tGyr) lo = m;
    else hi = m;
  }
  return 0.5 * (lo + hi);
}

/** Parçacık ufku (gözlenebilir evrenin yarıçapı) bugün, eş-hareketli Mpc. Büyük patlamadan beri ışığın aldığı eş-hareketli yol. */
export function evrenUfku(k: Kozmoloji = PLANCK): number {
  return hubbleUzunlugu(k) * simpson((x) => 1 / Q(x, k), 0, 1, 4000);
}

/** Yayılma anında a olan ufuk yarıçapı: a anındaki parçacık ufku, eş-hareketli Mpc. */
export function ufukA(a: number, k: Kozmoloji = PLANCK): number {
  return hubbleUzunlugu(k) * simpson((x) => 1 / Q(x, k), 0, a, 4000);
}

/** Eş-hareketli uzaklıktan kırmızıya kayma (ikiye bölme). */
export function zUzaklıktan(D: number, k: Kozmoloji = PLANCK): number {
  if (D <= 0) return 0;
  let lo = 0;
  let hi = 1;
  while (esHareketliUzaklik(hi, k) < D && hi < 1e5) hi *= 2;
  for (let i = 0; i < 60; i++) {
    const m = 0.5 * (lo + hi);
    if (esHareketliUzaklik(m, k) < D) lo = m;
    else hi = m;
  }
  return 0.5 * (lo + hi);
}

/** Görelilikli Doppler: cz benzeri hız (km/s) → z. */
export function zHizdan(v: number): number {
  const b = Math.max(-0.99, Math.min(0.99, v / C_KMS));
  return Math.sqrt((1 + b) / (1 - b)) - 1;
}

/**
 * Hubble akışı için kolay çözüm: hızdan eş-hareketli uzaklık, Mpc. Yalnız YAKIN ve yavaş galaksilerde güvenme:
 * pekuliyer hız (yüzlerce km/s) küçük z'de uzaklığı bozar. Çağıran taraf bunun ölçüm olmadığını kartta yazmalı.
 */
export function uzaklikHizdan(v: number, k: Kozmoloji = PLANCK): number {
  return esHareketliUzaklik(zHizdan(v), k);
}

/** Ölçek çarpanı a iken, bugün D Mpc uzaktaki bağlı olmayan bir galaksinin o anki eş-hareketli konumu D'dir; fiziksel uzaklık a·D. */
export function fizikselUzaklik(D: number, a: number): number {
  return a * D;
}

/** Işık yola çıktığında galaksi bize ne kadar uzaktaydı (Mpc): bugünkü eş-hareketli uzaklık / (1+z). */
export function yayilmaUzakligi(z: number, k: Kozmoloji = PLANCK): number {
  return esHareketliUzaklik(z, k) / (1 + z);
}

/** Açısal çap (derece): fiziksel boyut Dfiz, bugünkü eş-hareketli uzaklık D, ölçek çarpanı a'da değerlendirilen. Yakın nesneler için D ≈ gözlem uzaklığı. */
export function aciDerece(boyutKpc: number, uzaklikKpc: number): number {
  return (2 * Math.atan(boyutKpc / 2 / uzaklikKpc) * 180) / Math.PI;
}
