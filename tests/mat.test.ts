// Matematik motoru testleri. Çalıştırmak için: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { derle, fonksiyon, hesapla, MatHata, latexYaz, ayristir, turev, ikinciTurev, integral, simpson, riemann, gradyan, determinant, ters, matrisCarp, capraz, gama, faktoriyel } from '../src/scripts/mat/index.ts';

const yakin = (a: number, b: number, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} ≉ ${b}`);
const hataVer = (f: () => unknown, mesajParcasi: string, bas?: number) => {
  try {
    f();
  } catch (e) {
    assert.ok(e instanceof MatHata, 'MatHata bekleniyordu: ' + e);
    assert.ok(e.message.includes(mesajParcasi), `"${e.message}" içinde "${mesajParcasi}" yok`);
    if (bas !== undefined) assert.equal(e.bas, bas, `yer: ${e.bas} (beklenen ${bas})\n${e.goster()}`);
    return e;
  }
  assert.fail('hata bekleniyordu');
};

test('temel aritmetik ve öncelik', () => {
  assert.equal(hesapla('1 + 2 * 3'), 7);
  assert.equal(hesapla('(1 + 2) * 3'), 9);
  assert.equal(hesapla('2^3^2'), 512); // sağdan birleşir
  assert.equal(hesapla('-2^2'), -4); // -(2^2)
  assert.equal(hesapla('2^-1'), 0.5);
  assert.equal(hesapla('10 / 4 / 5'), 0.5); // soldan
  assert.equal(hesapla('7 - 3 - 2'), 2);
  assert.equal(hesapla('5!'), 120);
  assert.equal(hesapla('3!^2'), 36);
  assert.equal(hesapla('1.5e3'), 1500);
  assert.equal(hesapla('.5 + 2 ** 2'), 4.5);
  assert.equal(hesapla('6 ÷ 3 · 2 − 1'), 3);
});

test('yan yana yazma çarpmadır', () => {
  assert.equal(hesapla('2x', { x: 3 }), 6);
  assert.equal(hesapla('2(x+1)', { x: 3 }), 8);
  assert.equal(hesapla('(x+1)(x-1)', { x: 3 }), 8);
  assert.equal(hesapla('x(x+1)', { x: 3 }), 12); // x tek harf: çağrı değil çarpma
  yakin(hesapla('2pi') as number, 2 * Math.PI);
  yakin(hesapla('2 sin(x)', { x: Math.PI / 2 }) as number, 2);
  yakin(hesapla('2e') as number, 2 * Math.E);
});

test('fonksiyonlar ve sabitler', () => {
  yakin(hesapla('sin(pi/2)') as number, 1);
  yakin(hesapla('cos(π)') as number, -1);
  yakin(hesapla('ln(e^3)') as number, 3);
  yakin(hesapla('log(1000)') as number, 3);
  yakin(hesapla('log(8, 2)') as number, 3);
  yakin(hesapla('sqrt(16) + cbrt(27)') as number, 7);
  yakin(hesapla('atan2(1, 1)') as number, Math.PI / 4);
  yakin(hesapla('max(1, 5, 3)') as number, 5);
  yakin(hesapla('hypot(3, 4)') as number, 5);
  yakin(hesapla('mod(-1, 3)') as number, 2);
  yakin(gama(0.5), Math.sqrt(Math.PI));
  yakin(hesapla('0.5!') as number, Math.sqrt(Math.PI) / 2);
  assert.equal(faktoriyel(10), 3628800);
  yakin(hesapla('abs(-3)') as number, 3);
});

test('değişkenler', () => {
  const d = derle('a*x^2 + b', { degiskenler: ['x', 'a', 'b'] });
  assert.equal(d.hesapla({ x: 2, a: 1, b: 3 }), 7);
  assert.deepEqual(d.degiskenler.sort(), ['a', 'b', 'x']);
  // Değişken sabiti gölgeler: e burada değişken
  assert.equal(derle('e + 1', { degiskenler: ['e'] }).hesapla({ e: 1 }), 2);
  // Ek sabit
  yakin(derle('g * t^2 / 2', { degiskenler: ['t'], sabitler: { g: 9.81 } }).hesapla({ t: 2 }) as number, 19.62);
  assert.deepEqual(derle('theta + φ').degiskenler.sort(), ['theta', 'φ']);
});

test('tek değişkenli fonksiyon (çizim için)', () => {
  const f = fonksiyon('sin(x)/x');
  yakin(f(Math.PI / 2), 2 / Math.PI);
  assert.ok(Number.isNaN(f(0))); // 0/0: çizgi orada kesilir
  const g = fonksiyon('t^2', 't');
  assert.equal(g(3), 9);
  hataVer(() => fonksiyon('[x, 1]'), 'Sonuç sayı değil');
});

test('vektör ve matris', () => {
  assert.deepEqual(hesapla('[1, 2, 3] + [1, 1, 1]'), [2, 3, 4]);
  assert.deepEqual(hesapla('2[1, 2]'), [2, 4]);
  assert.deepEqual(hesapla('[1, 2] / 2'), [0.5, 1]);
  assert.equal(hesapla('dot([1, 2, 3], [4, 5, 6])'), 32);
  assert.deepEqual(hesapla('cross([1, 0, 0], [0, 1, 0])'), [0, 0, 1]);
  assert.equal(hesapla('norm([3, 4])'), 5);
  assert.deepEqual(hesapla('[[1, 2], [3, 4]] * [1, 1]'), [3, 7]);
  assert.deepEqual(hesapla('[[1, 2], [3, 4]] * [[0, 1], [1, 0]]'), [[2, 1], [4, 3]]);
  assert.equal(hesapla('det([[1, 2], [3, 4]])'), -2);
  assert.deepEqual(hesapla('[[1, 1], [0, 1]]^3'), [[1, 3], [0, 1]]);
  const A = [[4, 7], [2, 6]];
  const AI = matrisCarp(A, ters(A));
  AI.forEach((s, i) => s.forEach((x, j) => yakin(x, +(i === j))));
  yakin(determinant([[2, 0, 1], [1, 3, 2], [1, 1, 2]]), 6);
  assert.equal(determinant([[2, 0, 1], [1, 3, 2], [1, 1, 1]]), 0); // satırlar bağımlı
  assert.deepEqual(capraz([0, 1, 0], [0, 0, 1]), [1, 0, 0]);
  assert.deepEqual(hesapla('transpose([[1, 2, 3]])'), [[1], [2], [3]]);
  assert.deepEqual(hesapla('eye(2)'), [[1, 0], [0, 1]]);
});

test('Türkçe, yer gösteren hata mesajları', () => {
  hataVer(() => hesapla('sin(x'), 'Kapanmamış parantez', 3);
  hataVer(() => hesapla('sin(x))', { x: 1 }), "Fazladan ')'", 6);
  hataVer(() => hesapla('2 +'), "'+' işaretinden sonra", 2);
  hataVer(() => hesapla('* 2'), "'*' işaretinden önce", 0);
  hataVer(() => hesapla('2 $ 3'), "tanımıyorum: '$'", 2);
  hataVer(() => hesapla(''), 'İfade boş');
  hataVer(() => hesapla('()'), 'Parantezin içi boş', 0);
  hataVer(() => derle('sinn(x)', { degiskenler: ['x'] }), 'Bunu mu demek istedin: sin?', 0);
  hataVer(() => derle('x + yy', { degiskenler: ['x', 'y'] }), "Bilinmeyen değişken 'yy'", 4);
  hataVer(() => derle('sin + 1'), "'sin' bir fonksiyon", 0);
  hataVer(() => hesapla('sin(1, 2)'), "'sin' 1 argüman alır, 2 verildi");
  hataVer(() => hesapla('[1, 2] * [3, 4]'), 'dot(a, b)');
  hataVer(() => hesapla('[1, 2] + 3'), 'vektör ile sayı toplanamaz');
  hataVer(() => hesapla('[[1, 2], [3, 4]] * [[1, 2, 3]]'), 'çarpılamaz');
  hataVer(() => hesapla('cross([1, 2], [3, 4])'), 'sadece 3 boyutlu');
  hataVer(() => hesapla('inv([[1, 2], [2, 4]])'), 'tersi yok');
  hataVer(() => derle('x').hesapla({}), "'x' için değer verilmedi");
  const e = hataVer(() => hesapla('1 + (2 * 3'), 'Kapanmamış', 4);
  assert.equal(e!.goster(), "1 + (2 * 3\n    ^\nKapanmamış parantez: '(' burada açıldı ama kapanmadı.");
});

test('KaTeX çevirisi', () => {
  const k = (s: string) => latexYaz(ayristir(s));
  assert.equal(k('sqrt(x^2+1)/2'), '\\frac{\\sqrt{x^{2} + 1}}{2}');
  assert.equal(k('2x'), '2\\,x');
  assert.equal(k('2*3'), '2 \\cdot 3');
  assert.equal(k('sin(theta)^2'), '\\sin^{2}\\left(\\theta\\right)');
  assert.equal(k('sin(theta)^0.5'), '\\left(\\sin\\left(\\theta\\right)\\right)^{0.5}');
  assert.equal(k('-b*x'), '-b \\cdot x');
  assert.equal(k('(a+b)*c'), '\\left(a + b\\right) \\cdot c');
  assert.equal(k('a - (b - c)'), 'a - \\left(b - c\\right)');
  assert.equal(k('-(x+1)'), '-\\left(x + 1\\right)');
  assert.equal(k('exp(-x^2)'), 'e^{-x^{2}}');
  assert.equal(k('r^2 sin(theta)'), 'r^{2}\\,\\sin\\left(\\theta\\right)');
  assert.equal(k('v0 + a_1 t'), 'v_{0} + a_{1}\\,t');
  assert.equal(k('[[1,2],[3,4]]'), '\\begin{pmatrix} 1 & 2 \\\\ 3 & 4 \\end{pmatrix}');
  assert.equal(k('abs(x)'), '\\left|x\\right|');
  assert.equal(k('log(x, 2)'), '\\log_{2}\\left(x\\right)');
  assert.equal(k('6.67e-11'), '6.67 \\times 10^{-11}');
});

test('sayısal türev ve integral', () => {
  yakin(turev(Math.sin, 1), Math.cos(1), 1e-10);
  yakin(turev((x) => x ** 3, 2), 12, 1e-9);
  yakin(ikinciTurev(Math.exp, 0), 1, 1e-7);
  yakin(integral(Math.sin, 0, Math.PI), 2, 1e-10);
  yakin(integral((x) => Math.exp(-x * x), -10, 10), Math.sqrt(Math.PI), 1e-10); // Gauss integrali
  yakin(integral((x) => x * x, 1, 0), -1 / 3, 1e-12); // ters sınır: işaret döner
  yakin(simpson((x) => x ** 3, 0, 2, 10), 4, 1e-12); // Simpson kübikte tam
  yakin(riemann((x) => x, 0, 1, 100, 'orta'), 0.5, 1e-12);
  yakin(riemann((x) => x, 0, 1, 100, 'sol'), 0.495, 1e-12);
  const g = gradyan(([x, y]) => x * x + 3 * y, [2, 5]);
  yakin(g[0], 4, 1e-8);
  yakin(g[1], 3, 1e-8);
  // Planck integrali: ∫ x³/(eˣ−1) dx (0..∞) = π⁴/15
  yakin(integral((x) => (x === 0 ? 0 : x ** 3 / Math.expm1(x)), 0, 60), Math.PI ** 4 / 15, 1e-9);
});

test('eval yok: ifade kod olarak çalışmaz', () => {
  hataVer(() => hesapla('constructor'), "'constructor' için değer verilmedi");
  hataVer(() => hesapla('alert(1)'), "Bilinmeyen fonksiyon 'alert'");
  hataVer(() => hesapla('toString(1)'), "Bilinmeyen fonksiyon 'toString'");
  hataVer(() => hesapla('__proto__'), "'__proto__' için değer verilmedi");
});
