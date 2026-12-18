// İfade ağacından KaTeX (LaTeX) metni üretir: "sqrt(x^2+1)/2" → "\frac{\sqrt{x^{2}+1}}{2}".
// Çizilen fonksiyonun yanında kullanıcının ne yazdığını düzgün denklem olarak göstermek için.
import type { Dugum } from './agac.ts';

// Yunan harfleri: adı yazınca harfi çıksın (phi → φ). Fizikte φ için \varphi gelenekseldir.
const YUNAN: Record<string, string> = {
  alpha: '\\alpha', beta: '\\beta', gamma: '\\gamma', delta: '\\delta', epsilon: '\\varepsilon',
  zeta: '\\zeta', eta: '\\eta', theta: '\\theta', iota: '\\iota', kappa: '\\kappa', lambda: '\\lambda',
  mu: '\\mu', nu: '\\nu', xi: '\\xi', pi: '\\pi', rho: '\\rho', sigma: '\\sigma', tau: '\\tau',
  upsilon: '\\upsilon', phi: '\\varphi', chi: '\\chi', psi: '\\psi', omega: '\\omega',
  Gamma: '\\Gamma', Delta: '\\Delta', Theta: '\\Theta', Lambda: '\\Lambda', Sigma: '\\Sigma',
  Phi: '\\Phi', Psi: '\\Psi', Omega: '\\Omega',
  π: '\\pi', θ: '\\theta', φ: '\\varphi', ω: '\\omega', α: '\\alpha', β: '\\beta', λ: '\\lambda',
  τ: '\\tau', ρ: '\\rho', σ: '\\sigma', μ: '\\mu', ε: '\\varepsilon', δ: '\\delta', Δ: '\\Delta',
  inf: '\\infty', '∞': '\\infty',
};

// LaTeX'te hazır komutu olan fonksiyonlar (\sin, \ln ...). Olmayanlar \operatorname{...} ile yazılır.
const HAZIR = new Set(['sin', 'cos', 'tan', 'cot', 'sec', 'csc', 'sinh', 'cosh', 'tanh', 'ln', 'log', 'exp', 'det', 'min', 'max']);
// Kuvveti fonksiyon adının üstüne yazılanlar: \sin^{2}(x)
const USLU = new Set(['sin', 'cos', 'tan', 'cot', 'sec', 'csc', 'sinh', 'cosh', 'tanh']);
const ADLAR: Record<string, string> = { asin: '\\arcsin', acos: '\\arccos', atan: '\\arctan' };

