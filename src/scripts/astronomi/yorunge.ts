// GÜNEŞ SİSTEMİ HESAPLARI (v0.20). Ekrana çizmez; saf hesap, bu yüzden test edilebilir.
//
// Gezegenler: JPL "Approximate Positions of the Planets", Tablo 1 (1800–2050). Altı Kepler öğesi ve yüzyıllık
// değişimleri; hata Dünya'da ~20", Mars'ta ~40", Jüpiter'de ~400", Satürn'de ~600". Satır sırası:
//   a (AB), e, I (°), L (°), ϖ (°), Ω (°)
// Yöntem: M = L − ϖ, Kepler denklemi M = E − e sin E, sonra yörünge düzleminden J2000 ekliptiğine üç dönme.
// Ay: kuran/astro.ts'teki Meeus 47 terimleri (yön) + uzaklığın dört büyük terimi.
import { ayKonumu, DER } from '../kuran/astro.ts';

export type V3 = [number, number, number];
export const AB_KM = 149597870.7;
export const C_KMS = 299792.458;
/** Güneş'in GM'i (km³/s²) */
export const GM_GUNES = 1.32712440018e11;
export const EGIKLIK_J2000 = 23.43928 * DER;
export const EN_ERKEN = Date.UTC(1800, 0, 1);
export const EN_GEC = Date.UTC(2049, 11, 31);

export type GezegenId = 'merkur' | 'venus' | 'dunya' | 'mars' | 'jupiter' | 'saturn' | 'uranus' | 'neptun' | 'pluton';

const TABLO: Record<GezegenId, [number[], number[]]> = {
  merkur: [[0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593], [0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081]],
  venus: [[0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255], [0.0000039, -0.00004107, -0.0007889, 58517.81538729, 0.00268329, -0.27769418]],
  // Dünya–Ay ağırlık merkezi; Dünya'nın kendisinden en çok ~4700 km uzakta
  dunya: [[1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0], [0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0]],
  mars: [[1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891], [0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343]],
  jupiter: [[5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909], [-0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106]],
  saturn: [[9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448], [-0.0012506, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794]],
  uranus: [[19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.9542763, 74.01692503], [-0.00196176, -0.00004397, -0.00242939, 428.48202785, 0.40805281, 0.04240589]],
  neptun: [[30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574], [0.00026291, 0.00005105, 0.00035372, 218.45945325, -0.32241464, -0.00508664]],
  pluton: [[39.48211675, 0.2488273, 17.14001206, 238.92903833, 224.06891629, 110.30393684], [-0.00031596, 0.0000517, 0.00004818, 145.20780515, -0.04062942, -0.01183482]],
};
export const GEZEGENLER = Object.keys(TABLO) as GezegenId[];

/** J2000.0'dan beri Jülyen yüzyılı (UTC ile TT farkı ~1 dakika; bu tablonun hatasının çok altında). */
export const yuzyilMs = (ms: number) => (ms / 86400000 + 2440587.5 - 2451545.0) / 36525;

export interface Ogeler { a: number; e: number; I: number; M: number; w: number; O: number }

/** O andaki öğeler; açılar radyan. */
export function ogeler(id: GezegenId, T: number): Ogeler {
  const [s, h] = TABLO[id];
  const [a, e, I, L, wp, O] = s.map((v, i) => v + h[i] * T);
  let M = (L - wp) % 360;
  if (M > 180) M -= 360;
  if (M < -180) M += 360;
  return { a, e, I: I * DER, M: M * DER, w: (wp - O) * DER, O: O * DER };
}

/** Kepler denklemi M = E − e sin E (Newton). */
export function keplerCoz(M: number, e: number): number {
  let E = M + e * Math.sin(M);
  for (let k = 0; k < 30; k++) {
    const d = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    E -= d;
    if (Math.abs(d) < 1e-13) break;
  }
  return E;
}

