// Taylor katsayıları: f(a + t) = c₀ + c₁t + c₂t² + … + cₙtⁿ,  cₖ = f⁽ᵏ⁾(a) / k!
//
// Katsayıları türevi n kez alıp yerine koyarak değil, ifadeyi doğrudan "kesik seriler" üstünde
// hesaplayarak buluyoruz. x yerine [a, 1, 0, 0, …] serisini koyuyoruz (x = a + t), sonra her işlemi
// serilerle yapıyoruz: toplama terim terim, çarpma Cauchy çarpımı, exp, ln, sin… için de türevlerinin
// sağladığı denklemden çıkan birer yineleme (aşağıda). Sonuçta elde kalan seri tam olarak Taylor
// açılımı. Neden böyle: türevi 20 kez sembolik almak bazı fonksiyonlarda formülü binlerce terime
// şişiriyor, sayısal türev ise 5–6. mertebeden sonra yuvarlama hatasında boğuluyor. Seri hesabı
// her mertebeyi aynı tam kurallarla, n² işlemde veriyor.
//
// Bonus: sin(x)/x gibi 0/0 noktalarında pay ve paydanın baştaki sıfırları birbirini götürüyor
// (L'Hôpital kuralının seri hali), Taylor serisi orada da çıkıyor.
import type { Dugum } from './agac.ts';
import { SABITLER, FONKSIYONLAR } from './fonksiyonlar.ts';

export type Seri = number[];

/** Seri hesabı bu fonksiyonu bilmiyor (Γ, agm…). */
export class SeriYok extends Error {
  constructor(ad: string) {
    super(`'${ad}' için seri hesabı yok.`);
    this.name = 'SeriYok';
  }
}

const sabit = (v: number, m: number): Seri => [v, ...Array(m - 1).fill(0)];
const topla = (a: Seri, b: Seri, k = 1) => a.map((x, i) => x + k * b[i]);
const olcek = (a: Seri, k: number) => a.map((x) => k * x);

/** Cauchy çarpımı: (ab)ₖ = Σ aⱼ bₖ₋ⱼ */
function carp(a: Seri, b: Seri): Seri {
  const m = a.length;
  const r = Array(m).fill(0);
  for (let k = 0; k < m; k++) {
    let t = 0;
    for (let j = 0; j <= k; j++) t += a[j] * b[k - j];
    r[k] = t;
  }
  return r;
}

/** Baştaki (sayısal olarak) sıfır katsayıların sayısı. */
function sifirSay(a: Seri): number {
  const olc = Math.max(...a.map(Math.abs));
  if (!(olc > 0)) return a.length;
  let z = 0;
  while (z < a.length && Math.abs(a[z]) <= 1e-13 * olc) z++;
  return z;
}

/**
 * Bölme: a = q·b → qₖ = (aₖ − Σⱼ₌₀ᵏ⁻¹ qⱼ bₖ₋ⱼ) / b₀.
 * b₀ = 0 ise pay ve payda tᶻ ile sadeleşir (a'nın da ilk z katsayısı sıfırsa); değilse kutup var.
 * Sadeleşince serinin sonundan z terim kaybolur (NaN olur); bu yüzden hesap fazladan terimle yapılıyor.
 */
function bol(a: Seri, b: Seri): Seri {
  const m = a.length;
  let z = 0;
  if (b[0] === 0 || Math.abs(b[0]) <= 1e-13 * Math.max(...b.map(Math.abs))) {
    z = sifirSay(b);
    if (z >= m) return Array(m).fill(NaN);
    if (sifirSay(a) < z) return Array(m).fill(a[0] === 0 && b[0] === 0 ? NaN : a[0] / b[0]);
  }
  const A = a.slice(z);
  const B = b.slice(z);
  const q = Array(m).fill(NaN);
  for (let k = 0; k < m - z; k++) {
    let t = A[k];
    for (let j = 0; j < k; j++) t -= q[j] * B[k - j];
    q[k] = t / B[0];
  }
  return q;
}

/** Türev ve integral (katsayı kaydırma): u' ve ∫u. */
const turev = (a: Seri): Seri => [...a.slice(1).map((x, i) => (i + 1) * x), 0];
const integral = (a: Seri, c0: number): Seri => [c0, ...a.slice(0, -1).map((x, i) => x / (i + 1))];

