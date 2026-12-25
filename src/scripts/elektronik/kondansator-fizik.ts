// KONDANSATÖR AİLESİNİN HESABI (v0.34.0). Saf sayı işi: Three.js ve DOM yok, testler doğrudan bunu çağırır.
// Geometri: kondansator.model.ts. Veri (ad, etiket, kaydırıcı): kondansator.tanim.ts.
import { birimYaz, ondalik } from './direnc-fizik.ts';

export { ondalik };
export const EPS0 = 8.8541878128e-12;
/** 4,7 nF, 100 µF, 1,5 F gibi yaz */
export const kapasiteYaz = (C: number) => birimYaz(C, 'F');
export const gerilimYaz = (V: number) => `${ondalik(V, Math.abs(V) < 10 ? 2 : 1)} V`;

// ---------------------------------------------------------------- Temel
/** Düz levha: C = ε0 εr A / d (SI) */
export const levhaC = (er: number, A: number, d: number) => (EPS0 * er * A) / d;
/** Yük, enerji */
export const yuk = (C: number, V: number) => C * V;
export const enerji = (C: number, V: number) => 0.5 * C * V * V;
/** RC: τ = RC ve dolma gerilimi */
export const tau = (R: number, C: number) => R * C;
export const dolma = (V0: number, t: number, T: number) => V0 * (1 - Math.exp(-t / T));
export const bosalma = (V0: number, t: number, T: number) => V0 * Math.exp(-t / T);

/** Gösterim döngüsü: dolma 4τ, bekleme, boşalma 4τ, bekleme. Zaman s, τ biriminde. */
export const DONGU = { dol: 4, bekle: 0.5, bosal: 4 };
export const DONGU_SURE = DONGU.dol + DONGU.bekle + DONGU.bosal + DONGU.bekle;
export interface DonguDurumu { v: number; i: number; faz: 'dol' | 'bos' | 'bekle'; }
/** s: τ biriminde, döngü içinde. V0 kaynak, Rt toplam direnç (dış + ESR). İ akım (dolarken +, boşalırken −). */
export function donguDurum(s: number, V0: number, Rt: number): DonguDurumu {
  const u = ((s % DONGU_SURE) + DONGU_SURE) % DONGU_SURE;
  const a = DONGU.dol, b = a + DONGU.bekle, c = b + DONGU.bosal;
  if (u < a) { const v = V0 * (1 - Math.exp(-u)); return { v, i: (V0 - v) / Rt, faz: 'dol' }; }
  if (u < b) { const v = V0 * (1 - Math.exp(-a)); return { v, i: (V0 - v) / Rt, faz: 'bekle' }; }
  if (u < c) { const v = V0 * (1 - Math.exp(-a)) * Math.exp(-(u - b)); return { v, i: -v / Rt, faz: 'bos' }; }
  return { v: V0 * (1 - Math.exp(-a)) * Math.exp(-DONGU.bosal), i: 0, faz: 'bekle' };
}

// ---------------------------------------------------------------- ESR, ısınma, ömür
/** Dalgalanma akımının ESR'de bıraktığı güç */
export const esrGucu = (Irms: number, ESR: number) => Irms * Irms * ESR;
/** Çekirdek sıcaklık artışı, ısıl direnç Rth (K/W) */
export const isinma = (P: number, Rth: number) => P * Rth;
/** "On derece kuralı": sıcaklık 10 °C düşünce elektrolitik ömür iki katına çıkar. L0 anma sıcaklığındaki saat. */
export const omurSaat = (L0: number, Tanma: number, Tcekirdek: number) => L0 * 2 ** ((Tanma - Tcekirdek) / 10);
export const saatYil = (h: number) => h / 8766;
export function omurYaz(h: number): string {
  const y = saatYil(h);
  if (y >= 15) return 'en az 15 yıl';
  if (y >= 1) return `≈ ${ondalik(y, y < 10 ? 1 : 0)} yıl`;
  if (h >= 24) return `≈ ${Math.round(h / 24)} gün`;
  return `≈ ${Math.max(1, Math.round(h))} saat`;
}

