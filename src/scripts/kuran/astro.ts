// KURAN DÜNYASI · GÖKYÜZÜ HESABI (v0.19). Saf: DOM ve tarayıcı yok, testlerde de çalışır.
//
// Bir tarihte ve yerden Güneş'in, Ay'ın ve yıldızların ufuk üstündeki konumu. Formüller Jean Meeus,
// "Astronomical Algorithms" (2. baskı): Güneş bölüm 25 (alçak doğruluk), Ay bölüm 47 (başlıca terimler),
// presesyon bölüm 21, ekliptiğin eğikliği bölüm 22, yıldız zamanı bölüm 12. ΔT için Espenak ve Meeus'un
// çok parçalı polinomları (MÖ 500 – MS 2150). Her işlev kaynağını ve doğruluğunu yanında söyler.
//
// Doğruluk (7. yüzyıl için): Güneş ve Ay birkaç ark dakikası ile yaklaşık 1° arasında. Neden: Ay'ın ortalama
// boylamındaki yavaşlama (gelgit sürtünmesi) ve ΔT'nin kendisi belirsiz. Gökyüzünü gözle okumak için fazlasıyla yeterli;
// "şu dakikada şu yıldız şu derecede" demek için değil. Yıldızların özhareketi hesaba katılmıyor (en çok ~1°: Alfa Centauri, Arcturus).

export const DER = Math.PI / 180;
export const SAAT_DERECE = 15;

/** Derece cinsinden açıyı [0, 360) aralığına getirir. */
export const mod360 = (a: number) => ((a % 360) + 360) % 360;

/** Tarih → Jülyen gün (Meeus 7). `takvim`: 'jul' Jülyen, 'greg' Gregoryen. 15 Ekim 1582 öncesi Jülyen kullanılır. `gun` kesirli olabilir. */
export function julyenGun(yil: number, ay: number, gun: number, takvim: 'jul' | 'greg' = 'greg'): number {
  let y = yil;
  let m = ay;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  let b = 0;
  if (takvim === 'greg') {
    const a = Math.floor(y / 100);
    b = 2 - a + Math.floor(a / 4);
  }
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + gun + b - 1524.5;
}

/** Jülyen gün → takvim tarihi (Meeus 7). 15 Ekim 1582'den önce Jülyen, sonra Gregoryen. Günün kesri `saat`te (UT, 0–24). */
export function gundenTarih(jd: number): { yil: number; ay: number; gun: number; saat: number; takvim: 'jul' | 'greg' } {
  const j = jd + 0.5;
  const z = Math.floor(j);
  const f = j - z;
  let a = z;
  if (z >= 2299161) {
    const alfa = Math.floor((z - 1867216.25) / 36524.25);
    a = z + 1 + alfa - Math.floor(alfa / 4);
  }
  const b = a + 1524;
  const c = Math.floor((b - 122.1) / 365.25);
  const d = Math.floor(365.25 * c);
  const e = Math.floor((b - d) / 30.6001);
  const gun = b - d - Math.floor(30.6001 * e);
  const ay = e < 14 ? e - 1 : e - 13;
  const yil = ay > 2 ? c - 4716 : c - 4715;
  return { yil, ay, gun, saat: f * 24, takvim: z >= 2299161 ? 'greg' : 'jul' };
}

/** ΔT = TT − UT (saniye). Espenak ve Meeus'un parçalı polinomları; 1600–2005 arası kaba parabol (bu sitede o aralık kullanılmıyor). */
export function deltaT(yil: number): number {
  const y = yil;
  if (y < -500) {
    const u = (y - 1820) / 100;
    return -20 + 32 * u * u;
  }
  if (y < 500) {
    const u = y / 100;
    return 10583.6 - 1014.41 * u + 33.78311 * u ** 2 - 5.952053 * u ** 3 - 0.1798452 * u ** 4 + 0.022174192 * u ** 5 + 0.0090316521 * u ** 6;
  }
  if (y < 1600) {
    const u = (y - 1000) / 100;
    return 1574.2 - 556.01 * u + 71.23472 * u ** 2 + 0.319781 * u ** 3 - 0.8503463 * u ** 4 - 0.005050998 * u ** 5 + 0.0083572073 * u ** 6;
  }
  if (y < 1986 || y >= 2150) {
    const u = (y - 1820) / 100;
    return -20 + 32 * u * u;
  }
  if (y < 2005) {
    const t = y - 2000;
    return 63.86 + 0.3345 * t - 0.060374 * t ** 2 + 0.0017275 * t ** 3 + 0.000651814 * t ** 4 + 0.00002373599 * t ** 5;
  }
  if (y < 2050) {
    const t = y - 2000;
    return 62.92 + 0.32217 * t + 0.005589 * t ** 2;
  }
  return -20 + 32 * ((y - 1820) / 100) ** 2 - 0.5628 * (2150 - y);
}