/** exp: w = eᵘ ⇒ w' = u' w ⇒ k wₖ = Σⱼ₌₁ᵏ j uⱼ wₖ₋ⱼ */
function exp(u: Seri): Seri {
  const m = u.length;
  const w = Array(m).fill(0);
  w[0] = Math.exp(u[0]);
  for (let k = 1; k < m; k++) {
    let t = 0;
    for (let j = 1; j <= k; j++) t += j * u[j] * w[k - j];
    w[k] = t / k;
  }
  return w;
}

/** ln: w = ln u ⇒ u w' = u' ⇒ wₖ = (uₖ − (1/k) Σⱼ₌₁ᵏ⁻¹ j wⱼ uₖ₋ⱼ) / u₀ */
function ln(u: Seri): Seri {
  const m = u.length;
  const w = Array(m).fill(0);
  w[0] = Math.log(u[0]);
  for (let k = 1; k < m; k++) {
    let t = 0;
    for (let j = 1; j < k; j++) t += j * w[j] * u[k - j];
    w[k] = (u[k] - t / k) / u[0];
  }
  return w;
}

/** sin ve cos birlikte: s' = u' c, c' = −u' s. hiperbolik: s' = u' c, c' = u' s. */
function sinCos(u: Seri, hiperbolik = false): [Seri, Seri] {
  const m = u.length;
  const s = Array(m).fill(0);
  const c = Array(m).fill(0);
  s[0] = hiperbolik ? Math.sinh(u[0]) : Math.sin(u[0]);
  c[0] = hiperbolik ? Math.cosh(u[0]) : Math.cos(u[0]);
  const isaret = hiperbolik ? 1 : -1;
  for (let k = 1; k < m; k++) {
    let ts = 0;
    let tc = 0;
    for (let j = 1; j <= k; j++) {
      ts += j * u[j] * c[k - j];
      tc += j * u[j] * s[k - j];
    }
    s[k] = ts / k;
    c[k] = (isaret * tc) / k;
  }
  return [s, c];
}

/**
 * Sabit kuvvet: w = uʳ ⇒ u w' = r u' w ⇒ wₖ = (1/(k u₀)) Σⱼ₌₁ᵏ (r j − (k − j)) uⱼ wₖ₋ⱼ.
 * u₀ = 0 ise sadece r doğal sayıyken (çarparak) olur; √x gibi kuvvetler 0'da analitik değil.
 */
function kuvvet(u: Seri, r: number): Seri {
  const m = u.length;
  if (Number.isInteger(r) && r >= 0 && r <= 64) {
    let w = sabit(1, m);
    let t = u;
    for (let i = r; i > 0; i >>= 1) {
      if (i & 1) w = carp(w, t);
      t = carp(t, t);
    }
    return w;
  }
  if (Number.isInteger(r) && r < 0) return bol(sabit(1, m), kuvvet(u, -r));
  if (u[0] === 0) return Array(m).fill(NaN);
  const w = Array(m).fill(0);
  w[0] = u[0] ** r;
  for (let k = 1; k < m; k++) {
    let t = 0;
    for (let j = 1; j <= k; j++) t += (r * j - (k - j)) * u[j] * w[k - j];
    w[k] = t / (k * u[0]);
  }
  return w;
}

/** Türevi bilinen fonksiyon: w = w₀ + ∫ g(u) u' (ters trigonometrik ve ters hiperbolikler). */
const turevden = (w0: number, u: Seri, g: Seri) => integral(carp(g, turev(u)), w0);

