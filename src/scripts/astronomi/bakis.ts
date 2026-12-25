// DÜNYA'DAN BAKINCA (v0.20.2). Saf hesap: geri hareket, yeniay/dolunay ve tutulmalar, gün uzunluğu. Testler: tests/bakis.test.ts
import { ayKonumu, gunesBoylami, DER } from '../kuran/astro.ts';
import { konum, fark, boy, ayYeri, AB_KM, EGIKLIK_J2000, type GezegenId, type V3 } from './yorunge.ts';

export const GUN = 86400000;
const JD = (ms: number) => ms / GUN + 2440587.5 + 69 / 86400; // TT, bu çağda ΔT ≈ 69 s
/** −180..180 */
export const sar = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180;

// ---------- Geri hareket ----------
/** `bakan`dan `hedef`in yıldızların önündeki yeri (J2000 ekliptiği, derece) ve uzaklığı (AB). */
export function gorunen(bakan: GezegenId, hedef: GezegenId, ms: number): { boylam: number; enlem: number; uzak: number } {
  const v: V3 = fark(konum(hedef, ms), konum(bakan, ms));
  return { boylam: Math.atan2(v[1], v[0]) / DER, enlem: Math.asin(v[2] / boy(v)) / DER, uzak: boy(v) };
}
/** Günde kaç derece kayıyor; eksi = geri (batıya). */
export const kayma = (bakan: GezegenId, hedef: GezegenId, ms: number) => sar(gorunen(bakan, hedef, ms + GUN / 2).boylam - gorunen(bakan, hedef, ms - GUN / 2).boylam);
/** ms'ten sonra (yön 1) ya da önce (−1) gelen, içinde bulunulmayan geri hareket aralığı. */
export function geriHareket(hedef: GezegenId, ms: number, yon: 1 | -1 = 1, bakan: GezegenId = 'dunya'): { bas: number; bit: number } {
  const geri = (t: number) => kayma(bakan, hedef, t) < 0;
  const adim = GUN * yon;
  let t = ms;
  for (let i = 0; i < 900 && geri(t); i++) t += adim;
  for (let i = 0; i < 1200 && !geri(t); i++) t += adim;
  const kok = (a: number, b: number) => { const ga = geri(a); for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (geri(m) === ga) a = m; else b = m; } return (a + b) / 2; };
  const ilk = kok(t - adim, t);
  for (let i = 0; i < 400 && geri(t); i++) t += adim;
  const son = kok(t - adim, t);
  return yon === 1 ? { bas: ilk, bit: son } : { bas: son, bit: ilk };
}

