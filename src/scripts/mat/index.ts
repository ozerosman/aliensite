// Matematik motoru. Kullanım:
//   import { derle, fonksiyon, hesapla, MatHata } from '@/scripts/mat';
//   const f = fonksiyon('sin(x)/x');          // (x: number) => number
//   const d = derle('a*x^2 + b', { degiskenler: ['x', 'a', 'b'] });
//   d.hesapla({ x: 2, a: 1, b: 3 });          // 7
//   d.latex();                                // 'a\,x^{2} + b'
// Hata olursa MatHata fırlar; hata.goster() ifadenin altına ^^^ çizip yeri gösterir.
export { derle, derleAgac, fonksiyon, hesapla, type Derlenmis, type DerleAyar, type Degerler } from './derle.ts';
export { ayristir, adlar, type Dugum } from './agac.ts';
export { MatHata } from './hata.ts';
export { latexYaz } from './katex.ts';
export { FONKSIYONLAR, SABITLER, gama, faktoriyel, turu, type Deger } from './fonksiyonlar.ts';
export * from './lineer.ts';
export * from './sayisal.ts';
export { turevAl, turevN, normalle, agacYap, sadelestir, metinYaz, yerineKoy, TurevYok, TUREV_SINIR, type N } from './turevAl.ts';
export * from './seri.ts';
