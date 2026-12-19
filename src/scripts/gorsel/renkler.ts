// RENK SÖZLÜĞÜ (v0.11 · Görsel dil). Matematik nesneleri her araçta, formülde ve sahnede aynı
// renkte olur. CSS karşılığı global.css'teki --r-* değişkenleri ve .r-* sınıfları.
//
// Sabit üçlü (x̂ ŷ ẑ, matrisin 1. 2. 3. sütunu) paletten bağımsız. Sarı eksene verilmez:
// sarı (paletin ana vurgusu) "sonuç" rengi. Geri kalanlar paletten gelir.

export const SOZLUK_ADLARI = ['x', 'y', 'z', 'sonuc', 'secili', 'gradyan', 'rotasyonel', 'aki', 'sinir', 'kisit'] as const;
export type SozlukAdi = (typeof SOZLUK_ADLARI)[number];

/** Sözlükteki her rengin ne için olduğu (docs/gorsel-dil.md ile aynı). */
export const SOZLUK_ANLAM: Record<SozlukAdi, string> = {
  x: 'x̂, i, matrisin 1. sütunu',
  y: 'ŷ, j, matrisin 2. sütunu',
  z: 'ẑ, k, matrisin 3. sütunu',
  sonuc: 'sonuç, cevap kutusu, hacim, determinant',
  secili: 'seçili ya da üstüne gelinen nesne',
  gradyan: 'gradyan',
  rotasyonel: 'rotasyonel, dolaşım',
  aki: 'akı, diverjans, yüzeyden geçen',
  sinir: 'sınır eğrisi ∂S',
  kisit: 'kısıt (Lagrange)',
};

/** Paletten bağımsız renkler. CSS'teki değerlerle aynı olmalı (testi var). */
export const SABIT_RENKLER = {
  x: '#ff7a6b',
  y: '#6bd98c',
  z: '#5aa9ff',
  gradyan: '#ffa24a',
  kisit: '#a98bff',
} as const;

/** Eksen sırası: 0 → x, 1 → y, 2 → z (matris sütunları da bu sırayla). */
export const EKSENLER = ['x', 'y', 'z'] as const;

/** O anki dünyanın paletine göre sözlük rengini okur. Tarayıcıda çağrılır. */
export function sozlukRengi(ad: SozlukAdi, el: Element = document.documentElement): string {
  const v = getComputedStyle(el).getPropertyValue(`--r-${ad}`).trim();
  return v || (SABIT_RENKLER as Record<string, string>)[ad] || '#ffffff';
}

/** Bütün sözlük, o anki palete göre. */
export function sozlukRenkleri(el: Element = document.documentElement): Record<SozlukAdi, string> {
  return Object.fromEntries(SOZLUK_ADLARI.map((a) => [a, sozlukRengi(a, el)])) as Record<SozlukAdi, string>;
}

/** İki rengi karıştırır (#rrggbb). t = 0 → a, t = 1 → b. Isı ölçekleri ve yükseklik renkleri için. */
export function karistir(a: string, b: string, t: number): string {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  const u = Math.max(0, Math.min(1, t));
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * u).toString(16).padStart(2, '0')).join('');
}

/** Birkaç duraklı ölçekte t'deki renk (0..1). */
export function olcekRengi(duraklar: string[], t: number): string {
  if (duraklar.length === 1) return duraklar[0];
  const u = Math.max(0, Math.min(1, t)) * (duraklar.length - 1);
  const i = Math.min(Math.floor(u), duraklar.length - 2);
  return karistir(duraklar[i], duraklar[i + 1], u - i);
}