function cagir(ad: string, a: Seri[]): Seri {
  const [u] = a;
  const m = u.length;
  const bir = sabit(1, m);
  const kare = carp(u, u);
  switch (ad) {
    case 'sin':
      return sinCos(u)[0];
    case 'cos':
      return sinCos(u)[1];
    case 'tan': {
      const [s, c] = sinCos(u);
      return bol(s, c);
    }
    case 'cot': {
      const [s, c] = sinCos(u);
      return bol(c, s);
    }
    case 'sec':
      return bol(bir, sinCos(u)[1]);
    case 'csc':
      return bol(bir, sinCos(u)[0]);
    case 'sinh':
      return sinCos(u, true)[0];
    case 'cosh':
      return sinCos(u, true)[1];
    case 'tanh': {
      const [s, c] = sinCos(u, true);
      return bol(s, c);
    }
    case 'exp':
      return exp(u);
    case 'ln':
      return ln(u);
    case 'log':
      return a.length === 2 ? bol(ln(u), ln(a[1])) : olcek(ln(u), 1 / Math.LN10);
    case 'sqrt':
      return kuvvet(u, 0.5);
    case 'cbrt':
      return u[0] < 0 ? olcek(kuvvet(olcek(u, -1), 1 / 3), -1) : kuvvet(u, 1 / 3);
    case 'asin':
      return turevden(Math.asin(u[0]), u, kuvvet(topla(bir, kare, -1), -0.5));
    case 'acos':
      return turevden(Math.acos(u[0]), u, olcek(kuvvet(topla(bir, kare, -1), -0.5), -1));
    case 'atan':
      return turevden(Math.atan(u[0]), u, bol(bir, topla(bir, kare)));
    case 'asinh':
      return turevden(Math.asinh(u[0]), u, kuvvet(topla(kare, bir), -0.5));
    case 'acosh':
      return turevden(Math.acosh(u[0]), u, kuvvet(topla(kare, bir, -1), -0.5));
    case 'atanh':
      return turevden(Math.atanh(u[0]), u, bol(bir, topla(bir, kare, -1)));
    case 'abs': {
      // |u| = ±u, u₀'ın işaretine göre; u₀ = 0'da (u özdeş sıfır değilse) analitik değil
      if (u[0] > 0) return u;
      if (u[0] < 0) return olcek(u, -1);
      return sifirSay(u) >= m ? u : Array(m).fill(NaN);
    }
    case 'sign':
    case 'floor':
    case 'ceil':
    case 'round':
      // Basamaklar: sıçrama dışında sabit
      return sabit((FONKSIYONLAR[ad].f as (x: number) => number)(u[0]), m);
  }
  throw new SeriYok(ad === 'gamma' ? 'Γ' : ad);
}

/**
 * İfadenin x = a etrafındaki Taylor katsayıları c₀…cₙ.
 * degerler: x dışındaki adların (parametrelerin) değerleri.
 * Kutupta ya da analitik olmayan noktada (|x| 0'da, √x 0'da) katsayılar NaN olur.
 */
export function taylorKatsayilari(agac: Dugum, a: number, n: number, degerler: Record<string, number> = {}, x = 'x'): Seri {
  const EK = 8; // bölmede sadeleşen sıfırlar için fazladan terim
  const m = n + 1 + EK;
  const hesap = (d: Dugum): Seri => {
    switch (d.tur) {
      case 'sayi':
        return sabit(d.deger, m);
      case 'ad': {
        if (d.ad === x) return [a, 1, ...Array(m - 2).fill(0)];
        const v = Object.hasOwn(degerler, d.ad) ? degerler[d.ad] : Object.hasOwn(SABITLER, d.ad) ? SABITLER[d.ad] : NaN;
        return sabit(v, m);
      }
      case 'tekli':
        return d.islec === '-' ? olcek(hesap(d.arg), -1) : hesap(d.arg);
      case 'ikili': {
        const u = hesap(d.sol);
        const v = hesap(d.sag);
        switch (d.islec) {
          case '+':
            return topla(u, v);
          case '-':
            return topla(u, v, -1);
          case '*':
            return carp(u, v);
          case '/':
            return bol(u, v);
          case '^': {
            // Üs sabitse kuvvet; değilse uᵛ = exp(v ln u)
            if (v.slice(1).every((c) => c === 0)) return kuvvet(u, v[0]);
            return exp(carp(v, ln(u)));
          }
        }
      }
      case 'cagri':
        return cagir(d.ad, d.argumanlar.map(hesap));
      case 'faktoriyel':
        throw new SeriYok('faktöriyel');
      case 'liste':
        throw new SeriYok('vektör');
    }
  };
  return hesap(agac).slice(0, n + 1);
}

/** Taylor polinomunun değeri: Σ cₖ (x − a)ᵏ (Horner yöntemiyle). `acik`: hangi terimler dahil. */
export function taylorDeger(c: Seri, a: number, x: number, acik?: boolean[]): number {
  const t = x - a;
  let s = 0;
  for (let k = c.length - 1; k >= 0; k--) s = s * t + (acik && !acik[k] ? 0 : c[k]);
  return s;
}
