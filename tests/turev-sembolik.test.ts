// Sembolik türev ve Taylor serisi testleri. Çalıştırmak için: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ayristir,
  derleAgac,
  latexYaz,
  turevAl,
  metinYaz,
  sadelestir,
  TurevYok,
  taylorKatsayilari,
  taylorDeger,
  turev as sayisalTurev,
  FONKSIYONLAR,
  type Dugum,
} from '../src/scripts/mat/index.ts';

const P = (s: string) => ayristir(s, (a) => Object.hasOwn(FONKSIYONLAR, a));
const T = (s: string) => metinYaz(turevAl(P(s)));
const hesap = (d: Dugum, x: number, p: Record<string, number> = {}) => derleAgac(d, { degiskenler: ['x', ...Object.keys(p)] }).hesapla({ x, ...p }) as number;
const yakin = (a: number, b: number, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} ≉ ${b}`);

test('kurallar tek tek: sabit, x, toplam, çarpım, bölüm, kuvvet, zincir', () => {
  assert.equal(T('7'), '0');
  assert.equal(T('a'), '0'); // x'e bağlı olmayan ad sabittir
  assert.equal(T('x'), '1');
  assert.equal(T('x^5'), '5*x^4');
  assert.equal(T('x^3 - 3x + 2'), '3*x^2 - 3');
  assert.equal(T('x^2*sin(x)'), '2*x*sin(x) + x^2*cos(x)'); // çarpım kuralı
  assert.equal(T('sin(x)/x'), 'cos(x)/x - sin(x)/x^2'); // bölüm (x⁻¹ ile çarpım)
  assert.equal(T('sin(x^2)'), '2*x*cos(x^2)'); // zincir kuralı
  assert.equal(T('1/x'), '-1/x^2');
  assert.equal(T('sqrt(x)'), '1/(2*sqrt(x))');
  assert.equal(T('2^x'), '2^x*ln(2)'); // taban sabit
});

test('bilinen türevler: sin, e^(x²), x^x, ln|x|, arctan', () => {
  assert.equal(T('sin(x)'), 'cos(x)');
  assert.equal(T('cos(x)'), '-sin(x)');
  assert.equal(T('e^(x^2)'), '2*x*exp(x^2)');
  assert.equal(T('exp(x)'), 'exp(x)');
  assert.equal(T('x^x'), 'x^x*(ln(x) + 1)');
  assert.equal(T('ln(abs(x))'), '1/x');
  assert.equal(T('atan(x)'), '1/(x^2 + 1)');
  assert.equal(T('asin(x)'), '1/sqrt(1 - x^2)');
  assert.equal(T('tan(x)'), '1/cos(x)^2');
  assert.equal(T('abs(x)'), 'x/abs(x)');
  assert.equal(T('ln(x)'), '1/x');
});

test('sadeleştirme: sabitler, benzer terimler, üsler, kesirler', () => {
  const S = (s: string) => metinYaz(sadelestir(P(s)));
  assert.equal(S('x*x*2 + 3*x - x'), '2*x^2 + 2*x');
  assert.equal(S('x/2 + x/3'), '5*x/6'); // kesir olarak, 0.8333 değil
  assert.equal(S('0*sin(x) + 1*x + 0'), 'x');
  assert.equal(S('x^2 * x^-2'), '1');
  assert.equal(S('(x^2)^3'), 'x^6');
  assert.equal(S('e^(2*x)'), 'exp(2*x)');
  assert.equal(S('-(-x)'), 'x');
  assert.equal(S('ln(e)'), '1');
  assert.equal(T('sin(x)^2 + cos(x)^2'), '0'); // 2 sin cos − 2 cos sin
  // LaTeX: kesir, karekök, sin² yazımı
  assert.equal(latexYaz(turevAl(P('tan(x)'))), '\\frac{1}{\\cos^{2}\\left(x\\right)}');
  assert.equal(latexYaz(turevAl(P('sqrt(x^2 + 1)'))), '\\frac{x}{\\sqrt{x^{2} + 1}}');
});

test('sembolik türev sayısal türevle rastgele noktalarda tutuyor', () => {
  const ifadeler = [
    'x^3 - 3x',
    'x^2*e^(-x)',
    'sin(x)/x',
    'a*e^(-b*x)*cos(ω*x)',
    'x*sin(1/x)',
    'atan(x^2) + acos(x/3)',
    'sqrt(x^2 + 1)*ln(x^2 + 2)',
    'sinh(x)*tanh(x) - cosh(x)/3',
    'x^x',
    'log(x^2 + 1)',
    'cbrt(x + 2)',
    '(x + 1)^(2.5)',
    'abs(x - 1)*x',
  ];
  const p = { a: 1.3, b: 0.4, ω: 2.2 };
  let rastgele = 12345;
  const r = () => ((rastgele = (rastgele * 1103515245 + 12345) % 2 ** 31) / 2 ** 31) * 2 + 0.3; // 0.3..2.3
  for (const s of ifadeler) {
    const d = P(s);
    const t = turevAl(d);
    for (let i = 0; i < 6; i++) {
      const x = r();
      const f = (u: number) => hesap(d, u, p);
      yakin(hesap(t, x, p), sayisalTurev(f, x), 1e-6);
    }
  }
});

test('tanınmayan fonksiyonda TurevYok (sayısala düşmek için)', () => {
  assert.throws(() => turevAl(P('gamma(x)')), TurevYok);
  assert.throws(() => turevAl(P('x!')), TurevYok);
  assert.equal(T('gamma(3)*x'), 'gamma(3)'); // argümanı sabit olan Γ sorun değil
});

test('Taylor: eˣ katsayıları 1/n!, sin x, sin(x)/x 0/0 noktasında, x^x', () => {
  const c = taylorKatsayilari(P('e^x'), 0, 20);
  let fakt = 1;
  c.forEach((ck, k) => {
    if (k) fakt *= k;
    yakin(ck, 1 / fakt, 1e-12);
  });
  const s = taylorKatsayilari(P('sin(x)'), 0, 7);
  [0, 1, 0, -1 / 6, 0, 1 / 120, 0, -1 / 5040].forEach((v, k) => yakin(s[k], v, 1e-14));
  // sin(x)/x 0'da tanımsız ama serisi var: 1 − x²/6 + x⁴/120
  const sx = taylorKatsayilari(P('sin(x)/x'), 0, 6);
  [1, 0, -1 / 6, 0, 1 / 120, 0, -1 / 5040].forEach((v, k) => yakin(sx[k], v, 1e-12));
  // x^x, 1 etrafında: 1 + t + t² + t³/2 + t⁴/3 (t = x − 1)
  [1, 1, 1, 0.5, 1 / 3].forEach((v, k) => yakin(taylorKatsayilari(P('x^x'), 1, 4)[k], v, 1e-12));
  // Analitik olmayan nokta: |x| ve √x 0'da
  assert.ok(taylorKatsayilari(P('abs(x)'), 0, 3).every(Number.isNaN));
  assert.ok(taylorKatsayilari(P('sqrt(x)'), 0, 3).every(Number.isNaN));
  // Parametreli: a·e^(bx) → katsayılar a·bᵏ/k!
  const pc = taylorKatsayilari(P('a*e^(b*x)'), 0, 4, { a: 2, b: 3 });
  [2, 6, 9, 9, 6.75].forEach((v, k) => yakin(pc[k], v, 1e-12));
});

test('Taylor yüksek derecede de tam: sembolik türevin değerleriyle tutuyor', () => {
  // f(x) = x²·e^(−x), a = 1.5: 8. türevi sembolik al, k! ile böl, seriyle karşılaştır
  const d = P('x^2*e^(-x)');
  const c = taylorKatsayilari(d, 1.5, 8);
  let t: Dugum = d;
  let fakt = 1;
  for (let k = 0; k <= 8; k++) {
    if (k) {
      t = turevAl(t);
      fakt *= k;
    }
    yakin(c[k], hesap(t, 1.5) / fakt, 1e-10);
  }
  // Polinomun değeri: T₈ merkezin yakınında f'ye çok yakın
  yakin(taylorDeger(c, 1.5, 1.7), 1.7 ** 2 * Math.exp(-1.7), 1e-9);
});