/** Yörünge üstünde E eksantrik anomalisindeki nokta (J2000 ekliptiği, AB). */
export function yorungeNoktasi(o: Ogeler, E: number): V3 {
  const x = o.a * (Math.cos(E) - o.e);
  const y = o.a * Math.sqrt(1 - o.e * o.e) * Math.sin(E);
  const [cw, sw, cO, sO, cI, sI] = [Math.cos(o.w), Math.sin(o.w), Math.cos(o.O), Math.sin(o.O), Math.cos(o.I), Math.sin(o.I)];
  return [
    (cw * cO - sw * sO * cI) * x + (-sw * cO - cw * sO * cI) * y,
    (cw * sO + sw * cO * cI) * x + (-sw * sO + cw * cO * cI) * y,
    sw * sI * x + cw * sI * y,
  ];
}

/** Güneş merkezli konum (AB, J2000 ekliptiği). */
export function konum(id: GezegenId, ms: number): V3 {
  const o = ogeler(id, yuzyilMs(ms));
  return yorungeNoktasi(o, keplerCoz(o.M, o.e));
}

/** Ay'ın Dünya merkezli konumu (AB, J2000 ekliptiği). */
export function ayYeri(ms: number): V3 {
  const jd = ms / 86400000 + 2440587.5 + 69 / 86400;
  const T = (jd - 2451545) / 36525;
  const { boylam, enlem } = ayKonumu(jd);
  const D = (297.8501921 + 445267.1114034 * T) * DER;
  const Mp = (134.9633964 + 477198.8675055 * T) * DER;
  const r = (385000.56 - 20905.355 * Math.cos(Mp) - 3699.111 * Math.cos(2 * D - Mp) - 2955.968 * Math.cos(2 * D) - 569.925 * Math.cos(2 * Mp)) / AB_KM;
  const l = (boylam - 1.39697 * T) * DER; // günün ekinoksundan J2000'e
  const b = enlem * DER;
  return [r * Math.cos(b) * Math.cos(l), r * Math.cos(b) * Math.sin(l), r * Math.sin(b)];
}

export const boy = (v: V3) => Math.hypot(v[0], v[1], v[2]);
export const fark = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

/** Yörünge hızı (km/s): v² = GM (2/r − 1/a). */
export const hiz = (rAB: number, aAB: number) => Math.sqrt((GM_GUNES / AB_KM) * (2 / rAB - 1 / aAB));
/** Işığın bu uzaklığı alma süresi (s). */
export const isikSuresi = (ab: number) => (ab * AB_KM) / C_KMS;
/** Dolanma süresi (yıl): Kepler'in üçüncü yasası, T² = a³ (AB ve yıl ile). */
export const donem = (aAB: number) => Math.pow(aAB, 1.5);

/** Yörünge bir turda `n` eşit SÜREYE bölünür; her dilimin başındaki E. İkinci yasa: dilimlerin alanı eşit. */
export function esitSureler(e: number, n: number): number[] {
  return Array.from({ length: n + 1 }, (_, k) => keplerCoz((2 * Math.PI * k) / n, e));
}
/** İki eksantrik anomali arasında Güneş'ten süpürülen alan (AB²): ab/2 · [(E − e sin E)]. */
export function dilimAlani(o: Pick<Ogeler, 'a' | 'e'>, E1: number, E2: number): number {
  const b = o.a * Math.sqrt(1 - o.e * o.e);
  return (o.a * b * (E2 - E1 - o.e * (Math.sin(E2) - Math.sin(E1)))) / 2;
}

/** Süreyi okunur yazar: 499 → "8 dk 19 sn". */
export function sureYaz(s: number): string {
  if (s < 1) return `${s.toFixed(2).replace('.', ',')} sn`;
  if (s < 60) return `${s.toFixed(1).replace('.', ',')} sn`;
  const dk = Math.floor(s / 60);
  if (dk < 60) return `${dk} dk ${Math.floor(s % 60)} sn`;
  return `${Math.floor(dk / 60)} sa ${dk % 60} dk`;
}