// ---------------------------------------------------------------- Seramik: tür, kalınlık, DC bias
export interface Seramik { id: string; ad: string; er: number; /** DC bias'ta yarıya düştüğü alan, V/µm */ e0: number; }
export const SERAMIKLER: Seramik[] = [
  { id: 'c0g', ad: 'C0G / NP0 (sınıf 1)', er: 30, e0: Infinity },
  { id: 'x7r', ad: 'X7R (sınıf 2)', er: 3000, e0: 4 },
  { id: 'y5v', ad: 'Y5V (sınıf 2)', er: 10000, e0: 2 },
];
export const seramikBul = (id: string) => SERAMIKLER.find((s) => s.id === id) ?? SERAMIKLER[1];
/** Sınıf 2 seramikte uygulanan DC alan altında kalan kapasite oranı. Biçim temsili: C/C0 = 1/(1 + (E/E0)²), E0'da yarıya iner;
 *  E0 değerleri tipik X7R/Y5V eğrilerine yakın seçildi, parçadan parçaya değişir. */
export const biasOrani = (E_Vum: number, e0: number) => (Number.isFinite(e0) ? 1 / (1 + (E_Vum / e0) ** 2) : 1);
/** Domain'lerin alana hizalanmış payı (görsel için): kapasitenin kaybı kadar */
export const hizaliPay = (E_Vum: number, e0: number) => 1 - biasOrani(E_Vum, e0);

export const SERAMIK_DISK = { D: 6, /** mm */ t0: 0.5 };
/** Tek katman disk: çap D, kalınlık t (mm) */
export const diskC = (er: number, Dmm: number, tmm: number) => levhaC(er, Math.PI * (Dmm * 1e-3 / 2) ** 2, tmm * 1e-3);

/** MLCC: n katman ⇒ n−1 çift yüz ⇒ C = ε0 εr A (n−1)/d. d katman kalınlığı (µm), A örtüşme alanı (mm²) */
export const MLCC = { ornekAlan: 2.2, /** mm², 1206 için örtüşme */ govde: [3.2, 1.6, 1.6] as [number, number, number] };
export const mlccC = (er: number, n: number, dum: number, Amm2 = MLCC.ornekAlan) => (n < 2 ? 0 : levhaC(er, Amm2 * 1e-6, dum * 1e-6) * (n - 1));

// ---------------------------------------------------------------- Elektrolitik
/** Anot folyosunda oksit kalınlığı ≈ oluşturma oranı × anma gerilimi (≈ 1,4 nm/V, alüminyum oksit) */
export const ELEKTROLITIK = {
  oran: 1.4e-9, er: 8.5, /** oksit */
  kazanc: 50, /** dağlama ile yüzey çarpanı (etched foil) */
  genislik: 11, /** mm, folyo eni */
  rIc: 1.0, rDis: 4.2, /** mm, rulonun iç ve dış yarıçapı */
  adim: 0.3, /** mm, bir tur arası (iki folyo + iki kâğıt) */
  ESR: 0.25, Rth: 50, Ir: 0.8, Tanma: 105, L0: 2000,
};
export const oksitKalinlik = (Vanma: number) => ELEKTROLITIK.oran * Vanma;
/** Rulonun sarım uzunluğu (mm): Arşimet sarmalı, r(θ) = rIc + adim θ/2π */
export function foyoUzunlugu(rIc = ELEKTROLITIK.rIc, rDis = ELEKTROLITIK.rDis, adim = ELEKTROLITIK.adim): number {
  const tur = (rDis - rIc) / adim;
  return Math.PI * tur * (rIc + rDis);
}
export function elektrolitikC(Vanma: number, kazanc = ELEKTROLITIK.kazanc): { C: number; L: number; A: number; d: number } {
  const L = foyoUzunlugu(), A = L * ELEKTROLITIK.genislik * 1e-6 * kazanc;
  const d = oksitKalinlik(Vanma);
  return { C: levhaC(ELEKTROLITIK.er, A, d), L, A, d };
}

// ---------------------------------------------------------------- Tantal
export const TANTAL = { er: 27, /** Ta2O5 */ parcacik: 3e-6, /** m, toz tanesi */ bosluk: 0.65, /** gözeneklilik */ hacim: [1.6, 1.3, 1.0] as [number, number, number], /** mm, pelet */ oran: 1.7e-9, ESR: 0.9, Rth: 80, Ir: 0.35, Tanma: 85 };
export function tantalAlani(gozenek = TANTAL.bosluk, dp = TANTAL.parcacik): { alan: number; duz: number; kat: number } {
  const [a, b, c] = TANTAL.hacim;
  const hacim = a * b * c * 1e-9; // m³
  const alan = hacim * (1 - gozenek) * (6 / dp);
  const duz = 2 * (a * b + b * c + a * c) * 1e-6;
  return { alan, duz, kat: alan / duz };
}
/** Oksit kalınlığı oluşturma gerilimi ile (anma ×2,5 ≈ oluşturma) */
export function tantalC(Vanma: number, gozenek = TANTAL.bosluk, dp = TANTAL.parcacik) {
  const { alan, duz, kat } = tantalAlani(gozenek, dp);
  const d = TANTAL.oran * Vanma * 2.5;
  return { C: levhaC(TANTAL.er, alan, d), Cduz: levhaC(TANTAL.er, duz, d), alan, duz, kat, d };
}

