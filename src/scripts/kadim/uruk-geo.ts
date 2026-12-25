// URUK 3B için hesap (v0.30). Çiviyazısı çağının güneşi: bugünkü formüller MÖ 3300'e uymaz; üç şey değişmiştir.
//   1) Ekliptiğin eğikliği ε: bugün 23,44°, MÖ 3300'de ≈ 24,05° (Laskar ve ark., 1986 polinomu).
//   2) Yörünge dış merkezliği e: ≈ 0,0186 (bugün 0,0167).
//   3) Günberi boylamı: ekinokslara göre yaklaşık 90° kaymış (≈ 193°, bugün ≈ 283°); yani mevsimlerin uzunluğu bugünkünden farklı.
// Zaman ekseni "ilkbahar ekinoksundan beri geçen gün" (d); gün batımı-doğuşu ve gölgeler bu eksenden hesaplanır.
// Yerel ortalama güneş saati kullanılır (saat dilimi yok; Uruk'ta saat dilimi de yoktu).
// Sınır: e ve günberi için doğrusal yaklaşım (Meeus, bin yıllık ölçeğe uzatılmış); mevsim günü birkaç gün oynayabilir.

const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;
const norm360 = (x: number) => ((x % 360) + 360) % 360;
const norm180 = (x: number) => ((((x + 180) % 360) + 360) % 360) - 180;

/** Uruk (Warka). Kaynak: Wikipedia, Uruk — 31°19′27″K 45°38′14″D. */
export const URUK = { enlem: 31.32417, boylam: 45.63722 };

export const TROPIK_YIL = 365.2422;

/** J2000'den beri geçen Jülyen yüzyıl (T). Yıl: MÖ 3300 için −3300 (astronomik yıl numarasındaki bir yıllık fark burada önemsiz). */
export const yuzyil = (yil: number) => (yil - 2000) / 100;

/** Ekliptiğin eğikliği, derece (Laskar 1986; ±10 000 yıl geçerli). */
export function egiklik(T: number): number {
  const U = T / 100;
  const sn =
    84381.448 - 4680.93 * U - 1.55 * U ** 2 + 1999.25 * U ** 3 - 51.38 * U ** 4 - 249.67 * U ** 5 - 39.05 * U ** 6 + 7.12 * U ** 7 + 27.87 * U ** 8 + 5.79 * U ** 9 + 2.45 * U ** 10;
  return sn / 3600;
}

export interface Yorunge {
  /** Dış merkezlik. */
  e: number;
  /** Güneşin gözlenen günötesi (perigee) boylamı, derece; ekinoks tarihine göre. */
  gunberi: number;
}

/** Yörünge öğeleri (Meeus 25.4-benzeri, doğrusal). Günberi: Dünya'nın günberi boylamı 102,937° + 1,7195°/yüzyıl; Güneş'in görünür günberisi 180° ötede. */
export function yorunge(T: number): Yorunge {
  return {
    e: 0.016708617 - 0.000042037 * T - 0.0000001236 * T * T,
    gunberi: norm360(102.93735 + 1.71946 * T + 0.00046 * T * T + 180),
  };
}

/** Merkez denklemi (derece): gerçek boylam − ortalama boylam, ortalama anomali M için. */
function merkezDenklemi(M: number, e: number): number {
  const m = M * RAD;
  return (
    (2 * e - e ** 3 / 4) * Math.sin(m) * DEG + 1.25 * e * e * Math.sin(2 * m) * DEG + (13 / 12) * e ** 3 * Math.sin(3 * m) * DEG
  );
}

/** Ekinoks anında (gerçek boylam 0) ortalama boylam; "d = 0" bu an olarak alınır. */
function ekinoksOrtalama(o: Yorunge): number {
  let L = 0;
  for (let i = 0; i < 30; i++) L = -merkezDenklemi(L - o.gunberi, o.e);
  return L;
}

export interface GunesDurumu {
  /** Gerçek ekliptik boylam λ, derece. */
  boylam: number;
  /** Sapma δ, derece. */
  sapma: number;
  /** Zaman denklemi (derece; 15° = 1 saat): ortalama güneşin sağ açıklığı − gerçek güneşin sağ açıklığı. */
  zamanDenklemi: number;
}

export interface Cag {
  egiklik: number;
  yorunge: Yorunge;
}

export const cagKur = (yil: number): Cag => {
  const T = yuzyil(yil);
  return { egiklik: egiklik(T), yorunge: yorunge(T) };
};

