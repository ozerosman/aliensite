// 555 FİZİĞİ (v0.54.0). Saf hesap, testli (tests/ne555.test.ts).
// Gerçek parça: Texas Instruments NE555 (SLFS022; https://www.ti.com/product/NE555). Datasheet'ten (25 °C):
// besleme 4,5–16 V; eşik gerilimi tipik 2/3 VCC (15 V'ta 10 V, 8,8–11,2 V; 5 V'ta 3,3 V, 2,4–4,2 V); tetik gerilimi tipik 1/3 VCC
// (15 V'ta 5 V, 4,5–5,6 V; 5 V'ta 1,67 V, 1,1–2,2 V); CONT açık devre tipik 2/3 VCC; boşaltma anahtarı açıkken 0,15 V tipik (VCC = 5 V, I = 8 mA; en çok 0,4 V);
// besleme akımı çıkış düşükken, yüksüz: 15 V'ta tipik 10 mA (en çok 15 mA), 5 V'ta 3 mA (en çok 6 mA); çıkış akımı ±200 mA;
// eşik akımı tipik 30 nA (en çok 250 nA); astable'da f ≈ 1,44 / ((RA + 2 RB) C), monostable'da t ≈ 1,1 RA C.
// Üç eş direnç (5 kΩ) bölücüyü kurar: bu değer datasheet'in basitleştirilmiş şemasında yazılı; çip içinde gerçek değeri değişebilir.

export const ondalik = (x: number, n: number) => x.toFixed(n).replace('.', ',').replace('-', '−');

export const NE555 = {
  /** Boşaltma transistörünün açıkken eşdeğer direnci (Ω): 0,15 V / 8 mA ≈ 19 Ω (tipik, doğrusal alınmış). */
  Rd: 0.15 / 0.008,
  /** Bölücüdeki üç direncin her biri (Ω). */
  Rbol: 5e3,
  VccMin: 4.5, VccMax: 16,
};

export interface Dis { Ra: number; Rb: number; C: number; Vcc: number; /** CONT pinindeki gerilim; verilmezse 2/3 Vcc */ Vcont?: number }

/** Eşik üst: CONT gerilimi; tetik alt: yarısı (datasheet: TRIG < ½ CONT). */
export const esikUst = (d: Dis) => d.Vcont ?? (2 * d.Vcc) / 3;
export const esikAlt = (d: Dis) => esikUst(d) / 2;

/** Çıkış yüksek süresi: C, (Ra+Rb) üzerinden Vcc'ye doğru dolarken alt eşikten üst eşiğe çıkar. */
export function tYuksek(d: Dis): number {
  const u = esikUst(d), a = esikAlt(d);
  return (d.Ra + d.Rb) * d.C * Math.log((d.Vcc - a) / (d.Vcc - u));
}
/** Çıkış düşük süresi: C, (Rb + Rd) üzerinden toprağa boşalırken üst eşikten alt eşiğe iner. */
export function tDusuk(d: Dis): number {
  return (d.Rb + NE555.Rd) * d.C * Math.log(esikUst(d) / esikAlt(d));
}
export const periyot = (d: Dis) => tYuksek(d) + tDusuk(d);
export const frekans = (d: Dis) => 1 / periyot(d);
export const doluluk = (d: Dis) => tYuksek(d) / periyot(d);
/** Datasheet'in kısa formülü (Rd ve CONT yok sayılır). */
export const frekansKisa = (d: Dis) => 1.44 / ((d.Ra + 2 * d.Rb) * d.C);

/** Monostable darbe süresi: C, RA üzerinden 0'dan üst eşiğe dolar. */
export const darbe = (Ra: number, C: number, Vcc: number, Vcont?: number) => Ra * C * Math.log(Vcc / (Vcc - (Vcont ?? (2 * Vcc) / 3)));

