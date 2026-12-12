// Sayısal türev ve integral. Sembolik (formülle) türev yok; burada değerler noktadan noktaya
// hesaplanır. Fonksiyon çizici, teğet doğrusu ve Riemann toplamları bunları kullanır.

type F = (x: number) => number;

/**
 * Türev, merkezi farkla (5 nokta):
 *   f'(x) ≈ [−f(x+2h) + 8f(x+h) − 8f(x−h) + f(x−2h)] / (12h)
 * Hatası h⁴ mertebesinde. h çok küçük olursa bilgisayarın yuvarlama hatası büyür; çok büyük
 * olursa formülün kendi hatası. Arada iyi bir değer: h ≈ 10⁻³ · max(1, |x|).
 */
export function turev(f: F, x: number, h = 1e-3 * Math.max(1, Math.abs(x))): number {
  return (-f(x + 2 * h) + 8 * f(x + h) - 8 * f(x - h) + f(x - 2 * h)) / (12 * h);
}

/** İkinci türev (5 nokta): [−f(x+2h) + 16f(x+h) − 30f(x) + 16f(x−h) − f(x−2h)] / (12h²) */
export function ikinciTurev(f: F, x: number, h = 1e-2 * Math.max(1, Math.abs(x))): number {
  return (-f(x + 2 * h) + 16 * f(x + h) - 30 * f(x) + 16 * f(x - h) - f(x - 2 * h)) / (12 * h * h);
}

/** Çok değişkenli f'nin p noktasında i'inci değişkene göre kısmi türevi. */
export function kismiTurev(f: (p: number[]) => number, p: number[], i: number, h = 1e-4 * Math.max(1, Math.abs(p[i]))): number {
  const art = [...p];
  const azal = [...p];
  art[i] += h;
  azal[i] -= h;
  return (f(art) - f(azal)) / (2 * h);
}

/** Gradyan: bütün kısmi türevlerden oluşan vektör ∇f = (∂f/∂x₁, ∂f/∂x₂, ...). */
export const gradyan = (f: (p: number[]) => number, p: number[]) => p.map((_, i) => kismiTurev(f, p, i));

/**
 * Riemann toplamı: [a, b] aralığını n dikdörtgene böl, yükseklikleri sol uçtan, sağ uçtan
 * ya da ortadan al, alanları topla. n büyüdükçe integrale yaklaşır.
 */
export function riemann(f: F, a: number, b: number, n: number, yer: 'sol' | 'sag' | 'orta' = 'orta'): number {
  const dx = (b - a) / n;
  const kayma = yer === 'sol' ? 0 : yer === 'sag' ? 1 : 0.5;
  let t = 0;
  for (let i = 0; i < n; i++) t += f(a + (i + kayma) * dx);
  return t * dx;
}

/**
 * Simpson kuralı: her iki aralıkta fonksiyonu bir parabolle değiştirip altındaki alanı alır.
 *   ∫ ≈ (dx/3) [f₀ + 4f₁ + 2f₂ + 4f₃ + … + fₙ]   (n çift)
 */
export function simpson(f: F, a: number, b: number, n = 1000): number {
  if (n % 2) n++;
  const dx = (b - a) / n;
  let t = f(a) + f(b);
  for (let i = 1; i < n; i++) t += (i % 2 ? 4 : 2) * f(a + i * dx);
  return (t * dx) / 3;
}

/**
 * Uyarlamalı Simpson: fonksiyonun hızlı değiştiği yerde aralığı kendiliğinden daha çok böler.
 * tolerans: istenen mutlak hata. Varsayılan çözücü budur.
 */
export function integral(f: F, a: number, b: number, tolerans = 1e-10, derinlik = 50): number {
  if (a === b) return 0;
  if (a > b) return -integral(f, b, a, tolerans, derinlik);
  const parca = (a: number, b: number, fa: number, fm: number, fb: number) => ((b - a) / 6) * (fa + 4 * fm + fb);
  const yinele = (a: number, b: number, fa: number, fm: number, fb: number, butun: number, tol: number, d: number): number => {
    const m = (a + b) / 2;
    const lm = (a + m) / 2;
    const rm = (m + b) / 2;
    const flm = f(lm);
    const frm = f(rm);
    const sol = parca(a, m, fa, flm, fm);
    const sag = parca(m, b, fm, frm, fb);
    const fark = sol + sag - butun;
    if (d <= 0 || Math.abs(fark) <= 15 * tol) return sol + sag + fark / 15; // Richardson düzeltmesi
    return yinele(a, m, fa, flm, fm, sol, tol / 2, d - 1) + yinele(m, b, fm, frm, fb, sag, tol / 2, d - 1);
  };
  const fa = f(a);
  const fb = f(b);
  const fm = f((a + b) / 2);
  return yinele(a, b, fa, fm, fb, parca(a, b, fa, fm, fb), tolerans, derinlik);
}