/** İlkbahar ekinoksundan d gün sonra güneşin durumu. */
export function gunesDurumu(cag: Cag, d: number): GunesDurumu {
  const L0 = ekinoksOrtalama(cag.yorunge) + (360 * d) / TROPIK_YIL;
  const lam = norm360(L0 + merkezDenklemi(L0 - cag.yorunge.gunberi, cag.yorunge.e));
  const eps = cag.egiklik * RAD;
  const sapma = Math.asin(Math.sin(eps) * Math.sin(lam * RAD)) * DEG;
  const ra = norm360(Math.atan2(Math.cos(eps) * Math.sin(lam * RAD), Math.cos(lam * RAD)) * DEG);
  return { boylam: lam, sapma, zamanDenklemi: norm180(L0 - ra) };
}

export interface Ufuk {
  /** Yükseklik (derece, geometrik; kırılma yok). */
  yuk: number;
  /** Yön: kuzeyden saat yönünde derece. */
  yon: number;
}

/** d: ekinoksun üstünden geçen gün; saat: yerel ortalama güneş saati (0–24). */
export function gunesUfuk(cag: Cag, d: number, saat: number, enlem = URUK.enlem): Ufuk {
  const g = gunesDurumu(cag, d);
  const H = (15 * (saat - 12) + g.zamanDenklemi) * RAD;
  const f = enlem * RAD;
  const s = g.sapma * RAD;
  const yuk = Math.asin(Math.sin(f) * Math.sin(s) + Math.cos(f) * Math.cos(s) * Math.cos(H)) * DEG;
  const yon = norm360(Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(f) - Math.tan(s) * Math.cos(f)) * DEG + 180);
  return { yuk, yon };
}

/** Güneşin doğuş azimutu (kuzeyden saat yönünde, derece); batış = 360 − doğuş. Geometrik ufuk, kırılma yok. */
export function dogusAzimut(sapma: number, enlem = URUK.enlem): number {
  const c = Math.sin(sapma * RAD) / Math.cos(enlem * RAD);
  return Math.acos(Math.max(-1, Math.min(1, c))) * DEG;
}

/** Güneş boylamı λ olan günü bulur (d, ekinoksun üstünden; 0–TROPIK_YIL). İkiye bölme. */
export function boylamGunu(cag: Cag, lam: number): number {
  let a = 0;
  let b = TROPIK_YIL;
  const f = (d: number) => norm180(gunesDurumu(cag, d).boylam - lam);
  for (let i = 0; i < 60; i++) {
    const m = (a + b) / 2;
    if (f(m) < 0) a = m;
    else b = m;
  }
  return (a + b) / 2;
}

export interface Donumler {
  ilkbahar: number;
  yaz: number;
  sonbahar: number;
  kis: number;
}
export const donumler = (cag: Cag): Donumler => ({
  ilkbahar: 0,
  yaz: boylamGunu(cag, 90),
  sonbahar: boylamGunu(cag, 180),
  kis: boylamGunu(cag, 270),
});

export interface YonFarki {
  ad: string;
  azimut: number;
  fark: number;
}

/**
 * Bir yapının yönü (kuzeyden saat yönünde, derece) ile güneşin dönüm noktası doğuş-batış yönleri arasındaki açı farkı.
 * Yönler 180° ötesiyle de karşılaştırılır (yapının ters ucu); yalnız en küçük fark döner.
 */
export function yonFarklari(cag: Cag, yon: number, enlem = URUK.enlem): YonFarki[] {
  const d = donumler(cag);
  const yazDog = dogusAzimut(gunesDurumu(cag, d.yaz).sapma, enlem);
  const kisDog = dogusAzimut(gunesDurumu(cag, d.kis).sapma, enlem);
  const liste: [string, number][] = [
    ['Yaz gündönümü doğuşu', yazDog],
    ['Ekinoks doğuşu', 90],
    ['Kış gündönümü doğuşu', kisDog],
    ['Kış gündönümü batışı', 360 - kisDog],
    ['Ekinoks batışı', 270],
    ['Yaz gündönümü batışı', 360 - yazDog],
  ];
  return liste.map(([ad, azimut]) => ({ ad, azimut, fark: Math.abs(norm180(azimut - yon)) }));
}

/** Köşeleri (ya da yüzleri) birbirinden 90° olan bir yapının, verilen yöne en yakın kenar/köşe doğrultusu ve farkı. */
export function dortluFark(yapiYon: number, hedef: number): { yon: number; fark: number } {
  let en = { yon: 0, fark: 999 };
  for (let k = 0; k < 4; k++) {
    const y = norm360(yapiYon + 90 * k);
    const f = Math.abs(norm180(hedef - y));
    if (f < en.fark) en = { yon: y, fark: f };
  }
  return en;
}
