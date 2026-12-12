// Sayı ve birim biçimleyici. Simülasyon çıktıları hep aynı görünsün diye.

const ONEKLER: [number, string][] = [
  [1e9, 'G'],
  [1e6, 'M'],
  [1e3, 'k'],
  [1, ''],
  [1e-3, 'm'],
  [1e-6, 'µ'],
  [1e-9, 'n'],
  [1e-12, 'p'],
];

/** Sabit basamakla sayı: sayiYaz(2.0063, 3) → "2.006". Eksi işareti gerçek eksi (−). */
export function sayiYaz(x: number, basamak = 2): string {
  if (!Number.isFinite(x)) return Number.isNaN(x) ? '—' : x > 0 ? '∞' : '−∞';
  const s = x.toFixed(basamak);
  return s.startsWith('-') ? '−' + s.slice(1) : s;
}

/**
 * SI önekli değer: birimYaz(0.0042, 'A') → "4.20 mA", birimYaz(15300, 'Hz') → "15.3 kHz".
 * anlamli: gösterilecek anlamlı basamak sayısı.
 * Önek almayan birimler için (°, %, s'nin dakika/saat hali gibi) sayiYaz kullan.
 */
export function birimYaz(x: number, birim: string, anlamli = 3): string {
  if (x === 0 || !Number.isFinite(x)) return `${sayiYaz(x, 0)} ${birim}`;
  const mutlak = Math.abs(x);
  const [carpan, onek] = ONEKLER.find(([c]) => mutlak >= c) ?? ONEKLER[ONEKLER.length - 1];
  const deger = x / carpan;
  const tamBasamak = Math.floor(Math.log10(Math.abs(deger))) + 1;
  return `${sayiYaz(deger, Math.max(0, anlamli - tamBasamak))} ${onek}${birim}`;
}

/** Radyandan dereceye, yazıya: aciYaz(Math.PI / 3) → "60.0°" */
export const aciYaz = (radyan: number, basamak = 1) => sayiYaz((radyan * 180) / Math.PI, basamak) + '°';

/** Yüzde fark: yuzdeYaz(0.0042) → "%0.42" (Türkçede % sayının önüne gelir). */
export const yuzdeYaz = (oran: number, basamak = 2) => '%' + sayiYaz(oran * 100, basamak);