/** Verilen Jülyen günün (UT) yaklaşık yılı, ΔT için. */
const yilKesri = (jd: number) => 2000 + (jd - 2451545.0) / 365.25;

/** UT → TT (Jülyen gün). */
export const jdTT = (jdUT: number) => jdUT + deltaT(yilKesri(jdUT)) / 86400;

/** J2000'den beri Jülyen yüzyıl. */
export const yuzyil = (jd: number) => (jd - 2451545.0) / 36525;

/** Ekliptiğin ortalama eğikliği, derece (Meeus 22.3, Laskar; ±10000 yıl). */
export function egiklik(t: number): number {
  const u = t / 100;
  const s =
    84381.448 -
    4680.93 * u -
    1.55 * u ** 2 +
    1999.25 * u ** 3 -
    51.38 * u ** 4 -
    249.67 * u ** 5 -
    39.05 * u ** 6 +
    7.12 * u ** 7 +
    27.87 * u ** 8 +
    5.79 * u ** 9 +
    2.45 * u ** 10;
  return s / 3600;
}

/** Güneş'in görünür ekliptik boylamı, derece (Meeus 25, alçak doğruluk: ~0,01° yakın çağda). `jdt` TT. */
export function gunesBoylami(jdt: number): number {
  const t = yuzyil(jdt);
  const l0 = 280.46646 + 36000.76983 * t + 0.0003032 * t * t;
  const m = (357.52911 + 35999.05029 * t - 0.0001537 * t * t) * DER;
  const c =
    (1.914602 - 0.004817 * t - 0.000014 * t * t) * Math.sin(m) + (0.019993 - 0.000101 * t) * Math.sin(2 * m) + 0.000289 * Math.sin(3 * m);
  const dogru = l0 + c;
  const omega = (125.04 - 1934.136 * t) * DER;
  return mod360(dogru - 0.00569 - 0.00478 * Math.sin(omega));
}

// Meeus Tablo 47.A (boylam, 1e-6°) ve 47.B (enlem, 1e-6°). Sütunlar: D, M, M', F, katsayı. M içeren terimler E ile çarpılır.
const AY_BOYLAM: [number, number, number, number, number][] = [
  [0, 0, 1, 0, 6288774], [2, 0, -1, 0, 1274027], [2, 0, 0, 0, 658314], [0, 0, 2, 0, 213618], [0, 1, 0, 0, -185116],
  [0, 0, 0, 2, -114332], [2, 0, -2, 0, 58793], [2, -1, -1, 0, 57066], [2, 0, 1, 0, 53322], [2, -1, 0, 0, 45758],
  [0, 1, -1, 0, -40923], [1, 0, 0, 0, -34720], [0, 1, 1, 0, -30383], [2, 0, 0, -2, 15327], [0, 0, 1, 2, -12528],
  [0, 0, 1, -2, 10980], [4, 0, -1, 0, 10675], [0, 0, 3, 0, 10034], [4, 0, -2, 0, 8548], [2, 1, -1, 0, -7888],
  [2, 1, 0, 0, -6766], [1, 0, -1, 0, -5163], [1, 1, 0, 0, 4987], [2, -1, 1, 0, 4036], [2, 0, 2, 0, 3994],
  [4, 0, 0, 0, 3861], [2, 0, -3, 0, 3665], [0, 1, -2, 0, -2689], [2, 0, -1, 2, -2602], [2, -1, -2, 0, 2390],
  [1, 0, 1, 0, -2348], [2, -2, 0, 0, 2236], [0, 1, 2, 0, -2120], [0, 2, 0, 0, -2069], [2, -2, -1, 0, 2048],
  [2, 0, 1, -2, -1773], [2, 0, 0, 2, -1595], [4, -1, -1, 0, 1215], [0, 0, 2, 2, -1110], [3, 0, -1, 0, -892],
  [2, 1, 1, 0, -810], [4, -1, -2, 0, 759], [0, 2, -1, 0, -713], [2, 2, -1, 0, -700], [2, 1, -2, 0, 691],
  [2, -1, 0, -2, 596], [4, 0, 1, 0, 549], [0, 0, 4, 0, 537], [4, -1, 0, 0, 520], [1, 0, -2, 0, -487],
];
const AY_ENLEM: [number, number, number, number, number][] = [
  [0, 0, 0, 1, 5128122], [0, 0, 1, 1, 280602], [0, 0, 1, -1, 277693], [2, 0, 0, -1, 173237], [2, 0, -1, 1, 55413],
  [2, 0, -1, -1, 46271], [2, 0, 0, 1, 32573], [0, 0, 2, 1, 17198], [2, 0, 1, -1, 9266], [0, 0, 2, -1, 8822],
  [2, -1, 0, -1, 8216], [2, 0, -2, -1, 4324], [2, 0, 1, 1, 4200], [2, 1, 0, -1, -3359], [2, -1, -1, 1, 2463],
  [2, -1, 0, 1, 2211], [2, -1, -1, -1, 2065], [0, 1, -1, -1, -1870], [4, 0, -1, -1, 1828], [0, 1, 0, 1, -1794],
  [0, 0, 0, 3, -1749], [0, 1, -1, 1, -1565], [1, 0, 0, 1, -1491], [0, 1, 1, 1, -1475], [0, 1, 1, -1, -1410],
  [0, 1, 0, -1, -1344], [1, 0, 0, -1, -1335], [0, 0, 3, 1, 1107], [4, 0, 0, -1, 1021], [4, 0, -1, 1, 833],
];

