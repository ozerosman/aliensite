// MEMS barometre hesabı: standart atmosfer (iki yönlü), silisyum zar sehimi ve basınç gürültüsü ortalaması.
// Saf SI birimleri (m, Pa); DOM ve Three.js yok.

export const BAROMETRE = {
  /** Standart deniz düzeyi basıncı (Pa). */
  p0: 101325,
  /** ISA troposfer sıcaklık/yükseklik katsayısı L/T₀ (1/m). */
  sicaklikOrani: 2.25577e-5,
  /** ISA troposfer basınç üssü gM/(RL) (birimsiz). */
  us: 5.25588,
  /** Silisyum daire zarın yarıçapı (m) — kabul. */
  zarYaricapi: 0.5e-3,
  /** Silisyum daire zarın kalınlığı (m) — kabul. */
  zarKalinligi: 20e-6,
  /** Silisyumun Young modülü E (Pa) — kabul. */
  eModulu: 170e9,
  /** Silisyumun Poisson oranı ν (birimsiz) — kabul. */
  poisson: 0.28,
  /** Tipik basınç gürültüsü etkin değeri (Pa) — kabul. */
  gurultuRms: 1,
} as const;

/** Box-Muller ile standart normal N(0, 1) örnek; dışarıdan verilen tekdüze [0, 1) rng kullanır. */
function gauss(rng: () => number): number {
  const u1 = Math.max(rng(), 1e-12);
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

/** Standart atmosferde yükseklikten (m) basınç (Pa): P = P₀·(1 − 2,25577e-5·h)^5,25588. */
export function basinc(h: number, p0: number = BAROMETRE.p0): number {
  const taban = 1 - BAROMETRE.sicaklikOrani * h;
  if (taban <= 0) return 0;
  return p0 * Math.pow(taban, BAROMETRE.us);
}

/** Standart atmosferde basınçtan (Pa) yükseklik (m). */
export function yukseklik(p: number, p0: number = BAROMETRE.p0): number {
  if (!(p > 0) || !(p0 > 0)) return NaN;
  return (1 - Math.pow(p / p0, 1 / BAROMETRE.us)) / BAROMETRE.sicaklikOrani;
}

/** Altı boşluk, kenarından sıkıştırılmış dairesel zarın orta sehimi w = 3(1−ν²)Pa⁴ / (16Et³) (m). */
export function zarSehimi(
  p: number,
  yaricap: number = BAROMETRE.zarYaricapi,
  kalinlik: number = BAROMETRE.zarKalinligi,
  eModulu: number = BAROMETRE.eModulu,
  poisson: number = BAROMETRE.poisson,
): number {
  return (3 * (1 - poisson * poisson) * p * Math.pow(yaricap, 4)) / (16 * eModulu * Math.pow(kalinlik, 3));
}

/** Yükseklikteki basınç değişim hızı dP/dh (Pa/m, negatiftir). */
export function basincEgimi(h = 0, p0: number = BAROMETRE.p0): number {
  const taban = 1 - BAROMETRE.sicaklikOrani * h;
  if (taban <= 0) return 0;
  return -p0 * BAROMETRE.us * BAROMETRE.sicaklikOrani * Math.pow(taban, BAROMETRE.us - 1);
}

/** Basınç gürültüsünün (Pa rms) n ölçüm ortalaması sonrası yükseklik karşılığı (m rms). */
export function yukseklikGurultusu(
  basincRms: number = BAROMETRE.gurultuRms,
  n = 1,
  h = 0,
  p0: number = BAROMETRE.p0,
): number {
  const egim = Math.abs(basincEgimi(h, p0));
  if (!(egim > 0) || !(n > 0)) return NaN;
  return basincRms / (egim * Math.sqrt(n));
}

/** Basınca dış rng ile Gauss gürültüsü ekler (Pa). */
export function gurultuluBasinc(p: number, rng: () => number, rms: number = BAROMETRE.gurultuRms): number {
  return p + rms * gauss(rng);
}

/** n bağımsız gürültülü basınç ölçümünün ortalaması (Pa); gürültü √n kat azalır. */
export function ortalamaOlcum(p: number, n: number, rng: () => number, rms: number = BAROMETRE.gurultuRms): number {
  const adet = Math.max(1, Math.round(n));
  let toplam = 0;
  for (let i = 0; i < adet; i++) {
    toplam += gurultuluBasinc(p, rng, rms);
  }
  return toplam / adet;
}