// ---------------------------------------------------------------- Film ve kendini onarma
export const FILM = { er: 2.2, /** polipropilen */ dum: 3.0, /** µm */ ESR: 0.015, Rth: 60, Ir: 3, Tanma: 100 };
/** Delikte metal buharlaşıp temiz bir daire açılıyor; yarıçap gerilimle büyür. Biçim temsili: r ≈ 0,3 µm/V (en az 8 µm); gerçekte 10–100 µm mertebesi. */
export const temizlemeYaricapi = (V: number) => Math.max(8, 0.3 * V);
export const filmC = (A_m2: number, dum = FILM.dum) => levhaC(FILM.er, A_m2, dum * 1e-6);

// ---------------------------------------------------------------- Süper kondansatör
export const SUPER = {
  er: 10, /** çift katmanda etkin değer, varsayım */ d: 0.5e-9, /** m, Helmholtz uzaklığı */
  Vmax: 2.7, ESR: 0.2, Rth: 20, Ir: 0.5, Tanma: 65,
};
/** Elektrot başına: C = ε0 εr A/d, hücre iki elektrotun seri bağlısı */
export function superC(kutleG: number, ozgulYuzeyM2G: number, d = SUPER.d, er = SUPER.er) {
  const A = kutleG * ozgulYuzeyM2G;
  const Cel = levhaC(er, A, d);
  return { A, Cel, C: Cel / 2, alanBasina: (EPS0 * er) / d };
}

// ---------------------------------------------------------------- Ayarlı (hava dielektrikli)
export const AYARLI = { R: 24, r: 7, aralik: 0.3, /** mm */ rotor: 8, stator: 9, L: 240e-6, Cmin: 25e-12 };
/** Açı 0..π: 0'da levhalar tam örtüşüyor, π'de hiç örtüşmüyor. Yarım daire levhalar. */
export function ayarliC(aci: number, p = AYARLI): number {
  const orten = Math.max(0, Math.PI - aci); // rad, ortak açı
  const alanTek = (orten / 2) * (p.R * p.R - p.r * p.r) * 1e-6; // m²
  const bosluk = 2 * p.rotor; // her rotor iki yüzü ile bir stator ile
  return p.Cmin + (EPS0 * alanTek * bosluk) / (p.aralik * 1e-3);
}
/** LC devresinin rezonansı: f = 1/(2π√(LC)) */
export const rezonans = (L: number, C: number) => 1 / (2 * Math.PI * Math.sqrt(L * C));
export const ortakAlan = (aci: number, p = AYARLI) => Math.max(0, Math.PI - aci) / 2 * (p.R * p.R - p.r * p.r);

// ---------------------------------------------------------------- Dönem araçları: süzme, ayırma
/** Tam dalga doğrultucu sonrası dalgalanma (tepeden tepeye): ΔV ≈ I / (f_dalga C), f_dalga = 2·şebeke */
export const suzmeDalgasi = (I: number, fSebeke: number, C: number, tamDalga = true) => I / ((tamDalga ? 2 : 1) * fSebeke * C);
/** Gerçek kondansatör: |Z| = √(ESR² + (ωL − 1/ωC)²) */
export function empedans(f: number, C: number, ESR: number, ESL: number): number {
  const w = 2 * Math.PI * f;
  return Math.hypot(ESR, w * ESL - 1 / (w * C));
}
export const ozRezonans = (C: number, ESL: number) => 1 / (2 * Math.PI * Math.sqrt(C * ESL));
/** Aniden I çeken entegre, besleme hattı endüktansı Lh: ΔV ≈ L dI/dt (hat), kondansatör yakınsa ESL belirler */
export const hatDususu = (Lh: number, dI: number, dt: number) => (Lh * dI) / dt;
/** Kısa ve uzun iz: yaklaşık 1 nH/mm tel/iz endüktansı (kaba değer) */
export const IZ_ENDUKTANS_NH_MM = 1;

