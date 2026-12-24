// KADİM DÜNYA SAHNESİNİN GÖKYÜZÜ HESABI (v0.18). Ekrana çizmez; sadece hesap yapar, bu yüzden test edilebilir.
//
// Sahnedeki güneş ve yıldızlar süs değil: ziyaretçinin saatindeki ANIN, sahnenin konumunda (Göbeklitepe)
// gökyüzünde nerede olduğu hesaplanıyor. Dünyanın başka yerinde gece olan biri burada gündüzü görür.
//
// Yöntem (Meeus'un düşük duyarlıklı güneş formülü, hata ~0,01°):
//   n    = J2000.0'dan beri geçen gün
//   L, g = güneşin ortalama boylamı ve ortalama anomalisi
//   λ    = L + 1,915° sin g + 0,020° sin 2g        (ekliptik boylam)
//   ε    = 23,439° − 4·10⁻⁷ n                      (ekliptiğin eğikliği)
//   RA, δ = ekliptikten ekvatora dönüşüm
//   LST  = GMST + boylam,  H = LST − RA            (yerel yıldız zamanı ve saat açısı)
//   sin h = sin φ sin δ + cos φ cos δ cos H        (yükseklik)
// Yıldızlar aynı dönüşümden geçer (RA ve δ sabit, LST değişir): gökyüzü gerçek hızıyla döner.

const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;
/** 2000-01-01 12:00 UTC (J2000.0) milisaniye cinsinden. */
export const J2000_MS = Date.UTC(2000, 0, 1, 12, 0, 0);

const norm360 = (x: number) => ((x % 360) + 360) % 360;

/** J2000.0'dan beri geçen gün sayısı (ondalıklı). */
export function gunSayisi(ms: number): number {
  return (ms - J2000_MS) / 86400000;
}

/** Güneşin ekvator koordinatları (derece): RA (0–360) ve sapma δ. */
export function gunesEkvator(n: number): { ra: number; dec: number } {
  const L = norm360(280.46 + 0.9856474 * n);
  const g = norm360(357.528 + 0.9856003 * n) * RAD;
  const lam = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  const eps = (23.439 - 0.0000004 * n) * RAD;
  const ra = norm360(Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)) * DEG);
  const dec = Math.asin(Math.sin(eps) * Math.sin(lam)) * DEG;
  return { ra, dec };
}

/** Greenwich ortalama yıldız zamanı (derece). */
export function gmst(n: number): number {
  return norm360(280.46061837 + 360.98564736629 * n);
}

export interface Ufuk {
  /** Yükseklik (derece): ufukta 0, tepede 90. Kırılmasız (geometrik). */
  yuk: number;
  /** Yön (derece): kuzeyden doğuya doğru ölçülür. Kuzey 0, doğu 90, güney 180, batı 270. */
  yon: number;
}

/** Ekvator koordinatlarını (RA, δ derece) bir yerin ufuk koordinatlarına çevirir. enlem, boylam derece (doğu +). */
export function ufugaCevir(ra: number, dec: number, n: number, enlem: number, boylam: number): Ufuk {
  const H = (gmst(n) + boylam - ra) * RAD; // saat açısı
  const f = enlem * RAD;
  const d = dec * RAD;
  const sinH = Math.sin(H);
  const cosH = Math.cos(H);
  const yuk = Math.asin(Math.sin(f) * Math.sin(d) + Math.cos(f) * Math.cos(d) * cosH) * DEG;
  const yon = norm360(Math.atan2(-Math.cos(d) * sinH, Math.sin(d) * Math.cos(f) - Math.cos(d) * Math.sin(f) * cosH) * DEG);
  return { yuk, yon };
}

/** Güneşin o andaki, o yerdeki (geometrik) yüksekliği ve yönü. */
export function gunesKonumu(ms: number, enlem: number, boylam: number): Ufuk {
  const n = gunSayisi(ms);
  const { ra, dec } = gunesEkvator(n);
  return ufugaCevir(ra, dec, n, enlem, boylam);
}

/**
 * Atmosfer kırılması (Sæmundsson): ufka yakın cisimler gerçek yüksekliklerinden biraz yukarıda görünür.
 * Girdi geometrik yükseklik (derece), çıktı görünen yükselme miktarı (derece). Güneş ufuktayken ~0,5°.
 */
export function kirilma(yuk: number): number {
  if (yuk < -2) return 0;
  const h = Math.max(yuk, -1);
  const dakika = 1.02 / Math.tan((h + 10.3 / (h + 5.11)) * RAD);
  const k = dakika / 60;
  // -2° ile -1° arasında kırılma sıfıra yumuşakça iner (formül -1°'nin altında geçerli değil)
  return yuk < -1 ? k * (yuk + 2) : k;
}

// ---------------------------------------------------------------------------------------------
// Gökyüzünün rengi: güneşin yüksekliğinden
// ---------------------------------------------------------------------------------------------