// ---------- Ay ----------
export const AY_EGIK = 5.145;
export interface AyDurum { uzama: number; enlem: number; aydinlik: number; ayYari: number; gunesYari: number; paralaks: number }
/** Ay'ın Güneş'ten açısı (0 yeniay, 180 dolunay), ekliptik enlemi ve görünen boylar (derece). */
export function ayDurumu(ms: number): AyDurum {
  const jd = JD(ms);
  const a = ayKonumu(jd);
  const uzama = (((a.boylam - gunesBoylami(jd)) % 360) + 360) % 360;
  const d = boy(ayYeri(ms)) * AB_KM, R = boy(konum('dunya', ms));
  const psi = Math.cos(a.enlem * DER) * Math.cos(uzama * DER);
  return { uzama, enlem: a.enlem, aydinlik: (1 - psi) / 2, ayYari: Math.asin(1737.4 / d) / DER, gunesYari: 0.26657 / R, paralaks: Math.asin(6378.14 / d) / DER };
}
export interface Dizilis { ms: number; tur: 'yeniay' | 'dolunay'; durum: AyDurum }
/** Verilen aralıktaki yeniay ve dolunaylar. */
export function dizilisler(bas: number, bit: number): Dizilis[] {
  const out: Dizilis[] = [];
  const f = (t: number, h: number) => sar(ayDurumu(t).uzama - h);
  for (const [h, tur] of [[0, 'yeniay'], [180, 'dolunay']] as const) {
    for (let t = bas; t < bit; t += GUN) {
      let a = t, b = Math.min(bit, t + GUN);
      if (!(f(a, h) < 0 && f(b, h) >= 0 && f(b, h) < 90)) continue;
      for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (f(m, h) < 0) a = m; else b = m; }
      out.push({ ms: b, tur, durum: ayDurumu(b) });
    }
  }
  return out.sort((x, y) => x.ms - y.ms);
}
export type Tutulma = 'yok' | 'parcali' | 'tam' | 'halkali';
/** Ay'ın Dünya'nın gölgesinin (ya da Güneş'in) merkezine en yakın geçtiği uzaklık, derece. Yörünge ekliptiğe `egim` kadar yatık. */
export const enYakin = (d: AyDurum, egim: number) => Math.abs(d.enlem) * (egim / AY_EGIK) * Math.cos(egim * 1.08 * DER);
/** Umbra yarıçapı (derece): Dünya'nın atmosferi gölgeyi ~%1 büyütür. */
export const golgeYari = (d: AyDurum) => 1.01 * (0.99834 * d.paralaks + 0.00244 - d.gunesYari);
/** Yeryüzünün bir yerinden görülen en iyi hal. Yarı gölge tutulmaları "yok" sayılır. */
export function tutulma(z: Dizilis, egim = AY_EGIK): Tutulma {
  const d = z.durum, s = enYakin(d, egim);
  if (z.tur === 'dolunay') {
    const g = golgeYari(d);
    return s < g - d.ayYari ? 'tam' : s < g + d.ayYari ? 'parcali' : 'yok';
  }
  const p = 0.99834 * d.paralaks - 0.00244; // Güneş ile Ay'ın paralaks farkı: yeryüzünde yer değiştirerek kapatılabilen açı
  if (s < p) return d.ayYari * (1 + d.paralaks * DER) >= d.gunesYari ? 'tam' : 'halkali'; // Ay tepedeyken Dünya yarıçapı kadar yakın
  return s < p + d.ayYari + d.gunesYari ? 'parcali' : 'yok';
}

// ---------- Mevsimler ----------
/** Güneş'in dik açıklığı (derece): eksen eğikliği ve ekliptik boylamı. */
export const gunesDik = (egiklik: number, boylam: number) => Math.asin(Math.sin(egiklik * DER) * Math.sin(boylam * DER)) / DER;
/** Gün uzunluğu (saat); doğuş ve batış Güneş'in üst kenarına ve kırılmaya göre (−0,833°). */
export function gunUzunlugu(enlem: number, dik: number): number {
  const f = Math.max(-89.999, Math.min(89.999, enlem)) * DER, d = dik * DER;
  const c = (Math.sin(-0.833 * DER) - Math.sin(f) * Math.sin(d)) / (Math.cos(f) * Math.cos(d));
  return c <= -1 ? 24 : c >= 1 ? 0 : (2 * Math.acos(c)) / DER / 15;
}
/** Öğlen yüksekliği (derece). */
export const ogleYuk = (enlem: number, dik: number) => 90 - Math.abs(enlem - dik);
/** Saat açısı H (derece) için Güneş'in yüksekliği ve yönü (kuzeyden doğuya). */
export function gunesYolu(enlem: number, dik: number, H: number): { yuk: number; yon: number } {
  const f = enlem * DER, d = dik * DER, h = H * DER;
  const y = Math.asin(Math.sin(f) * Math.sin(d) + Math.cos(f) * Math.cos(d) * Math.cos(h));
  return { yuk: y / DER, yon: (Math.atan2(-Math.cos(d) * Math.sin(h), Math.sin(d) * Math.cos(f) - Math.cos(d) * Math.cos(h) * Math.sin(f)) / DER + 360) % 360 };
}
export const gunesBoylamMs = (ms: number) => gunesBoylami(JD(ms));

/** J2000 ekvatoral (derece) → ekliptik (derece) */
export function ekliptige(ra: number, dec: number): [number, number] {
  const a = ra * DER, d = dec * DER, e = EGIKLIK_J2000;
  return [Math.atan2(Math.sin(a) * Math.cos(e) + Math.tan(d) * Math.sin(e), Math.cos(a)) / DER, Math.asin(Math.sin(d) * Math.cos(e) - Math.cos(d) * Math.sin(e) * Math.sin(a)) / DER];
}