/** Ay'ın ekliptik boylamı ve enlemi (derece, tarihin ekliptiği; Meeus 47, başlıca terimler). `jdt` TT. Yakın çağda ~0,01–0,02°. */
export function ayKonumu(jdt: number): { boylam: number; enlem: number } {
  const t = yuzyil(jdt);
  const lp = mod360(218.3164477 + 481267.88123421 * t - 0.0015786 * t ** 2 + t ** 3 / 538841 - t ** 4 / 65194000);
  const d = mod360(297.8501921 + 445267.1114034 * t - 0.0018819 * t ** 2 + t ** 3 / 545868 - t ** 4 / 113065000) * DER;
  const m = mod360(357.5291092 + 35999.0502909 * t - 0.0001536 * t ** 2 + t ** 3 / 24490000) * DER;
  const mp = mod360(134.9633964 + 477198.8675055 * t + 0.0087414 * t ** 2 + t ** 3 / 69699 - t ** 4 / 14712000) * DER;
  const f = mod360(93.272095 + 483202.0175233 * t - 0.0036539 * t ** 2 - t ** 3 / 3526000 + t ** 4 / 863310000) * DER;
  const a1 = (119.75 + 131.849 * t) * DER;
  const a2 = (53.09 + 479264.29 * t) * DER;
  const a3 = (313.45 + 481266.484 * t) * DER;
  const e = 1 - 0.002516 * t - 0.0000074 * t * t;
  const eKat = (mk: number) => (Math.abs(mk) === 1 ? e : Math.abs(mk) === 2 ? e * e : 1);

  let sl = 0;
  for (const [kd, km, kmp, kf, c] of AY_BOYLAM) sl += c * eKat(km) * Math.sin(kd * d + km * m + kmp * mp + kf * f);
  let sb = 0;
  for (const [kd, km, kmp, kf, c] of AY_ENLEM) sb += c * eKat(km) * Math.sin(kd * d + km * m + kmp * mp + kf * f);
  sl += 3958 * Math.sin(a1) + 1962 * Math.sin(lp * DER - f) + 318 * Math.sin(a2);
  sb += -2235 * Math.sin(lp * DER) + 382 * Math.sin(a3) + 175 * Math.sin(a1 - f) + 175 * Math.sin(a1 + f) + 127 * Math.sin(lp * DER - mp) - 115 * Math.sin(lp * DER + mp);
  return { boylam: mod360(lp + sl / 1e6), enlem: sb / 1e6 };
}

/** Ekliptik (boylam, enlem) → ekvatoral (sağ açıklık, dik açıklık), derece; `eps` o tarihin eğikliği (derece). */
export function ekliptikten(boylam: number, enlem: number, eps: number): { ra: number; dec: number } {
  const l = boylam * DER;
  const b = enlem * DER;
  const e = eps * DER;
  const ra = Math.atan2(Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e), Math.cos(l));
  const dec = Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l));
  return { ra: mod360(ra / DER), dec: dec / DER };
}