// ---------------------------------------------------------------- Kod okuma
const CARPAN: Record<string, number> = { '0': 1, '1': 10, '2': 100, '3': 1e3, '4': 1e4, '5': 1e5, '6': 1e6, '7': 1e7, '8': 0.01, '9': 0.1 };
const TOL: Record<string, string> = { B: '±0,1 pF', C: '±0,25 pF', D: '±0,5 pF', F: '±%1', G: '±%2', J: '±%5', K: '±%10', M: '±%20', Z: '+%80 / −%20' };
/** Yaygın EIA gerilim kodları (seramik ve film gövdelerinde) */
export const GERILIM_KODLARI: Record<string, number> = { '0J': 6.3, '1A': 10, '1C': 16, '1E': 25, '1V': 35, '1H': 50, '1J': 63, '2A': 100, '2D': 200, '2E': 250, '2G': 400, '2W': 450, '2J': 630 };
export interface KodSonucu { C: number; gerilim?: number; tolerans?: string; not?: string }
/** "104", "473", "4n7", "R47" (µF), "10p", "2A104J", "100n" → kapasite. Başarısızsa null. */
export function kodOku(s: string): KodSonucu | null {
  let t = s.trim().replace(',', '.').replace(/\s+/g, '').toUpperCase().replace('µ', 'U');
  if (!t) return null;
  let gerilim: number | undefined, tolerans: string | undefined;
  const tam = t.match(/^([0-2][A-Z])(\d{3})([BCDFGJKMZ])$/);
  if (tam && GERILIM_KODLARI[tam[1]] !== undefined) { gerilim = GERILIM_KODLARI[tam[1]]; t = tam[2]; tolerans = TOL[tam[3]]; }
  else {
    const son = t.match(/^(\d{3})([BCDFGJKMZ])$/);
    if (son) { t = son[1]; tolerans = TOL[son[2]]; }
  }
  // 4n7, 4P7, 2U2, 100N, 10P
  let m = t.match(/^(\d*)([PNU])(\d*)$/);
  if (m && (m[1] || m[3])) {
    const c = m[2] === 'P' ? 1e-12 : m[2] === 'N' ? 1e-9 : 1e-6;
    return { C: Number(`${m[1] || '0'}.${m[3] || '0'}`) * c, gerilim, tolerans };
  }
  m = t.match(/^R(\d{1,3})$/); // R47 → 0,47 µF (tantal, film)
  if (m) return { C: Number(`0.${m[1]}`) * 1e-6, gerilim, tolerans, not: 'R, ondalık virgülün yerinde; birim µF.' };
  m = t.match(/^(\d{1,2})$/); // iki hane ve altı: doğrudan pF (22 = 22 pF)
  if (m) return { C: Number(m[1]) * 1e-12, gerilim, tolerans };
  m = t.match(/^(\d)(\d)(\d)$/);
  if (m && CARPAN[m[3]] !== undefined) return { C: (Number(m[1]) * 10 + Number(m[2])) * CARPAN[m[3]] * 1e-12, gerilim, tolerans };
  m = t.match(/^(\d+(?:\.\d+)?)(PF|NF|UF|MF|F)?$/); // düz yazı: "100nF", "470uF", "22"
  if (m && m[2]) return { C: Number(m[1]) * ({ PF: 1e-12, NF: 1e-9, UF: 1e-6, MF: 1e-3, F: 1 }[m[2]] as number), gerilim, tolerans };
  return null;
}
/** Kapasiteyi üç haneli koda çevir (pF üzerinden). Yazılamazsa null. */
export function kodYaz(C: number): string | null {
  const pF = Math.round(C * 1e12 * 1000) / 1000;
  if (pF < 10) return null;
  if (pF < 100) return String(Math.round(pF));
  for (let us = 0; us <= 9; us++) {
    const m = pF / 10 ** us;
    if (m >= 10 && m < 100 && Math.abs(m - Math.round(m)) < 1e-9) return `${Math.round(m)}${us}`;
  }
  return null;
}
/** Okunuşu anlatan cümle: "104 → 10 × 10⁴ pF = 100 nF" */
export function kodAnlat(s: string): string | null {
  const t = s.trim().toUpperCase();
  const m = t.match(/(\d)(\d)(\d)(?!\d)/);
  if (!m || !/^([0-2][A-Z])?\d{3}[BCDFGJKMZ]?$/.test(t)) return null;
  const k = kodOku(t);
  if (!k) return null;
  const sup = ['⁰', '¹', '²', '³', '⁴', '⁵', '⁶', '⁷', '⁸', '⁹'][Number(m[3])];
  return `${m[1]}${m[2]} × 10${sup} pF = ${kapasiteYaz(k.C)}`;
}
