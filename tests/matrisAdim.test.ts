// Matris aracının Ters, Devrik ve Özdeğer sekmeleri (v0.13): adım adım ters, devrik özelliği, karakteristik polinom ve özvektörler.
// Çalıştırmak için: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ters, matrisCarp, birimMatris, determinant, karakteristik, type Matris } from '../src/scripts/mat/index.ts';
import {
  tersAdimlari,
  tersSolBlok,
  tersSagBlok,
  tersKontrol,
  tersFormul2x2,
  tersTekilNeden,
  adimGeo,
  adimTex,
  devrikNokta,
  simetrikMi,
  aEksiLambda,
  aEksiLambdaTex,
  detAEksiLambda,
  polinomTex,
  ozAdimlari,
  ozKontrol,
} from '../src/scripts/tezgah/matrisAdim.ts';

const yakin = (a: number, b: number, tol = 1e-9, ad = '') => assert.ok(Math.abs(a - b) < tol, `${ad} ${a} ≠ ${b}`);
const matYakin = (A: Matris, B: Matris, tol = 1e-9) => A.forEach((s, i) => s.forEach((x, j) => yakin(x, B[i][j], tol, `[${i}][${j}]`)));

/** Tekrarlanabilir rastgele sayı (testler her çalışmada aynı matrisleri görsün). */
function tohumlu(t: number) {
  let a = t >>> 0;
  return () => {
    a = (a * 1664525 + 1013904223) >>> 0;
    return a / 4294967296;
  };
}
const rastgeleMat = (n: number, r: () => number): Matris => Array.from({ length: n }, () => Array.from({ length: n }, () => Math.round((r() * 10 - 5) * 2) / 2));

const ORNEKLER: { ad: string; A: Matris }[] = [
  { ad: '2×2 genel', A: [[2, 1], [1, 3]] },
  { ad: '2×2 pivot sıfır (satır değiş)', A: [[0, 1], [1, 0]] },
  { ad: '2×2 kesirli', A: [[1, 2], [3, 4]] },
  { ad: '3×3 genel', A: [[2, 1, 0], [1, 3, 1], [0, 1, 4]] },
  { ad: '3×3 pivot sıfır', A: [[0, 2, 1], [1, 0, 3], [2, 1, 0]] },
  { ad: '3×3 köşegen', A: [[2, 0, 0], [0, 0.5, 0], [0, 0, -1]] },
];

test('ters: A·A⁻¹ = I ve mevcut ters() ile aynı', () => {
  for (const { ad, A } of ORNEKLER) {
    const t = tersAdimlari(A);
    assert.equal(t.tekil, false, ad);
    matYakin(t.ters!, ters(A));
    const k = tersKontrol(A, t.ters!);
    assert.ok(k.tamam, `${ad}: sapma ${k.sapma}`);
    matYakin(k.carpim, birimMatris(A.length));
  }
});

test('ters adımları: her E matrisi önceki matrisi sonrakine çeviriyor, E çarpımı A⁻¹', () => {
  for (const { ad, A } of ORNEKLER) {
    const n = A.length;
    const t = tersAdimlari(A);
    assert.ok(t.adimlar.length > 0, ad);
    let onceki = t.baslangic;
    let T = birimMatris(n);
    for (const a of t.adimlar) {
      matYakin(matrisCarp(a.E, onceki), a.matris, 1e-9);
      T = matrisCarp(a.E, T);
      onceki = a.matris;
    }
    matYakin(T, ters(A), 1e-9);
    // son matris [I | A⁻¹]
    matYakin(tersSolBlok(t, t.adimlar.length, n), birimMatris(n));
    matYakin(tersSagBlok(t, t.adimlar.length, n), ters(A));
    // başlangıç [A | I]
    matYakin(tersSolBlok(t, 0, n), A);
    matYakin(tersSagBlok(t, 0, n), birimMatris(n));
  }
});

test('ters adımları: sağ blok her adımda T_k = E_k…E₁ ve sol blok T_k·A', () => {
  const A: Matris = [[2, 1, 0], [1, 3, 1], [0, 1, 4]];
  const t = tersAdimlari(A);
  for (let k = 0; k <= t.adimlar.length; k++) matYakin(tersSolBlok(t, k, 3), matrisCarp(tersSagBlok(t, k, 3), A), 1e-9);
});

