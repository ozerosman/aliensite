// KARA CİSİM IŞIMA RENGİ (Planck yasası → gözün gördüğü renk). Yalancı renk yok: renk, o sıcaklıktaki
// cismin yaydığı ışığın gerçek rengidir. 10 000 K'ın üstünde Planck eğrisinin görünür bölgedeki kuyruğu
// Rayleigh-Jeans kuyruğunda kalır. Osman'ın isteği: renk 10 000 K'ta mavimsi beyaza varsın ve orada KALSIN. Gerçek
// Planck rengi bu noktadan sonra 10⁵ K'a kadar biraz daha maviye kayar (#cdd9ff → #98b3ff); biz 10⁴ K'taki rengi tutarız.
// Yani 10⁴ K'ın üstünde renk gerçeğin biraz soluğudur; bunu PR açıklamasında da yazdık.
// Derindeki sıcaklığı renk değil, parlaklık (parlaklik), HUD sayısı ve yan ölçek anlatır.
//
// Renk eşleme işlevleri: Wyman, Sloan ve Shirley 2013, JCGT 2(2), CIE 1931 için çok-Gauss uyumu.

const h = 6.62607015e-34, c = 2.99792458e8, kB = 1.380649e-23;

function gauss(l: number, mu: number, s1: number, s2: number): number {
  const t = (l - mu) / (l < mu ? s1 : s2);
  return Math.exp(-0.5 * t * t);
}
function xyzEsleme(nm: number): [number, number, number] {
  return [
    1.056 * gauss(nm, 599.8, 37.9, 31.0) + 0.362 * gauss(nm, 442.0, 16.0, 26.7) - 0.065 * gauss(nm, 501.1, 20.4, 26.2),
    0.821 * gauss(nm, 568.8, 46.9, 40.5) + 0.286 * gauss(nm, 530.9, 16.3, 31.1),
    1.217 * gauss(nm, 437.0, 11.8, 36.0) + 0.681 * gauss(nm, 459.0, 26.0, 13.8),
  ];
}
/** Planck yasası: dalga boyu nm, sıcaklık K → spektral ışıma (göreli birim). */
export function planck(nm: number, T: number): number {
  const l = nm * 1e-9;
  return 1 / (l ** 5 * Math.expm1((h * c) / (l * kB * T)));
}

export const RENK_TAVAN = 1e4;
const onbellek = new Map<number, [number, number, number]>();

/**
 * T sıcaklığındaki kara cismin rengi, doğrusal sRGB, en büyük kanal 1'e getirilmiş (yalnız renk, parlaklık değil).
 * Hesapta T en çok RENK_TAVAN (10 000 K) alınır: üstünde renk sabit kalır, derindeki sıcaklığı parlaklık ve sayı anlatır.
 */
export function isinimRengiDogrusal(T: number): [number, number, number] {
  const Tk = Math.min(Math.max(T, 800), RENK_TAVAN);
  const anahtar = Math.round(Tk / 10);
  const bulunan = onbellek.get(anahtar);
  if (bulunan) return bulunan;
  let X = 0, Y = 0, Z = 0;
  for (let nm = 380; nm <= 780; nm += 5) {
    const B = planck(nm, Tk);
    const [x, y, z] = xyzEsleme(nm);
    X += B * x; Y += B * y; Z += B * z;
  }
  let r = 3.2406 * X - 1.5372 * Y - 0.4986 * Z;
  let g = -0.9689 * X + 1.8758 * Y + 0.0415 * Z;
  let b = 0.0557 * X - 0.204 * Y + 1.057 * Z;
  r = Math.max(r, 0); g = Math.max(g, 0); b = Math.max(b, 0);
  const m = Math.max(r, g, b) || 1;
  const sonuc: [number, number, number] = [r / m, g / m, b / m];
  onbellek.set(anahtar, sonuc);
  return sonuc;
}

const kodla = (x: number) => (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055);

/** Aynı renk, ekranın sRGB kodlamasında 0..1. */
export function isinimRengiSRGB(T: number): [number, number, number] {
  const [r, g, b] = isinimRengiDogrusal(T);
  return [kodla(r), kodla(g), kodla(b)];
}

export function isinimRengiHex(T: number): string {
  const [r, g, b] = isinimRengiSRGB(T);
  return '#' + [r, g, b].map((x) => Math.round(Math.min(1, Math.max(0, x)) * 255).toString(16).padStart(2, '0')).join('');
}

/**
 * Ekranda gösterilecek parlaklık, 0..1. Stefan–Boltzmann: yüzeyin saldığı güç T⁴ ile artar; ekrana sığması için
 * burada logaritmik bir eşleme kullanılır (700 K → 0, yani gözle görülür ışımanın başladığı yer; 2·10⁷ K → 1). Bu bir gösterim kodlamasıdır, ölçülmüş
 * parlaklık oranı değildir; yan ölçek bunu yazar.
 */
/** Parlaklık kodlamasının tabanı (K): bunun altı 0. */
export const PARLAK_TABAN = 700;
export function parlaklik(T: number): number {
  const t = (Math.log10(Math.max(T, 1)) - Math.log10(PARLAK_TABAN)) / (Math.log10(2e7) - Math.log10(PARLAK_TABAN));
  return Math.min(1, Math.max(0, t));
}
