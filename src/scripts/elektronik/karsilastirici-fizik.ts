// KARŞILAŞTIRICI FİZİĞİ (v0.54.0). Saf hesap, testli (tests/karsilastirici.test.ts).
// Gerçek parça: Texas Instruments LM393 (SLCS005; iki karşılaştırıcı, açık kolektörlü çıkış; https://www.ti.com/product/LM393).
// Datasheet'ten (LM393, VCC = 5 V, 25 °C): giriş ofseti tipik 1–2 mV'a kadar (en çok 5 mV; sürüme göre), giriş kutuplama akımı tipik −25 nA (en çok −250 nA),
// ortak mod aralığı 0 … VCC − 1,5 V, çıkış düşük gerilimi tipik 110–150 mV (I_OL = 4 mA; en çok 400 mV), I_OL en az 6 mA (V_OL = 1,5 V),
// çıkış kaçak akımı tipik 0,1 nA (V_OH = 5 V; en çok 50 nA), cevap süresi tipik 1,3 µs (LM393; B sürümü 1 µs), toplam besleme akımı ≈ 0,6–0,8 mA.
// Cevap süresinin ölçüldüğü adım ve aşırı sürüş değerleri (100 mV, 5 mV) bu sayfada tipik değer olarak anılır: parçanın kendi grafiklerinden okunmadı.

export const ondalik = (x: number, n: number) => x.toFixed(n).replace('.', ',').replace('-', '−');

export const LM393 = {
  /** Çıkıştaki NPN transistörün doyumdaki eşdeğer direnci (Ω): 150 mV / 4 mA. Doyum gerilimini doğrusal alıyoruz (temsilî). */
  Ron: 0.15 / 0.004,
  /** I_OL'nin en az değeri (A). */
  IolMin: 6e-3,
  /** Cevap süresi (s), tipik. */
  tpd: 1.3e-6,
  /** Ortak mod aralığının üstü: VCC − 1,5 V. */
  ortakUst: (Vcc: number) => Vcc - 1.5,
};

export interface Kur {
  /** Besleme ve çekme direnci (pull-up) */
  Vcc: number; Rp: number;
  /** Referans gerilimi, bölücünün Thevenin eşdeğeri (Vref, Rth) */
  Vref: number; Rth: number;
  /** Çıkıştan + girişe geri besleme direnci (∞ → histerezis yok) */
  Rh: number;
}

/**
 * + giriş: Thevenin kaynağı (Vref, Rth) ile Rh üzerinden çıkışa bağlı. V₊ = a + b·Vo, a = Vref·Rh/(Rh+Rth), b = Rth/(Rh+Rth).
 * Çıkış yüksek (transistör kapalı): Vo = Vcc − Rp·(Vo − V₊)/Rh çözülür. Çıkış düşük: transistör Ron ile toprağa çeker.
 * Eşikler V₊'nın iki hâli: üst eşik çıkış yüksekken, alt eşik çıkış düşükken.
 */
export function esikler(k: Kur): { UT: number; LT: number; Voh: number; Vol: number; Vh: number; Isink: number } {
  const g = Number.isFinite(k.Rh) ? 1 / k.Rh : 0;
  const a = Number.isFinite(k.Rh) ? (k.Vref * k.Rh) / (k.Rh + k.Rth) : k.Vref, b = Number.isFinite(k.Rh) ? k.Rth / (k.Rh + k.Rth) : 0;
  const Voh = (k.Vcc + k.Rp * g * a) / (1 + k.Rp * g * (1 - b));
  const Vol = (k.Vcc / k.Rp + g * a) / (1 / LM393.Ron + 1 / k.Rp + g * (1 - b));
  const UT = a + b * Voh, LT = a + b * Vol;
  return { UT, LT, Voh, Vol, Vh: UT - LT, Isink: Vol / LM393.Ron };
}

/** İstenen histerezis genişliğinden Rh'ı bulur (sayısal, ikili arama). Vh = 0 → ∞. */
export function rhBul(Vh: number, k: Omit<Kur, 'Rh'>): number {
  if (Vh <= 1e-6) return Infinity;
  let lo = 1, hi = 1e12;
  for (let i = 0; i < 120; i++) {
    const m = Math.sqrt(lo * hi);
    if (esikler({ ...k, Rh: m }).Vh > Vh) lo = m; else hi = m; // Rh büyüdükçe Vh küçülür
  }
  return Math.sqrt(lo * hi);
}

/** Tohumlu rastgele (mulberry32): gürültü her çizimde aynı. */
export function rastgele(tohum: number) {
  let t = tohum >>> 0;
  return () => { t = (t + 0x6d2b79f5) >>> 0; let x = Math.imul(t ^ (t >>> 15), 1 | t); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}

/** Yaklaşık normal dağılım: on iki düzgünün toplamı − 6, birim standart sapma. */
export function normal(r: () => number): number { let s = 0; for (let i = 0; i < 12; i++) s += r(); return s - 6; }

export interface Sonuc { t: number[]; vin: number[]; durum: boolean[]; gecis: number; }
/**
 * Giriş (− uçta) eşiklerden geçerken çıkışın durumu. Giriş > üst eşik → çıkış düşük; giriş < alt eşik → çıkış yüksek;
 * arada kalırsa eski durum sürer (bellek). `durum[i]` true = çıkış yüksek.
 */
export function esikGecisi(vin: number[], UT: number, LT: number, ilk = true): { durum: boolean[]; gecis: number } {
  let d = ilk, g = 0;
  const durum = vin.map((v) => {
    const y = v > UT ? false : v < LT ? true : d;
    if (y !== d) g++;
    d = y;
    return y;
  });
  return { durum, gecis: g };
}

export interface GirisAyar { N: number; sure: number; Vbas: number; Vson: number; gurultu: number; tohum?: number }
/** Yavaş bir rampa artı gürültü (tepe değeri `gurultu`'nun üç katı değil: standart sapma `gurultu`). */
export function rampaGurultu(a: GirisAyar): { t: number[]; v: number[] } {
  const r = rastgele(a.tohum ?? 7), t: number[] = [], v: number[] = [];
  for (let i = 0; i < a.N; i++) { const u = i / (a.N - 1); t.push(u * a.sure); v.push(a.Vbas + (a.Vson - a.Vbas) * u + a.gurultu * normal(r)); }
  return { t, v };
}

/** Çıkış yükselme zamanı (10 %–90 %): açık kolektörde çıkışı yalnız çekme direnci yükseltir, τ = Rp·CL, t = 2,2 τ. */
export const yukselme = (Rp: number, CL: number) => 2.2 * Rp * CL;
/** Çekme direnci seçiminin iki sınırı: üstten çıkış akımı I_OL'yi aşmasın, alttan yükselme süresi. */
export const enKucukRp = (Vcc: number) => (Vcc - LM393.Ron * LM393.IolMin) / LM393.IolMin;

export const volt = (v: number) => `${ondalik(v, Math.abs(v) < 0.1 ? 3 : 2)} V`;
export const mV = (v: number) => `${ondalik(v * 1e3, Math.abs(v) < 0.01 ? 1 : 0)} mV`;