test('ters: tekil matriste pivot bulunamayınca duruyor ve ters yok', () => {
  const t2 = tersAdimlari([[1, 2], [2, 4]]);
  assert.equal(t2.tekil, true);
  assert.equal(t2.ters, undefined);
  assert.equal(t2.tekilSutun, 1);
  const t3 = tersAdimlari([[1, 2, 3], [4, 5, 6], [7, 8, 9]]);
  assert.equal(t3.tekil, true);
  assert.equal(t3.tekilSutun, 2);
  assert.ok(t3.adimlar.length > 0, 'pivot bulunamayana dek adımlar var');
  const t0 = tersAdimlari([[0, 0], [0, 0]]);
  assert.equal(t0.tekil, true);
  assert.equal(t0.tekilSutun, 0);
  assert.equal(t0.adimlar.length, 0);
  assert.match(tersTekilNeden(2, 1), /2\. sütunda pivot/);
});

test('2×2 ters formülü: 1/(ad − bc)·[[d, −b], [−c, a]] gerçek tersle aynı', () => {
  for (const A of [[[2, 1], [1, 3]], [[1, 2], [3, 4]], [[0, 1], [1, 0]], [[0.5, 0], [0, 4]]] as Matris[]) {
    const f = tersFormul2x2(A)!;
    assert.ok(f.genel.includes('ad - bc'));
    const [[a, b], [c, d]] = A;
    const det = a * d - b * c;
    matYakin([[d / det, -b / det], [-c / det, a / det]], ters(A));
    assert.ok(f.sayili.includes('\\frac'), 'sayılı biçim kesirli yazılı');
  }
  assert.equal(tersFormul2x2([[1, 2], [2, 4]]), null, 'det = 0 için formül yok');
  assert.equal(tersFormul2x2([[1, 0, 0], [0, 1, 0], [0, 0, 1]]), null, '3×3 için yok');
  // −0 yazılmasın
  assert.ok(!tersFormul2x2([[0, 1], [1, 0]])!.sayili.includes('-0'));
});

test('satır işlemlerinin geometrisi: yansıma, germe, kayma', () => {
  const t = tersAdimlari([[0, 1], [1, 0]]);
  const degis = t.adimlar.find((a) => a.tur === 'degis')!;
  assert.match(adimGeo(degis, 2), /Yansıma.*x = y doğrusuna/);
  const t3 = tersAdimlari([[0, 2, 1], [1, 0, 3], [2, 1, 0]]);
  assert.match(adimGeo(t3.adimlar.find((a) => a.tur === 'degis')!, 3), /düzlemine göre yansıyor/);
  const g = tersAdimlari([[2, 0], [0, 0.5]]);
  const ol = g.adimlar.filter((a) => a.tur === 'olcekle');
  assert.equal(ol.length, 2);
  assert.match(adimGeo(ol[0], 2), /Germe: x yönündeki uzunluklar .*katına sıkışıyor/);
  assert.match(adimGeo(ol[1], 2), /Germe: y yönündeki uzunluklar 2 kat geriliyor/);
  const k = tersAdimlari([[2, 1], [1, 3]]).adimlar.find((a) => a.tur === 'cikar')!;
  assert.match(adimGeo(k, 2), /Kayma:.*eksenine paralel kayma\); alan değişmiyor/);
  for (const a of t3.adimlar) {
    assert.ok(!adimGeo(a, 3).includes('NaN'));
    assert.ok(adimTex(a).includes('S_'));
  }
});

test('devrik: (Av)·w = v·(Aᵀw), 2×2 ve 3×3, çok sayıda rastgele matris ve vektör', () => {
  const r = tohumlu(11);
  for (let k = 0; k < 200; k++) {
    const n = k % 2 ? 3 : 2;
    const A = rastgeleMat(n, r);
    const v = Array.from({ length: n }, () => r() * 4 - 2);
    const w = Array.from({ length: n }, () => r() * 4 - 2);
    const d = devrikNokta(A, v, w);
    yakin(d.sol, d.sag, 1e-9, `n=${n}`);
  }
});

test('simetrik matris tanıma', () => {
  assert.equal(simetrikMi([[2, 1], [1, 2]]), true);
  assert.equal(simetrikMi([[2, 1], [0, 2]]), false);
  assert.equal(simetrikMi([[1, 2, 3], [2, 4, 5], [3, 5, 6]]), true);
  assert.equal(simetrikMi([[1, 2, 3], [2, 4, 5], [3, 6, 6]]), false);
});