export interface Durum { vc: number; cikis: boolean; t: number }
/** Bir adım ileri: kondansatör gerilimi ve flip-flop. Tam çözüm (üstel), adım uzunluğundan bağımsız. */
export function adim(d: Dis, s: Durum, dt: number): Durum {
  let { vc, cikis } = s, kalan = dt;
  const u = esikUst(d), a = esikAlt(d);
  for (let g = 0; g < 8 && kalan > 0; g++) {
    // Çıkış yüksek: Vcc'ye (Ra+Rb) ile; düşük: 0'a (Rb+Rd) ile. Bir sonraki eşiğe varış süresini bul.
    const hedef = cikis ? d.Vcc : 0, tau = (cikis ? d.Ra + d.Rb : d.Rb + NE555.Rd) * d.C, esik = cikis ? u : a;
    const tv = vc === esik ? 0 : (cikis ? vc < esik : vc > esik) ? -tau * Math.log((hedef - esik) / (hedef - vc)) : 0;
    if (tv > kalan || !(tv >= 0)) { vc = hedef + (vc - hedef) * Math.exp(-kalan / tau); kalan = 0; break; }
    vc = esik; kalan -= tv; cikis = !cikis;
  }
  return { vc, cikis, t: s.t + dt };
}

/** Birkaç periyotluk dalga (eşit aralıklı): Vc ve çıkış. Başlangıç: kondansatör boş, çıkış yüksek. */
export function dalga(d: Dis, periyotSayisi: number, n: number): { t: number[]; vc: number[]; cikis: number[] } {
  const T = periyot(d) * periyotSayisi, dt = T / n, r = { t: [] as number[], vc: [] as number[], cikis: [] as number[] };
  let s: Durum = { vc: esikAlt(d), cikis: true, t: 0 };
  for (let i = 0; i <= n; i++) { r.t.push(i * dt); r.vc.push(s.vc); r.cikis.push(s.cikis ? 1 : 0); s = adim(d, s, dt); }
  return r;
}

/** Boşaltma transistörü ve çıkış katı: çıkış yüksekken boşaltma açık değil (kapalı), düşükken iletiyor. */
export const bosaltmaAcik = (cikis: boolean) => !cikis;
/** Boşaltma anahtarından geçen tepe akım (A): üst eşikte, Vc / (Rb + Rd). */
export const bosaltmaAkimi = (d: Dis) => esikUst(d) / (d.Rb + NE555.Rd);
/** Dolarken kondansatöre akan akım (A) ve onun toprağa akan hâli aynı yönde: i = (Vcc − Vc)/(Ra+Rb) dolarken, Vc/(Rb+Rd) boşalırken. */
export const dolumAkimi = (d: Dis, vc: number, cikis: boolean) => (cikis ? (d.Vcc - vc) / (d.Ra + d.Rb) : -vc / (d.Rb + NE555.Rd));

export function sureYaz(t: number): string {
  return t >= 1 ? `${ondalik(t, t >= 10 ? 1 : 2)} s` : t >= 1e-3 ? `${ondalik(t * 1e3, t >= 1e-2 ? 1 : 2)} ms` : `${ondalik(t * 1e6, 1)} µs`;
}
export function frekansYaz(f: number): string {
  return f >= 1e3 ? `${ondalik(f / 1e3, 2)} kHz` : f >= 10 ? `${ondalik(f, 1)} Hz` : `${ondalik(f, 2)} Hz`;
}

// ---- Olaydan birikim (en alt kat): kondansatör gerilimi, 1 mV'luk yük paketlerinin gelip gitmesiyle kurulur ----
/** Bir yük paketi = kondansatörün 1 mV değişmesi: ΔQ = C·1 mV (10 µF'ta ≈ 6,2·10¹⁰ elektron). */
export const KUANTA = 1e-3;
export interface OlayDurum { n: number; cikis: boolean }
/**
 * Ortalama hız dolumda (Vcc − Vc)/((Ra+Rb)·C·KUANTA), boşalmada Vc/((Rb+Rd)·C·KUANTA) paket/s. Paket sayısı Poisson;
 * üst/alt eşiği geçince flip-flop çevrilir. Gerilim yazılı bir üstel eğriden değil, sayılan paketlerden çıkar.
 */
export function olayAdim(d: Dis, s: OlayDurum, dt: number, poisson: (l: number) => number): { yuk: number; bos: number } {
  const vc = s.n * KUANTA;
  let yuk = 0, bos = 0;
  if (s.cikis) { yuk = poisson(((d.Vcc - vc) / ((d.Ra + d.Rb) * d.C * KUANTA)) * dt); s.n += yuk; }
  else { bos = Math.min(s.n, poisson((vc / ((d.Rb + NE555.Rd) * d.C * KUANTA)) * dt)); s.n -= bos; }
  const v = s.n * KUANTA;
  if (s.cikis && v >= esikUst(d)) s.cikis = false;
  else if (!s.cikis && v <= esikAlt(d)) s.cikis = true;
  return { yuk, bos };
}