/** Presesyon açıları (derece): J2000'den `t` yüzyıl sonrası (Meeus 21.2). */
export function presesyonAcilari(t: number): { zeta: number; z: number; theta: number } {
  const s = 1 / 3600;
  return {
    zeta: (2306.2181 * t + 0.30188 * t * t + 0.017998 * t ** 3) * s,
    z: (2306.2181 * t + 1.09468 * t * t + 0.018203 * t ** 3) * s,
    theta: (2004.3109 * t - 0.42665 * t * t - 0.041833 * t ** 3) * s,
  };
}

/** J2000 ekvatoral konumunu tarihin ekvatoruna çevirir (derece). */
export function presesyon(ra0: number, dec0: number, t: number): { ra: number; dec: number } {
  const { zeta, z, theta } = presesyonAcilari(t);
  const a = ra0 * DER;
  const d = dec0 * DER;
  const zt = zeta * DER;
  const th = theta * DER;
  const A = Math.cos(d) * Math.sin(a + zt);
  const B = Math.cos(th) * Math.cos(d) * Math.cos(a + zt) - Math.sin(th) * Math.sin(d);
  const C = Math.sin(th) * Math.cos(d) * Math.cos(a + zt) + Math.cos(th) * Math.sin(d);
  return { ra: mod360(Math.atan2(A, B) / DER + z), dec: Math.asin(C) / DER };
}

/** Greenwich ortalama yıldız zamanı, derece (Meeus 12.4). `jdUT` evrensel zaman. */
export function greenwichYildizZamani(jdUT: number): number {
  const t = yuzyil(jdUT);
  return mod360(280.46061837 + 360.98564736629 * (jdUT - 2451545.0) + 0.000387933 * t * t - t ** 3 / 38710000);
}

/** Ufuk koordinatları: konumun doğu, kuzey, yukarı bileşenleri (birim vektör), yükseklik ve azimut (kuzeyden doğuya, derece). */
export interface UfukKonumu {
  d: number;
  k: number;
  y: number;
  yukseklik: number;
  azimut: number;
}

/** (ra, dec) derece, yerel yıldız zamanı derece, enlem derece. Saat açısı batıya doğru artar. */
export function ufukKonumu(ra: number, dec: number, yerelYildizZamani: number, enlem: number): UfukKonumu {
  const h = (yerelYildizZamani - ra) * DER;
  const dl = dec * DER;
  const fi = enlem * DER;
  const d = -Math.cos(dl) * Math.sin(h);
  const k = Math.sin(dl) * Math.cos(fi) - Math.cos(dl) * Math.cos(h) * Math.sin(fi);
  const y = Math.sin(dl) * Math.sin(fi) + Math.cos(dl) * Math.cos(h) * Math.cos(fi);
  return { d, k, y, yukseklik: Math.asin(Math.max(-1, Math.min(1, y))) / DER, azimut: mod360(Math.atan2(d, k) / DER) };
}

export interface Yer {
  enlem: number;
  boylam: number;
}

/** Mekke (Kâbe çevresi): 21,4225° K, 39,8262° D. Güneşin tepede olduğu yer değil, sitenin "o yerden bakılan gökyüzü" konumu. */
export const MEKKE: Yer = { enlem: 21.4225, boylam: 39.8262 };

export interface GokDurumu {
  jdUT: number;
  yer: Yer;
  /** Güneş, Ay: ufuk konumları. */
  gunes: UfukKonumu & { ra: number; dec: number; boylam: number };
  ay: UfukKonumu & { ra: number; dec: number; boylam: number; enlem: number };
  /** Ay'ın aydınlık oranı 0–1 (Güneş–Ay açısından). */
  aydinlik: number;
  /** Ay'ın Güneş'in doğusundaki açısı (derece, 0–360): 0 yeni ay, 90 ilk dördün, 180 dolunay, 270 son dördün. */
  elongasyon: number;
  /** Yerel yıldız zamanı (derece). */
  yildizZamani: number;
  /** Tarihin ekvatoruna presesyon dönüşümü için J2000'den yüzyıl. */
  t: number;
}