test('polinom yazımı', () => {
  assert.equal(polinomTex([1, -4, 3]), '\\lambda^{2} - 4\\lambda + 3');
  assert.equal(polinomTex([1, 0, -1]), '\\lambda^{2} - 1');
  assert.equal(polinomTex([1, -1, 0]), '\\lambda^{2} - \\lambda');
  assert.equal(polinomTex([1, 0, 0, -2]), '\\lambda^{3} - 2');
  assert.equal(polinomTex([1, 0, 0, 0]), '\\lambda^{3}');
  assert.equal(polinomTex([1, -0.5, 0.25]), '\\lambda^{2} - \\frac{1}{2}\\lambda + \\frac{1}{4}');
});

test('A − λI yazımı ve değeri', () => {
  const t = aEksiLambdaTex([[2, 1], [1, 0]]);
  assert.ok(t.includes('2 - \\lambda'));
  assert.ok(t.includes('-\\lambda'));
  matYakin(aEksiLambda([[2, 1], [1, 0]], 3), [[-1, 1], [1, -3]]);
});

test('özdeğer sekmesi: bilinen 2×2 matrisler', () => {
  const o = ozAdimlari([[2, 1], [1, 2]]);
  assert.deepEqual(o.c.map((x) => +x.toFixed(9)), [1, -4, 3]);
  assert.equal(o.polTex, '\\lambda^{2} - 4\\lambda + 3');
  assert.deepEqual(o.kokler.map((k) => +k.deger.toFixed(9)), [3, 1]);
  assert.equal(o.karmasik, null);
  for (const k of o.kokler) {
    yakin(detAEksiLambda([[2, 1], [1, 2]], k.deger), 0, 1e-9, 'det(A − λI)');
    for (const v of k.vektorler) assert.ok(ozKontrol([[2, 1], [1, 2]], k.deger, v).sapma < 1e-8);
  }
  assert.ok(o.aralik[0] < 1 && o.aralik[1] > 3, 'grafik iki kökü de kapsıyor');
  // dönme: gerçek özdeğer yok, det(A − λI) hiç sıfır olmaz
  const d = ozAdimlari([[0, -1], [1, 0]]);
  assert.equal(d.kokler.length, 0);
  assert.ok(d.karmasik && Math.abs(d.karmasik.im - 1) < 1e-9 && Math.abs(d.karmasik.re) < 1e-9);
  for (let l = -3; l <= 3; l += 0.25) assert.ok(detAEksiLambda([[0, -1], [1, 0]], l) >= 1 - 1e-12, 'λ² + 1 ≥ 1');
  // kayma: tek özvektör doğrusu
  const kay = ozAdimlari([[1, 1], [0, 1]]);
  assert.equal(kay.kokler.length, 1);
  assert.equal(kay.kokler[0].katlilik, 2);
  assert.equal(kay.kokler[0].vektorler.length, 1);
});

test('özdeğer sekmesi: 3×3 ve karakteristik polinom ile det(A − λI) tutarlı', () => {
  const r = tohumlu(5);
  for (let k = 0; k < 50; k++) {
    const A = rastgeleMat(k % 2 ? 3 : 2, r);
    const n = A.length;
    const c = karakteristik(A);
    for (const l of [-2, -0.5, 0, 0.7, 1.9]) {
      const monik = c.reduce((t, a) => t * l + a, 0); // det(λI − A)
      yakin(detAEksiLambda(A, l), (n % 2 ? -1 : 1) * monik, 1e-8 * Math.max(1, Math.abs(monik)), `n=${n} λ=${l}`);
    }
    // c₁ = −iz, cₙ = (−1)ⁿ det
    yakin(c[n], (n % 2 ? -1 : 1) * determinant(A), 1e-8 * Math.max(1, Math.abs(c[n])));
  }
  const A: Matris = [[2, 1, 0], [1, 2, 0], [0, 0, 3]];
  const o = ozAdimlari(A);
  assert.deepEqual(o.kokler.map((x) => [+x.deger.toFixed(9), x.katlilik, x.vektorler.length]), [[3, 2, 2], [1, 1, 1]]);
  for (const k of o.kokler) for (const v of k.vektorler) assert.ok(ozKontrol(A, k.deger, v).sapma < 1e-8);
  const B: Matris = [[2, 0, 0], [0, 3, 4], [0, 4, 9]];
  const ob = ozAdimlari(B);
  assert.deepEqual(ob.kokler.map((x) => +x.deger.toFixed(9)), [11, 2, 1]);
  for (const k of ob.kokler) {
    yakin(detAEksiLambda(B, k.deger), 0, 1e-7);
    for (const v of k.vektorler) assert.ok(ozKontrol(B, k.deger, v).sapma < 1e-8);
  }
});