/** Bir adı LaTeX'e çevirir: theta → \theta, x_1 → x_{1}, v0 → v_{0}, f' olduğu gibi. */
function adYaz(ad: string): string {
  const tirnak = ad.match(/'+$/)?.[0] ?? '';
  const govde = ad.slice(0, ad.length - tirnak.length);
  const [kok, ...alt] = govde.split('_');
  const m = !alt.length ? kok.match(/^(\p{L}+?)(\d+)$/u) : null; // v0 → v_0
  const [harf, indis] = m ? [m[1], m[2]] : [kok, alt.join('_')];
  const h = YUNAN[harf] ?? (harf.length > 1 ? `\\mathrm{${harf}}` : harf);
  return (indis ? `${h}_{${YUNAN[indis] ?? indis}}` : h) + tirnak;
}

function sayiYaz(d: Extract<Dugum, { tur: 'sayi' }>): string {
  const m = d.metin.match(/^([\d.]+)[eE]([+-]?\d+)$/);
  return m ? `${m[1]} \\times 10^{${Number(m[2])}}` : d.metin;
}

/** İşlem önceliği: küçük olan gevşek bağlanır, parantez ister. */
function oncelik(d: Dugum): number {
  if (d.tur === 'ikili') return d.islec === '^' ? 4 : d.islec === '+' || d.islec === '-' ? 1 : d.islec === '/' ? 5 : 2;
  if (d.tur === 'tekli') return 1.5;
  if (d.tur === 'faktoriyel') return 6;
  return 7;
}

const par = (s: string) => `\\left(${s}\\right)`;

export function latexYaz(d: Dugum): string {
  const yaz = latexYaz;
  switch (d.tur) {
    case 'sayi':
      return sayiYaz(d);
    case 'ad':
      return adYaz(d.ad);
    case 'tekli': {
      const ic = yaz(d.arg);
      return d.islec + (oncelik(d.arg) <= 1.5 ? par(ic) : ic);
    }
    case 'faktoriyel':
      return (oncelik(d.arg) < 7 ? par(yaz(d.arg)) : yaz(d.arg)) + '!';
    case 'ikili': {
      const { sol, sag } = d;
      switch (d.islec) {
        case '+':
          return `${yaz(sol)} + ${yaz(sag)}`;
        case '-':
          return `${yaz(sol)} - ${oncelik(sag) <= 1.5 ? par(yaz(sag)) : yaz(sag)}`;
        case '/':
          // Kesirde pay ve paydanın parantezi gereksiz: kesir çizgisi zaten gruplar.
          return `\\frac{${yaz(sol)}}{${yaz(sag)}}`;
        case '^': {
          // sin(x)^2 → \sin^{2}\left(x\right): trigonometrik fonksiyonun pozitif tam kuvvetinin alışılmış yazılışı
          if (sol.tur === 'cagri' && USLU.has(sol.ad) && sag.tur === 'sayi' && Number.isInteger(sag.deger) && sag.deger > 0)
            return `\\${sol.ad}^{${sag.metin}}${par(sol.argumanlar.map(yaz).join(', '))}`;
          const taban = oncelik(sol) < 7 || sol.tur === 'cagri' ? par(yaz(sol)) : yaz(sol);
          return `${taban}^{${yaz(sag)}}`;
        }
        case '*': {
          // Soldaki eksi parantez istemez: (−b)·x ile −b·x aynı
          const s = oncelik(sol) < 2 && sol.tur !== 'tekli' ? par(yaz(sol)) : yaz(sol);
          const r = oncelik(sag) <= 2 && !(sag.tur === 'ikili' && sag.islec === '*') ? par(yaz(sag)) : yaz(sag);
          // Yan yana yazılmışsa yan yana bırak (2x); iki sayı ya da açık * varsa nokta koy.
          const ikiSayi = sag.tur === 'sayi' || (sag.tur === 'ikili' && sag.islec === '^' && sag.sol.tur === 'sayi');
          return d.ortuk && !ikiSayi ? `${s}\\,${r}` : `${s} \\cdot ${r}`;
        }
      }
      return '';
    }
    case 'cagri': {
      const a = d.argumanlar.map(yaz);
      switch (d.ad) {
        case 'sqrt':
          return `\\sqrt{${a[0]}}`;
        case 'cbrt':
          return `\\sqrt[3]{${a[0]}}`;
        case 'abs':
          return `\\left|${a[0]}\\right|`;
        case 'norm':
          return `\\left\\lVert ${a[0]} \\right\\rVert`;
        case 'exp':
          return `e^{${a[0]}}`;
        case 'log':
          return a.length === 2 ? `\\log_{${a[1]}}${par(a[0])}` : `\\log${par(a[0])}`;
        case 'dot':
          return `${a[0]} \\cdot ${a[1]}`;
        case 'cross':
          return `${a[0]} \\times ${a[1]}`;
        case 'transpose':
          return `{${a[0]}}^{\\mathsf{T}}`;
        case 'inv':
          return `{${a[0]}}^{-1}`;
        case 'gamma':
          return `\\Gamma${par(a.join(', '))}`;
        case 'floor':
          return `\\lfloor ${a[0]} \\rfloor`;
        case 'ceil':
          return `\\lceil ${a[0]} \\rceil`;
        case 'conj':
          return `\\overline{${a[0]}}`;
      }
      // Tek harfli adlar (fonksiyon çizicide f(x), g(x)) düz yazılır.
      const ad = ADLAR[d.ad] ?? (HAZIR.has(d.ad) ? `\\${d.ad}` : d.ad.length === 1 ? d.ad : `\\operatorname{${d.ad}}`);
      return `${ad}${par(a.join(', '))}`;
    }
    case 'liste': {
      const matris = d.ogeler.every((o) => o.tur === 'liste');
      const satirlar = matris
        ? d.ogeler.map((o) => (o as Extract<Dugum, { tur: 'liste' }>).ogeler.map(yaz).join(' & '))
        : d.ogeler.map(yaz);
      return `\\begin{pmatrix} ${satirlar.join(' \\\\ ')} \\end{pmatrix}`;
    }
  }
}