/** Bir an ve yer için Güneş ve Ay'ın durumu. */
export function gokDurumu(jdUT: number, yer: Yer = MEKKE): GokDurumu {
  const jt = jdTT(jdUT);
  const t = yuzyil(jt);
  const eps = egiklik(t);
  const gb = gunesBoylami(jt);
  const g = ekliptikten(gb, 0, eps);
  const am = ayKonumu(jt);
  const a = ekliptikten(am.boylam, am.enlem, eps);
  const lst = mod360(greenwichYildizZamani(jdUT) + yer.boylam);
  const elong = mod360(am.boylam - gb);
  const cosPsi = Math.cos(am.enlem * DER) * Math.cos((am.boylam - gb) * DER);
  return {
    jdUT,
    yer,
    gunes: { ...ufukKonumu(g.ra, g.dec, lst, yer.enlem), ra: g.ra, dec: g.dec, boylam: gb },
    ay: { ...ufukKonumu(a.ra, a.dec, lst, yer.enlem), ra: a.ra, dec: a.dec, boylam: am.boylam, enlem: am.enlem },
    aydinlik: (1 - cosPsi) / 2,
    elongasyon: elong,
    yildizZamani: lst,
    t,
  };
}

/** Ay evresinin Türkçe adı, elongasyondan (dereceyle). */
export function evreAdi(elongasyon: number): string {
  const e = mod360(elongasyon);
  if (e < 12 || e >= 348) return 'Yeni ay';
  if (e < 78) return 'Hilal (büyüyen)';
  if (e < 102) return 'İlk dördün';
  if (e < 168) return 'Şişkin ay (büyüyen)';
  if (e < 192) return 'Dolunay';
  if (e < 258) return 'Şişkin ay (küçülen)';
  if (e < 282) return 'Son dördün';
  return 'Hilal (küçülen)';
}

/**
 * Bir gök cisminin yüksekliği eşiği geçtiği ilk doğuş ve batış anları (Jülyen gün, UT), `jdBas`dan 1 gün içinde.
 * Dakika adımıyla taranır, geçişler doğrusal ara değerle bulunur. Kutup bölgesinde olmayan yerler için.
 */
export function dogusBatis(
  yukseklikFn: (jdUT: number) => number,
  jdBas: number,
  esik: number,
): { dogus: number | null; batis: number | null } {
  const adim = 10 / 1440;
  let dogus: number | null = null;
  let batis: number | null = null;
  let onceki = yukseklikFn(jdBas) - esik;
  for (let jd = jdBas + adim; jd <= jdBas + 1 + 1e-9; jd += adim) {
    const simdi = yukseklikFn(jd) - esik;
    if (onceki < 0 && simdi >= 0 && dogus === null) dogus = jd - adim + (adim * -onceki) / (simdi - onceki);
    if (onceki >= 0 && simdi < 0 && batis === null) batis = jd - adim + (adim * onceki) / (onceki - simdi);
    onceki = simdi;
    if (dogus !== null && batis !== null) break;
  }
  return { dogus, batis };
}

/** Mekke için bir yerel günün (UTC+3, gece yarısından başlayarak) Güneş ve Ay doğuş/batış anları. Eşikler: Güneş −0,833°, Ay +0,125°. */
export function gunlukDogusBatis(yerelGunBasiUT: number, yer: Yer = MEKKE) {
  return {
    gunes: dogusBatis((jd) => gokDurumu(jd, yer).gunes.yukseklik, yerelGunBasiUT, -0.833),
    ay: dogusBatis((jd) => gokDurumu(jd, yer).ay.yukseklik, yerelGunBasiUT, 0.125),
  };
}

/** Yıldız için ufuk konumu (J2000 konumu, presesyonla tarihe getirilerek). */
export function yildizUfuk(ra0: number, dec0: number, t: number, yildizZamani: number, enlem: number): UfukKonumu {
  const p = presesyon(ra0, dec0, t);
  return ufukKonumu(p.ra, p.dec, yildizZamani, enlem);
}

/** Güneş yüksekliğinden gökyüzünün alacakaranlık düzeyi: 0 gece (astronomik alacakaranlık sonrası), 1 gündüz. */
export function gunIsigi(gunesYuksekligi: number): number {
  if (gunesYuksekligi >= 0) return 1;
  if (gunesYuksekligi <= -18) return 0;
  const x = (gunesYuksekligi + 18) / 18;
  return x * x * (3 - 2 * x);
}

/** Yıldızın renk sıcaklığından (K) yaklaşık RGB (0–255). Tanner Helland yaklaşımı; yalnız görünüm için. */
export function sicaklikRengi(k: number): [number, number, number] {
  const t = Math.max(1000, Math.min(40000, k)) / 100;
  let r: number, g: number, b: number;
  if (t <= 66) {
    r = 255;
    g = 99.4708025861 * Math.log(t) - 161.1195681661;
    b = t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  } else {
    r = 329.698727446 * (t - 60) ** -0.1332047592;
    g = 288.1221695283 * (t - 60) ** -0.0755148492;
    b = 255;
  }
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return [c(r), c(g), c(b)];
}
