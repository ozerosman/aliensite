// GÖKYÜZÜ (v0.23.0), saf hesap: bir yerden bir anda gökyüzü, doğma ve batma, takımyıldızının derinliği. Testler: tests/gokyuzu-takim.test.ts
// Yönler: ekvatoral J2000 birim vektör → yerin [doğu, kuzey, yukarı] vektörü. Atmosferdeki kırılma yok (ufukta yarım derece).
import { konum, fark, boy, ayYeri, EGIKLIK_J2000, AB_KM, type GezegenId, type V3 } from './yorunge.ts';

const D = Math.PI / 180;
export type M3 = [V3, V3, V3];
export const GUN = 86400000, PC_IY = 3.26156;
export interface YerK { enlem: number; boylam: number }
export const carp = (m: M3, v: V3): V3 => [m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2], m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2], m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2]];
const carpM = (a: M3, b: M3): M3 => a.map((s) => [0, 1, 2].map((j) => s[0] * b[0][j] + s[1] * b[1][j] + s[2] * b[2][j]) as V3) as M3;
export const yon = (ra: number, dec: number): V3 => [Math.cos(dec * D) * Math.cos(ra * D), Math.cos(dec * D) * Math.sin(ra * D), Math.sin(dec * D)];
export const birim = (v: V3): V3 => { const l = boy(v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
export const nokta = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Greenwich yıldız zamanı (derece). */
export const yildizZamani = (ms: number) => (((280.46061837 + 360.98564736629 * (ms / GUN + 2440587.5 - 2451545)) % 360) + 360) % 360;
/** J2000 ekvatorundan o günün ekvatoruna (devinme). */
export function devinme(ms: number): M3 {
  const T = (ms / GUN + 2440587.5 - 2451545) / 36525, s = D / 3600;
  const a = (2306.2181 * T + 0.30188 * T * T) * s, z = (2306.2181 * T + 1.09468 * T * T) * s, t = (2004.3109 * T - 0.42665 * T * T) * s;
  const [ca, sa, cz, sz, ct, st] = [Math.cos(a), Math.sin(a), Math.cos(z), Math.sin(z), Math.cos(t), Math.sin(t)];
  return [[ca * ct * cz - sa * sz, -sa * ct * cz - ca * sz, -st * cz], [ca * ct * sz + sa * cz, -sa * ct * sz + ca * cz, -st * sz], [ca * st, -sa * st, ct]];
}
/** O günün ekvatorundan yerin [doğu, kuzey, yukarı] eksenlerine. */
export function ufka(ms: number, y: YerK): M3 {
  const l = (yildizZamani(ms) + y.boylam) * D, f = y.enlem * D, [c, s, cf, sf] = [Math.cos(l), Math.sin(l), Math.cos(f), Math.sin(f)];
  return [[-s, c, 0], [-sf * c, -sf * s, cf], [cf * c, cf * s, sf]];
}
export const gokMatrisi = (ms: number, y: YerK): M3 => carpM(ufka(ms, y), devinme(ms));
export const yukseklik = (v: V3) => Math.asin(Math.max(-1, Math.min(1, v[2]))) / D;
/** Kuzeyden doğuya, 0..360 */
export const azimut = (v: V3) => (Math.atan2(v[0], v[1]) / D + 360) % 360;
export const YON_ADI = ['kuzey', 'kuzeydoğu', 'doğu', 'güneydoğu', 'güney', 'güneybatı', 'batı', 'kuzeybatı'];
export const yonAdi = (az: number) => YON_ADI[Math.round(az / 45) % 8];

/** J2000 ekliptiğinden J2000 ekvatoruna */
export const ekvatora = (v: V3): V3 => { const [c, s] = [Math.cos(EGIKLIK_J2000), Math.sin(EGIKLIK_J2000)]; return [v[0], c * v[1] - s * v[2], s * v[1] + c * v[2]]; };
export const gunesYonu = (ms: number): V3 => { const d = konum('dunya', ms); return birim(ekvatora([-d[0], -d[1], -d[2]])); };
export const gezegenYonu = (id: GezegenId, ms: number): V3 => birim(ekvatora(fark(konum(id, ms), konum('dunya', ms))));
/** Ay yakın: yerin Dünya merkezinden uzaklığı yönünü 1°'ye kadar değiştirir. Dönüş ufuk eksenlerinde. */
export function ayUfukta(ms: number, M: M3): V3 { const a = ekvatora(ayYeri(ms)), v = carp(M, a), r = 6371 / AB_KM; return birim([v[0], v[1], v[2] - r]); }
export const gunesYuk = (ms: number, y: YerK) => yukseklik(carp(gokMatrisi(ms, y), gunesYonu(ms)));

// ---------- Nereden, ne zaman ----------
export type Gorunurluk = 'hic' | 'kismi' | 'hep' | 'dogar';
/** Dik açıklık aralığına göre: hep ufkun üstünde mi, hiç doğmuyor mu, bir kısmı mı doğuyor. */
export function gorunurluk(enlem: number, decAlt: number, decUst: number): Gorunurluk {
  const enYuk = (d: number) => 90 - Math.abs(enlem - d), enAlc = (d: number) => Math.abs(enlem + d) - 90;
  const a = [decAlt, decUst];
  if (a.every((d) => enYuk(d) <= 0)) return 'hic';
  if (a.some((d) => enYuk(d) <= 0)) return 'kismi';
  return a.every((d) => enAlc(d) >= 0) ? 'hep' : 'dogar';
}
/** Bütün yıldızlarının doğduğu enlemler. */
export const enlemAraligi = (decAlt: number, decUst: number): [number, number] => [Math.max(-90, decUst - 90), Math.min(90, decAlt + 90)];
export const KARANLIK = -12;
/** Önümüzdeki bir yılda takımyıldızının karanlıkta en yüksek olduğu an; akşam saatlerine yakın olan yeğlenir. Hiç doğmuyorsa null. */
export function enIyiAn(m: V3, y: YerK, ms: number): { ms: number; yuk: number } | null {
  let en: { ms: number; yuk: number } | null = null, puan = -Infinity;
  for (let g = 0; g < 365; g += 4) for (let d = 0; d < 1440; d += 20) {
    const t = ms + g * GUN + d * 60000;
    const M = gokMatrisi(t, y), yuk = yukseklik(carp(M, m));
    if (yuk < 3 || yuk < puan) continue;
    if (yukseklik(carp(M, gunesYonu(t))) > KARANLIK - 3) continue;
    const sa = ((((t / 3600000 + y.boylam / 15) % 24) + 24) % 24), p = yuk - 0.8 * Math.abs(((sa - 21 + 36) % 24) - 12);
    if (p > puan) { puan = p; en = { ms: t, yuk }; }
  }
  return en;
}
/** Saat diliminin o andaki farkı (ms). */
export function dilimFarki(ms: number, dilim: string): number {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: dilim, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(ms).map((x) => [x.type, Number(x.value)]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000;
}
/** Yerel tarih ve saatten (UTC gibi yazılmış) gerçek ana. */
export const yerelden = (sahte: number, dilim: string) => { const a = sahte - dilimFarki(sahte, dilim); return sahte - dilimFarki(a, dilim); };

// ---------- Kamera: gökyüzü (stereografik) ve yandan bakış (perspektif) ----------
/** Ufuk eksenlerinden kameranın [sağ, yukarı, ileri] eksenlerine; bakış azimutu ve yüksekliği derece. */
export function kamera(az: number, yuk: number): M3 {
  const [sa, ca, sy, cy] = [Math.sin(az * D), Math.cos(az * D), Math.sin(yuk * D), Math.cos(yuk * D)];
  return [[ca, -sa, 0], [-sa * sy, -ca * sy, cy], [sa * cy, ca * cy, sy]];
}
export const stereo = (v: V3): [number, number] | null => (v[2] < -0.6 ? null : [(2 * v[0]) / (1 + v[2]), (2 * v[1]) / (1 + v[2])]);
export const stereoTers = (x: number, y: number): V3 => { const r = x * x + y * y; return [(4 * x) / (4 + r), (4 * y) / (4 + r), (4 - r) / (4 + r)]; };

/**
 * Takımyıldızına yandan bakan kamera. t = 0: Güneş'ten (bildiğimiz şekil), t = 1: tam yandan.
 * Dönüş: kameranın yeri ve [sağ, yukarı, ileri] eksenleri; uzunluk birimi yıldızlarınkiyle aynı.
 */
export function yanKamera(orta: V3, ortanca: number, enUzak: number, t: number, egim: number, tanYari: number): { yer: V3; M: M3 } {
  const s = Math.sin((t * Math.PI) / 2) ** 2, a = (t * Math.PI) / 2, m = birim(orta);
  const kutup: V3 = Math.abs(m[2]) > 0.98 ? [1, 0, 0] : [0, 0, 1];
  const capraz = (p: V3, q: V3): V3 => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
  const sag = birim(capraz(m, kutup)), yuk = capraz(sag, m);
  const u = ortanca + (enUzak / 2 - ortanca) * s, R = ortanca + ((enUzak / 2) * 1.3 / tanYari - ortanca) * s;
  const e = egim * s * D;
  const geri: V3 = [0, 1, 2].map((i) => Math.cos(e) * (-Math.cos(a) * m[i] + Math.sin(a) * sag[i]) + Math.sin(e) * yuk[i]) as V3;
  const yer = [0, 1, 2].map((i) => m[i] * u + geri[i] * R) as V3, ileri: V3 = [-geri[0], -geri[1], -geri[2]];
  const saga = birim(capraz(ileri, yuk));
  return { yer, M: [saga, capraz(saga, ileri), ileri] };
}

/** Takımyıldızının çizgilerini tek elden çizer: uçtaki yıldızdan başlar, her parça daha önce varılmış bir yıldızdan çıkar (kopuk şekillerde yeni uca geçer). */
export function cizimSirasi(yollar: number[][]): [number, number][] {
  const k: [number, number][] = []; for (const p of yollar) for (let i = 1; i < p.length; i++) if (!k.some(([a, b]) => (a === p[i - 1] && b === p[i]) || (a === p[i] && b === p[i - 1]))) k.push([p[i - 1], p[i]]);
  const derece = (v: number) => k.filter((e) => e.includes(v)).length, sira: [number, number][] = [], vardi: number[] = []; const uc = [...new Set(k.flat())].sort((a, b) => derece(a) - derece(b)); let su = uc[0];
  while (k.length) { let i = k.findIndex((e) => e.includes(su)); if (i < 0) { su = [...vardi].reverse().find((v) => derece(v)) ?? uc.find((v) => derece(v))!; i = k.findIndex((e) => e.includes(su)); } const [a, b] = k.splice(i, 1)[0], o = a === su ? b : a; sira.push([su, o]); vardi.push(su, o); su = o; }
  return sira;
}
