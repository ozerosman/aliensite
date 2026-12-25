// POISSON (v0.24.0), saf hesap: ∇²V = −ρ/ε₀ bir ızgarada. Kesit iki boyutlu; her şey sayfaya dik yönde sonsuz uzun sayılır.
// Kural: her nokta, dört komşusunun ortalaması + kaynağın dörtte biri. Kaynak s = ρh²/ε₀, volt.
// Testler: tests/poisson.test.ts
export interface Izgara { nx: number; ny: number; V: Float64Array; /** 1: değeri iletkenle sabit */ sabit: Uint8Array; s: Float64Array }
export const izgaraYap = (nx: number, ny: number): Izgara => {
  const z: Izgara = { nx, ny, V: new Float64Array(nx * ny), sabit: new Uint8Array(nx * ny), s: new Float64Array(nx * ny) };
  for (let i = 0; i < nx; i++) z.sabit[i] = z.sabit[i + nx * (ny - 1)] = 1;
  for (let j = 0; j < ny; j++) z.sabit[nx * j] = z.sabit[nx * j + nx - 1] = 1;
  return z;
};
const ort = (z: Izgara, k: number) => (z.V[k - 1] + z.V[k + 1] + z.V[k - z.nx] + z.V[k + z.nx] + z.s[k]) / 4;
/** Bir tarama. omega = 1: ortalamaya eşitle. 1 < omega < 2: ortalamayı bile bile aş (SOR). Dönüş: taramadan önceki en büyük uyuşmazlık. */
export function tara(z: Izgara, omega = 1): number {
  let en = 0;
  for (let j = 1; j < z.ny - 1; j++) for (let k = z.nx * j + 1; k < z.nx * j + z.nx - 1; k++) {
    if (z.sabit[k]) continue;
    const d = ort(z, k) - z.V[k]; if (Math.abs(d) > en) en = Math.abs(d);
    z.V[k] += omega * d;
  }
  return en;
}
export function coz(z: Izgara, tol = 1e-7, omega = 1.9, enCok = 20000): number { let n = 0; while (n < enCok && tara(z, omega) > tol) n++; return n; }
export const sifirla = (z: Izgara) => { for (let k = 0; k < z.V.length; k++) if (!z.sabit[k]) z.V[k] = 0; };
/** Bu ızgara için en hızlı ω (kare olmayan kutuda yaklaşık). */
export const enIyiOmega = (nx: number, ny: number) => { const r = (Math.cos(Math.PI / (nx - 1)) + Math.cos(Math.PI / (ny - 1))) / 2; return 2 / (1 + Math.sqrt(1 - r * r)); };
/** E = −∇V, ızgara aralığı başına volt. */
export function alanE(z: Izgara, i: number, j: number): [number, number] {
  const k = i + z.nx * j, x0 = i > 0 ? k - 1 : k, x1 = i < z.nx - 1 ? k + 1 : k, y0 = j > 0 ? k - z.nx : k, y1 = j < z.ny - 1 ? k + z.nx : k;
  return [-(z.V[x1] - z.V[x0]) / (x1 - x0), -(z.V[y1] - z.V[y0]) / ((y1 - y0) / z.nx)];
}
/** Rastgele yürüyüş: her adımda dört komşudan birine; iletkene varınca durur. Dönüş: iletkenin V'si + yolda toplanan kaynak. Çok yürüyüşün ortalaması V'dir. */
export function yuru(z: Izgara, i: number, j: number, rast: () => number, yol?: number[]): number {
  let k = i + z.nx * j, t = 0;
  yol?.push(k);
  while (!z.sabit[k]) { t += z.s[k] / 4; const r = (rast() * 4) | 0; k += r === 0 ? 1 : r === 1 ? -1 : r === 2 ? z.nx : -z.nx; yol?.push(k); }
  return t + z.V[k];
}

