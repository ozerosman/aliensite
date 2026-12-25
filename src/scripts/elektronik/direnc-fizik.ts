// DİRENÇ AİLESİNİN FİZİĞİ (v0.17.1). Saf hesap: DOM ve Three.js yok, testli (tests/direnc.test.ts).
// Sayılar tipik parçalar içindir; belirli bir datasheet'in yerine geçmez.

export const ondalik = (x: number, n: number) => x.toFixed(n).replace('.', ',').replace('-', '−');

/** Üç anlamlı basamak: 4700 → "4,7 kΩ", 0.22 → "0,22 Ω" */
export function ohmYaz(r: number): string {
  if (!Number.isFinite(r)) return '∞';
  const [b, ek] = r >= 999.5e6 ? [1e9, 'GΩ'] : r >= 999.5e3 ? [1e6, 'MΩ'] : r >= 999.5 ? [1e3, 'kΩ'] : [1, 'Ω'];
  return `${String(+(r / b).toPrecision(3)).replace('.', ',')} ${ek}`;
}

/** Birim önekiyle: birimYaz(0.0012, 'A') → "1,2 mA" */
export function birimYaz(x: number, birim: string): string {
  if (x === 0) return `0 ${birim}`;
  const on: [number, string][] = [[1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p']];
  const [b, ek] = on.find(([k]) => Math.abs(x) >= k * 0.9995) ?? on[on.length - 1];
  const v = x / b;
  return Math.abs(v) < 0.01 ? `≈ 0 ${birim}` : `${String(+v.toPrecision(3)).replace('.', ',')} ${ek}${birim}`;
}

// ---------- Standart değerler (IEC 60063) ----------
export const E24 = [1.0, 1.1, 1.2, 1.3, 1.5, 1.6, 1.8, 2.0, 2.2, 2.4, 2.7, 3.0, 3.3, 3.6, 3.9, 4.3, 4.7, 5.1, 5.6, 6.2, 6.8, 7.5, 8.2, 9.1];
export const E96 = Array.from({ length: 96 }, (_, i) => +(10 ** (i / 96)).toFixed(2));

/** Oran olarak en yakın standart değer. */
export function enYakin(r: number, seri: number[]): number {
  const us = Math.floor(Math.log10(r));
  let en = NaN;
  for (const k of [us - 1, us, us + 1]) for (const d of seri) {
    const v = d * 10 ** k;
    if (!(Math.abs(Math.log(v / r)) >= Math.abs(Math.log(en / r)))) en = v;
  }
  return +en.toPrecision(3);
}

// ---------- Renk kodu (IEC 60062) ----------
export interface Bant { id: string; ad: string; renk: string; basamak?: number; us?: number; tolerans?: number }
export const BANTLAR: Bant[] = [
  { id: 'siyah', ad: 'Siyah', renk: '#15161a', basamak: 0, us: 0 },
  { id: 'kahverengi', ad: 'Kahverengi', renk: '#7a4220', basamak: 1, us: 1, tolerans: 1 },
  { id: 'kirmizi', ad: 'Kırmızı', renk: '#d5302b', basamak: 2, us: 2, tolerans: 2 },
  { id: 'turuncu', ad: 'Turuncu', renk: '#f07f1f', basamak: 3, us: 3 },
  { id: 'sari', ad: 'Sarı', renk: '#f3d02c', basamak: 4, us: 4 },
  { id: 'yesil', ad: 'Yeşil', renk: '#2f9e4c', basamak: 5, us: 5, tolerans: 0.5 },
  { id: 'mavi', ad: 'Mavi', renk: '#2b62d9', basamak: 6, us: 6, tolerans: 0.25 },
  { id: 'mor', ad: 'Mor', renk: '#8a4cc4', basamak: 7, us: 7, tolerans: 0.1 },
  { id: 'gri', ad: 'Gri', renk: '#8d929c', basamak: 8, us: 8 },
  { id: 'beyaz', ad: 'Beyaz', renk: '#f2f3f6', basamak: 9, us: 9 },
  { id: 'altin', ad: 'Altın', renk: '#c9a13b', us: -1, tolerans: 5 },
  { id: 'gumus', ad: 'Gümüş', renk: '#bfc5cf', us: -2, tolerans: 10 },
];
export const bantBul = (id: string): Bant => {
  const b = BANTLAR.find((x) => x.id === id);
  if (!b) throw new Error(`Renk bandı yok: ${id}`);
  return b;
};

/** Bantlardan değer. 4 bant: iki basamak, çarpan, tolerans. 5 bant: üç basamak. */
export function koddanDeger(kod: string[]): { r: number; tolerans: number } {
  const n = kod.length - 2;
  const sayi = kod.slice(0, n).reduce((s, id) => s * 10 + bantBul(id).basamak!, 0);
  return { r: +(sayi * 10 ** bantBul(kod[n]).us!).toPrecision(n), tolerans: bantBul(kod[n + 1]).tolerans! };
}

/** Değerden bantlar; o bant sayısıyla tam yazılamayan değer yuvarlanır. Aralık dışıysa null. */
export function degerdenKod(r: number, bant: 4 | 5, tolerans: number): string[] | null {
  if (!(r > 0) || !Number.isFinite(r)) return null;
  const n = bant - 2;
  let us = Math.floor(Math.log10(r) + 1e-12) - (n - 1);
  let sayi = Math.round(r / 10 ** us);
  if (sayi >= 10 ** n) { sayi = Math.round(sayi / 10); us++; }
  while (us < -2) return null;
  const carpan = BANTLAR.find((b) => b.us === us);
  const tol = BANTLAR.find((b) => b.tolerans === tolerans);
  if (!carpan || !tol) return null;
  return [...String(sayi).padStart(n, '0')].map((d) => BANTLAR[Number(d)].id).concat(carpan.id, tol.id);
}

// ---------- SMD kodu ----------
/** "472" → 4700, "1002" → 10000, "4R7" → 4,7, "R22" → 0,22, "000" → 0. Okunamazsa null. */
export function smdKod(kod: string): number | null {
  const k = kod.trim().toUpperCase();
  if (/^\d*R\d*$/.test(k) && k.length > 1) return Number(k.replace('R', '.'));
  if (/^\d{3,4}$/.test(k)) return Number(k.slice(0, -1)) * 10 ** Number(k.at(-1));
  return null;
}
export function smdYaz(r: number): string | null {
  if (r === 0) return '000';
  if (!(r > 0)) return null;
  if (r < 10) return r >= 1 ? `${Math.floor(+r.toFixed(1))}R${Math.round((+r.toFixed(1) % 1) * 10)}` : `R${String(Math.round(r * 100)).padStart(2, '0')}`;
  const tam = degerdenKod(r, 4, 5);
  if (!tam) return null;
  const v = koddanDeger(tam);
  if (Math.abs(v.r / r - 1) < 1e-9) return tam.slice(0, 3).map((id, i) => (i < 2 ? bantBul(id).basamak : bantBul(id).us)).join('');
  if (r < 100) return null; // üç basamaklı değer 100 Ω'un altında R'li yazılır; bu araç yapmıyor
  const bes = degerdenKod(r, 5, 1)!;
  return bes.slice(0, 4).map((id, i) => (i < 3 ? bantBul(id).basamak : bantBul(id).us)).join('');
}

// ---------- Sarmal kesikli film ----------
export interface Film { r: number; boy: number; adim: number; oluk: number; Rs: number }
/** Yüzey direnci Rs (Ω/kare), yarıçap, boy, sarmal adımı ve oluk genişliği (mm). */
export const KARBON: Film = { r: 0.85, boy: 4.8, adim: 0.8, oluk: 0.18, Rs: 130 };
export const METAL: Film = { r: 0.85, boy: 4.8, adim: 0.48, oluk: 0.12, Rs: 100 };

/** Kesiğin `oran`ı (0..1) açılmışken akım yolu: R = Rs·L/w (kesik bölge, sarmal şerit) + Rs·l/(2πr) (kesiksiz bölge). */
export function filmDirenc(f: Film, oran: number): { R: number; yol: number; tur: number; en: number } {
  const kesikBoy = f.boy * oran;
  const tur = kesikBoy / f.adim;
  const cevre = 2 * Math.PI * f.r;
  const turBoyu = Math.hypot(cevre, f.adim);
  const L = tur * turBoyu;
  const en = ((f.adim - f.oluk) * cevre) / turBoyu; // şeridin yola dik genişliği
  const kalan = f.boy - kesikBoy;
  return { R: f.Rs * (L / en + kalan / cevre), yol: L + kalan, tur, en: tur > 0 ? en : cevre };
}
/** Sıcaklık katsayısı (ppm/K) ile değişim, 25 °C'ye göre. */
export const tcrKayma = (ppm: number, T: number) => (ppm * 1e-6) * (T - 25);

// ---------- Telli güç direnci ----------
export const TELLI = { R: 10, tur: 40, yaricap: 2, boy: 16, anma: 5, isilDirenc: 40 };
const MU0 = 4e-7 * Math.PI;
/** Uzun bobin yaklaşımı L = μ0 N² A / l (henry). */
export const bobinL = (tur: number, rMm: number, boyMm: number) => (MU0 * tur * tur * Math.PI * (rMm * 1e-3) ** 2) / (boyMm * 1e-3);
export const empedans = (R: number, L: number, f: number) => Math.hypot(R, 2 * Math.PI * f * L);

/** Kızarmanın gözle görülmeye başladığı sıcaklık (Draper noktası), °C. */
export const DRAPER = 525;

// ---------- SMD lazer kesiği ----------
/** Kenardan d/W oranında ince kesik: direncin göreli artışı. ΔL = (4W/π) ln sec(πd/2W), ince kesik ve uzun şerit yaklaşımı. */
export const lazerArtisi = (dW: number, boyEn: number) => ((4 / Math.PI) * Math.log(1 / Math.cos((Math.PI * dW) / 2))) / boyEn;

// ---------- Potansiyometre ----------
/** Mil konumu (0..1) → toplam direncin silecek altında kalan oranı. Logaritmik iz: yarı yolda %10. */
export const potOran = (x: number, iz: 'lin' | 'log') => (iz === 'lin' ? x : (81 ** x - 1) / 80);
/** Orta bacaktaki gerilim; yük direnci verilirse alttaki kola paralel. */
export function bolucu(V: number, R1: number, R2: number, yuk = Infinity): number {
  const alt = Number.isFinite(yuk) ? paralel(R2, yuk) : R2;
  return R1 + alt > 0 ? (V * alt) / (R1 + alt) : 0;
}
export const paralel = (a: number, b: number) => (a + b > 0 ? (a * b) / (a + b) : 0);

// ---------- Termistörler ----------
export const NTC = { R25: 10000, B: 3950 };
/** Beta denklemi: R = R25 · exp[B(1/T − 1/298,15)] */
export const ntcDirenc = (C: number) => NTC.R25 * Math.exp(NTC.B * (1 / (C + 273.15) - 1 / 298.15));
/** PTC (baryum titanat): eşiğe kadar hemen hemen sabit, sonra birkaç derecede binlerce kat. Eğrinin biçimi temsili. */
export const PTC = { R25: 50, esik: 130 };
export const ptcDirenc = (C: number) => PTC.R25 * 10 ** (3.6 / (1 + Math.exp(-(C - PTC.esik) / 6)));

// ---------- Foto direnç ----------
export const LDR = { R10: 15000, gama: 0.7, karanlik: 1e6 };
/** R = R10 (lüks/10)^−γ, karanlık direnciyle sınırlı. */
export const ldrDirenc = (lux: number) => paralel(LDR.R10 * (lux / 10) ** -LDR.gama, LDR.karanlik);

// ---------- Varistör ----------
/** 275 V AC şebeke varistörü: 1 mA'de 430 V, 50 A'de 710 V. Bu iki noktadan geçen I = k V^α. */
export const MOV = { V1: 430, I1: 1e-3, V2: 710, I2: 50 };
export const movAlfa = Math.log(MOV.I2 / MOV.I1) / Math.log(MOV.V2 / MOV.V1);
export const movAkim = (V: number) => MOV.I1 * (V / MOV.V1) ** movAlfa;

// ---------- Güç ----------
/** ¼ W karbon film: 70 °C ortamda anma gücünde gövde 155 °C. Buradan ısıl direnç 340 K/W. */
export const CEYREK = { anma: 0.25, isilDirenc: 340, sinir: 155 };
export const govdeSicakligi = (P: number, ortam = 25) => ortam + CEYREK.isilDirenc * P;
