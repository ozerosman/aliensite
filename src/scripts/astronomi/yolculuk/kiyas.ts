// BASINCI TANIDIK BİR ŞEYLE KARŞILAŞTIR. "Bir insan ne yaşardı" yok; yalnız tanıdık bir yükün
// 1 cm² üstüne bindirdiği basınçla kıyas var. Birim ağırlıklar:
//   deniz seviyesi: 101 325 Pa (standart atmosfer), deniz suyu: 1025 kg/m³,
//   kamyon: 40 t (yasal en yüksek yüklü ağırlık sınırı civarı), Eyfel Kulesi: 1,01·10⁷ kg (demir yapı, yaklaşık).
const G0 = 9.80665;
export const ATM = 101325;
export const EYFEL_KG = 1.01e7;
export const KAMYON_KG = 4e4;
export const DENIZ_YOGUNLUK = 1025;

/** Türkçe yazım: ondalık virgül, binlik boşluk. */
export function sayiTr(x: number, anlamli = 3): string {
  if (x === 0) return '0';
  const m = Math.abs(x);
  if (m >= 1e7 || m < 1e-3) {
    const [a, b] = x.toExponential(anlamli - 1).split('e');
    return `${a.replace('.', ',')}·10${[...String(Number(b))].map((ch) => '⁰¹²³⁴⁵⁶⁷⁸⁹⁻'['0123456789-'.indexOf(ch)] ?? ch).join('')}`;
  }
  const d = Math.max(0, anlamli - 1 - Math.floor(Math.log10(m)));
  const s = x.toFixed(Math.min(d, 6));
  const [tam, kes] = s.split('.');
  const bol = tam.replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');
  return kes ? `${bol},${kes}` : bol;
}

/** 1 cm² üzerine binen kuvvet (N). */
export const cm2Kuvvet = (P: number) => P * 1e-4;
export const eyfelKati = (P: number) => cm2Kuvvet(P) / (EYFEL_KG * G0);
export const kamyonKati = (P: number) => cm2Kuvvet(P) / (KAMYON_KG * G0);
/** Aynı basıncı yapan deniz suyu sütunu (m). */
export const denizDerinligi = (P: number) => P / (DENIZ_YOGUNLUK * G0);

export interface Kiyas { basamak: 'atmosfer' | 'okyanus' | 'kamyon' | 'eyfel'; metin: string; deger: number }

export function basincKiyasi(P: number): Kiyas {
  if (P < 3e5) {
    const n = P / ATM;
    return { basamak: 'atmosfer', deger: n, metin: `${sayiTr(n)} × deniz seviyesi basıncı (1 cm² üstünde ${sayiTr(n * 1.033)} kg)` };
  }
  if (P < 2e8) {
    const m = denizDerinligi(P);
    return { basamak: 'okyanus', deger: m, metin: `${sayiTr(m)} m derinlikteki deniz suyunun basıncı` };
  }
  if (P < 5e9) {
    const n = kamyonKati(P);
    return { basamak: 'kamyon', deger: n, metin: `1 cm² üstünde ${sayiTr(n)} yüklü kamyon (40 ton)` };
  }
  const n = eyfelKati(P);
  return { basamak: 'eyfel', deger: n, metin: `1 cm² üstünde Eyfel Kulesi'nin ${sayiTr(n)} katı ağırlık` };
}