export type RGB = [number, number, number];
const karis = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const sinirla = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const yumusak = (a: number, b: number, x: number) => {
  const t = sinirla((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/**
 * Güneşin yüksekliğine göre gökyüzü: tepe rengi, ufuk rengi.
 * Anahtar noktalar: gündüz Rayleigh saçılmasının mavisi, gün batımında ufuktaki turuncu (mavi ışık yolda saçılıp azalıyor),
 * sivil alacakaranlığın sonu (−6°), denizcilik (−12°) ve astronomik alacakaranlığın sonu (−18°).
 */
const SEMA: { yuk: number; tepe: RGB; ufuk: RGB }[] = [
  { yuk: -18, tepe: [14, 20, 48], ufuk: [30, 34, 62] },
  { yuk: -12, tepe: [24, 36, 76], ufuk: [78, 64, 96] },
  { yuk: -6, tepe: [52, 76, 124], ufuk: [196, 120, 112] },
  { yuk: -1, tepe: [96, 128, 176], ufuk: [238, 156, 100] },
  { yuk: 4, tepe: [118, 156, 198], ufuk: [242, 190, 128] },
  { yuk: 15, tepe: [124, 172, 212], ufuk: [240, 214, 160] },
  { yuk: 40, tepe: [112, 168, 216], ufuk: [236, 224, 186] },
];

export interface GokRengi {
  tepe: RGB;
  ufuk: RGB;
  /** 0 gece, 1 tam gündüz: kara ve bulutların ne kadar aydınlandığı. */
  isik: number;
  /** Alacakaranlıkta güneşin doğrultusundaki sıcak parıltının gücü (0–1). */
  parilti: number;
}

export function gokRengi(gunesYuk: number): GokRengi {
  const y = sinirla(gunesYuk, SEMA[0].yuk, SEMA[SEMA.length - 1].yuk);
  let i = 0;
  while (i < SEMA.length - 2 && y > SEMA[i + 1].yuk) i++;
  const a = SEMA[i];
  const b = SEMA[i + 1];
  const t = (y - a.yuk) / (b.yuk - a.yuk);
  // Parıltı: güneş ufka yakınken (−8° … +12°) en güçlü
  const parilti = yumusak(-8, 0, gunesYuk) * (1 - yumusak(4, 24, gunesYuk));
  return { tepe: karis(a.tepe, b.tepe, t), ufuk: karis(a.ufuk, b.ufuk, t), isik: yumusak(-8, 12, gunesYuk), parilti };
}

/**
 * Bir yıldızın görünürlüğü (0–1). Gökyüzü kararırken önce parlak yıldızlar çıkar:
 * kadir (magnitude) küçüldükçe yıldız daha parlaktır; eşik güneşin yüksekliği.
 */
export function yildizGorunurlugu(gunesYuk: number, kadir: number): number {
  const esik = -3 - 1.6 * kadir; // kadir 0 → −3°, kadir 5 → −11°
  return yumusak(esik, esik - 4, gunesYuk);
}

// ---------------------------------------------------------------------------------------------
// Yıldızlar
// ---------------------------------------------------------------------------------------------

export interface Yildiz {
  ra: number; // derece
  dec: number; // derece
  kadir: number;
}

/** Parlak yıldızlar, J2000 konumları (yaklaşık; RA saat→derece çevrilmiş). Ad: yalnız bakınca tanımak için. */
const PARLAK: { ad: string; raSaat: number; dec: number; kadir: number }[] = [
  { ad: 'Sirius', raSaat: 6.7525, dec: -16.716, kadir: -1.46 },
  { ad: 'Arcturus', raSaat: 14.261, dec: 19.182, kadir: -0.05 },
  { ad: 'Vega', raSaat: 18.6156, dec: 38.784, kadir: 0.03 },
  { ad: 'Capella', raSaat: 5.2782, dec: 45.998, kadir: 0.08 },
  { ad: 'Rigel', raSaat: 5.2423, dec: -8.202, kadir: 0.13 },
  { ad: 'Procyon', raSaat: 7.655, dec: 5.225, kadir: 0.34 },
  { ad: 'Betelgeuse', raSaat: 5.9195, dec: 7.407, kadir: 0.42 },
  { ad: 'Altair', raSaat: 19.8464, dec: 8.868, kadir: 0.76 },
  { ad: 'Aldebaran', raSaat: 4.5987, dec: 16.509, kadir: 0.86 },
  { ad: 'Antares', raSaat: 16.4901, dec: -26.432, kadir: 1.06 },
  { ad: 'Spica', raSaat: 13.4199, dec: -11.161, kadir: 0.97 },
  { ad: 'Pollux', raSaat: 7.7553, dec: 28.026, kadir: 1.14 },
  { ad: 'Fomalhaut', raSaat: 22.9608, dec: -29.622, kadir: 1.16 },
  { ad: 'Deneb', raSaat: 20.6905, dec: 45.28, kadir: 1.25 },
  { ad: 'Regulus', raSaat: 10.1395, dec: 11.967, kadir: 1.35 },
  { ad: 'Polaris', raSaat: 2.5303, dec: 89.264, kadir: 1.98 },
  { ad: 'Castor', raSaat: 7.5767, dec: 31.888, kadir: 1.58 },
  { ad: 'Bellatrix', raSaat: 5.4189, dec: 6.35, kadir: 1.64 },
  { ad: 'Alnilam', raSaat: 5.6036, dec: -1.202, kadir: 1.69 },
  { ad: 'Alnitak', raSaat: 5.6793, dec: -1.943, kadir: 1.77 },
  { ad: 'Mintaka', raSaat: 5.5334, dec: -0.299, kadir: 2.23 },
  // Büyük Ayı'nın yedi yıldızı
  { ad: 'Dubhe', raSaat: 11.0621, dec: 61.751, kadir: 1.79 },
  { ad: 'Merak', raSaat: 11.0307, dec: 56.382, kadir: 2.37 },
  { ad: 'Phecda', raSaat: 11.8972, dec: 53.695, kadir: 2.44 },
  { ad: 'Megrez', raSaat: 12.2571, dec: 57.033, kadir: 3.31 },
  { ad: 'Alioth', raSaat: 12.9005, dec: 55.96, kadir: 1.77 },
  { ad: 'Mizar', raSaat: 13.3988, dec: 54.925, kadir: 2.04 },
  { ad: 'Alkaid', raSaat: 13.7923, dec: 49.313, kadir: 1.86 },
  // Kassiopeia
  { ad: 'Schedar', raSaat: 0.6751, dec: 56.537, kadir: 2.24 },
  { ad: 'Caph', raSaat: 0.153, dec: 59.15, kadir: 2.27 },
  { ad: 'Navi', raSaat: 0.9451, dec: 60.717, kadir: 2.47 },
  { ad: 'Ruchbah', raSaat: 1.4303, dec: 60.235, kadir: 2.68 },
  { ad: 'Segin', raSaat: 1.9066, dec: 63.67, kadir: 3.38 },
];

/** Tohumlu rastgele sayı üreteci (sayfadan sayfaya aynı gökyüzü çıksın). */
export function rastgele(tohum: number) {
  let a = tohum;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Yıldız listesi: gerçek parlak yıldızlar + soluk yıldız alanı.
 * Soluk alan RASTGELE yerleştirilmiş (gerçek bir yıldız kataloğu değil); ama o da gökküreye yerleşiyor ve
 * parlak yıldızlarla birlikte gerçek hızda dönüyor. Yoğunluk: gökküre başına yaklaşık `adet` soluk yıldız.
 */
export function yildizlariKur(adet = 420, tohum = 18): Yildiz[] {
  const r = rastgele(tohum);
  const liste: Yildiz[] = PARLAK.map((p) => ({ ra: p.raSaat * 15, dec: p.dec, kadir: p.kadir }));
  for (let i = 0; i < adet; i++) {
    const kadir = 3.2 + Math.pow(r(), 0.55) * 2.6; // çoğu soluk, az sayıda orta parlak
    liste.push({ ra: r() * 360, dec: Math.asin(2 * r() - 1) * DEG, kadir });
  }
  return liste;
}

// ---------------------------------------------------------------------------------------------
// Ekrana yerleştirme (çizim kodu da testler de aynı dönüşümü kullanır)
// ---------------------------------------------------------------------------------------------

export interface Gorunum {
  /** Ekran genişliği ve yüksekliği (piksel). */
  gen: number;
  yuk: number;
  /** Ufuk çizgisinin ekrandaki yüksekliği (piksel, yukarıdan). */
  ufukY: number;
  /** Bakış yönü (derece). Güney: Harran ovasına bakan sırttan bakılıyor. */
  bakis: number;
  /** Bir derecenin piksel karşılığı (yatay ve dikey aynı). */
  pikselDerece: number;
}

/** Ekran boyutuna göre görünüm. Ekranın üst kenarı `ustYuk` derece yüksekliğe denk gelir. */
export function gorunumKur(gen: number, yuk: number, bakis = 180, ustYuk = 78, ufukOrani = 0.7): Gorunum {
  const ufukY = yuk * ufukOrani;
  return { gen, yuk, ufukY, bakis, pikselDerece: ufukY / ustYuk };
}

/** Ufuk koordinatını ekran noktasına çevirir. Sağa doğru yön artar (güneye bakınca solda doğu, sağda batı). */
export function ekranaKoy(u: Ufuk, g: Gorunum): { x: number; y: number } {
  let da = u.yon - g.bakis;
  da = ((da + 540) % 360) - 180; // −180…180
  return { x: g.gen / 2 + da * g.pikselDerece, y: g.ufukY - u.yuk * g.pikselDerece };
}