// ---------- Boyama ve hazır düzenekler. j = 0 alt kenar. ----------
export type Firca = 'arti' | 'eksi' | 'toprak' | 'yukArti' | 'yukEksi' | 'sil';
export const YUK = 1.2;
export function boya(z: Izgara, i: number, j: number, f: Firca) {
  const yuk = f === 'yukArti' || f === 'yukEksi', b = yuk ? 0 : 1;
  for (let y = j - b; y <= j + b; y++) for (let x = i - b; x <= i + b; x++) {
    if (x < 1 || y < 1 || x > z.nx - 2 || y > z.ny - 2) continue;
    const k = x + z.nx * y;
    if (yuk) { if (!z.sabit[k]) z.s[k] = f === 'yukArti' ? YUK : -YUK; continue; }
    z.s[k] = 0; z.sabit[k] = f === 'sil' ? 0 : 1;
    if (f !== 'sil') z.V[k] = f === 'arti' ? 1 : f === 'eksi' ? -1 : 0;
  }
}
const doldur = (z: Izgara, x0: number, x1: number, y0: number, y1: number, v: number) => { for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { z.V[i + z.nx * j] = v; z.sabit[i + z.nx * j] = 1; } };
export interface Duzenek { id: string; ad: string; cumle: string; kur(z: Izgara): void }
export const DUZENEKLER: Duzenek[] = [
  { id: 'plaka', ad: 'Paralel plakalar', cumle: 'Aradaki eğim düzgün, yani alan sabit. Kenarlarda alan dışarı taşıyor; diskin sayfasındaki sonsuz düzlem burada bozuluyor.', kur(z) { const c = z.nx >> 1, m = z.ny >> 1; doldur(z, c - 26, c + 26, m + 9, m + 10, 1); doldur(z, c - 26, c + 26, m - 10, m - 9, -1); } },
  { id: 'paratoner', ad: 'Bulut ve paratoner', cumle: 'Yer 0 volt, bulut 1 volt. Eş potansiyel çizgileri sivri uçta sıkışıyor, alan en çok orada büyüyor. Yan kenarlara uzaktaki düzgün alanın değerini verdim.', kur(z) { const c = z.nx >> 1; doldur(z, 1, z.nx - 2, z.ny - 6, z.ny - 1, 1); doldur(z, c, c, 1, 26, 0); for (let j = 0; j < z.ny - 6; j++) z.V[z.nx * j] = z.V[z.nx * j + z.nx - 1] = j / (z.ny - 6); } }, // yan kenarlar: uzaktaki düzgün alan
  { id: 'kutu', ad: 'Üst kenarı 1 volt kutu', cumle: 'Üst köşelerde değer 1’den 0’a atlıyor. Fourier serisiyle elle çözülen klasik problem bu.', kur(z) { doldur(z, 1, z.nx - 2, z.ny - 1, z.ny - 1, 1); } },
  { id: 'kafes', ad: 'Delikli kafes', cumle: 'Ortadaki halka topraklanmış çubuklardan. Çubukların arasında boşluk var ama potansiyel içeri pek giremiyor.', kur(z) { doldur(z, 6, 8, 14, z.ny - 15, 1); doldur(z, z.nx - 9, z.nx - 7, 14, z.ny - 15, 1); const c = z.nx >> 1, m = z.ny >> 1; for (let n = 0; n < 16; n++) { const t = (2 * Math.PI * n) / 16, x = Math.round(c + 17 * Math.cos(t)), y = Math.round(m + 17 * Math.sin(t)); doldur(z, x, x + 1, y, y + 1, 0); } } },
  { id: 'dipol', ad: 'Artı ve eksi yük', cumle: 'İletken yok, iki yük var. Yükün olduğu yerde değer komşularının ortalamasından farklı kalıyor; Laplace ile Poisson arasındaki fark bu.', kur(z) { const m = z.ny >> 1, c = z.nx >> 1; for (const [dx, q] of [[-14, YUK], [14, -YUK]]) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) z.s[c + dx + a + z.nx * (m + b)] = q / 1.6; } },
  { id: 'bos', ad: 'Boş kutu (sen çiz)', cumle: 'Fırça seç, haritaya çiz.', kur() {} },
];
export function duzenekKur(id: string, nx: number, ny: number): Izgara { const z = izgaraYap(nx, ny); DUZENEKLER.find((d) => d.id === id)!.kur(z); return z; }
