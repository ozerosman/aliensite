// Matris aracının hesap testleri: özdeğer, özvektör, çekirdek, eliminasyon, işlemler. Çalıştırmak için: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ozdegerler, ozSistem, karakteristik, rank, cekirdek, elemeAdimlari, matrisCarp, matrisVektor, determinant, ters, nokta, uzunluk, type Matris } from '../src/scripts/mat/lineer.ts';
import { matrisDerle, islemUygula, matrisIncele, araMatris, sayiTex, sayiMetin, MORNEKLER, hacimDegisimi, donusumCumlesi, olcekParcasi } from '../src/scripts/tezgah/matris.ts';

const yakin = (a: number, b: number, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} ≉ ${b}`);
const matYakin = (A: Matris, B: Matris, tol = 1e-9) => A.forEach((s, i) => s.forEach((x, j) => yakin(x, B[i][j], tol)));
const dondur = (t: number): Matris => [[Math.cos(t), -Math.sin(t)], [Math.sin(t), Math.cos(t)]];

test('karakteristik polinom ve kökler', () => {
  assert.deepEqual(karakteristik([[2, 0, 1], [0, 3, 0], [1, 0, 2]]).map((x) => Math.round(x)), [1, -7, 15, -9]);
  // (λ − 1)(λ − 3)² → 1 ve 3, 3
  const l = ozdegerler([[2, 0, 1], [0, 3, 0], [1, 0, 2]]).map((z) => z.re).sort((a, b) => a - b);
  yakin(l[0], 1);
  yakin(l[1], 3);
  yakin(l[2], 3);
  // üç farklı gerçek kök
  const m = ozdegerler([[1, 0, 0], [0, 2, 0], [0, 0, 5]]).map((z) => z.re).sort((a, b) => a - b);
  [1, 2, 5].forEach((x, i) => yakin(m[i], x, 1e-12));
  // 3×3 dönme: 1 ve e^(±iθ)
  const t = 0.8;
  const z = ozdegerler([[Math.cos(t), -Math.sin(t), 0], [Math.sin(t), Math.cos(t), 0], [0, 0, 1]]);
  assert.ok(z.some((w) => w.im === 0 && Math.abs(w.re - 1) < 1e-9));
  assert.equal(z.filter((w) => Math.abs(w.im) > 0.1).length, 2);
});

test('dönme matrisinin özdeğerleri e^(±iθ), gerçek özvektör yok', () => {
  for (const t of [0.3, 0.9, 2.5]) {
    const oz = ozSistem(dondur(t));
    assert.equal(oz.length, 2);
    const ust = oz.find((g) => g.deger.im > 0)!;
    yakin(ust.deger.re, Math.cos(t));
    yakin(ust.deger.im, Math.sin(t));
    assert.ok(oz.every((g) => g.vektorler.length === 0));
    assert.ok(matrisIncele(dondur(t)).karmasik);
  }
  // θ = π: −I, çift gerçek özdeğer −1 ve her yön özvektör
  const yarim = ozSistem(dondur(Math.PI));
  assert.equal(yarim.length, 1);
  yakin(yarim[0].deger.re, -1);
  assert.equal(yarim[0].vektorler.length, 2);
});

test('simetrik matriste özvektörler dik; Av = λv', () => {
  const S: Matris = [[2, 1, 0], [1, 2, 0], [0, 0, 3]];
  const oz = ozSistem(S);
  for (const g of oz) for (const v of g.vektorler) {
    const Sv = matrisVektor(S, v);
    Sv.forEach((x, i) => yakin(x, g.deger.re * v[i], 1e-9));
    yakin(uzunluk(v), 1);
  }
  const a = matrisIncele(S);
  assert.ok(a.simetrik && a.dikOz);
  // farklı özdeğerlerin vektörleri dik
  const v1 = oz.find((g) => Math.abs(g.deger.re - 1) < 1e-9)!.vektorler[0];
  for (const v of oz.find((g) => Math.abs(g.deger.re - 3) < 1e-9)!.vektorler) yakin(nokta(v1, v), 0, 1e-9);
  // 2×2: (1,1) ve (1,−1)
  const oz2 = ozSistem([[2, 1], [1, 2]]);
  yakin(oz2[0].deger.re, 3);
  yakin(Math.abs(oz2[0].vektorler[0][0]), Math.SQRT1_2);
  assert.ok(!matrisIncele([[1, 1], [0, 1]]).simetrik);
});

test('Fibonacci matrisinin özdeğeri altın oran; Aⁿ ve F_n', () => {
  const oz = ozdegerler([[1, 1], [1, 0]]);
  yakin(oz[0].re, (1 + Math.sqrt(5)) / 2);
  yakin(oz[1].re, (1 - Math.sqrt(5)) / 2);
  const d = matrisDerle([['1', '1'], ['1', '0']], [['1', '0'], ['0', '1']]).bagla({})!;
  const { M } = islemUygula('us', d.A, d.B, 10);
  assert.deepEqual(M, [[89, 55], [55, 34]]);
  yakin(M[0][0] / M[0][1], (1 + Math.sqrt(5)) / 2, 1e-3);
});

test('det = 0: rank, çekirdek ve çöken doğru', () => {
  const P = [[0.5, 0.5], [0.5, 0.5]];
  assert.equal(rank(P), 1);
  const k = cekirdek(P);
  assert.equal(k.length, 1);
  matrisVektor(P, k[0]).forEach((x) => yakin(x, 0, 1e-12));
  yakin(Math.abs(k[0][0]), Math.SQRT1_2);
  const a = matrisIncele(P);
  assert.ok(!a.tersVar);
  assert.equal(a.rank, 1);
  // 3×3 izdüşüm: çekirdek z ekseni
  const k3 = cekirdek([[1, 0, 0], [0, 1, 0], [0, 0, 0]]);
  assert.equal(k3.length, 1);
  yakin(Math.abs(k3[0][2]), 1);
  assert.equal(rank([[1, 2, 3], [2, 4, 6], [1, 0, 1]]), 2);
  assert.throws(() => ters(P), /tersi yok/);
  yakin(determinant(P), 0);
  // tam rank: çekirdek boş
  assert.equal(cekirdek([[1, 2], [3, 4]]).length, 0);
});

test('Gauss–Jordan: tek, sonsuz ve çözümsüz sistemler; her adım bir matris', () => {
  // 2x + y = 3, x + 3y = 5 → x = 4/5, y = 7/5
  const e = elemeAdimlari([[2, 1], [1, 3]], [3, 5]);
  assert.equal(e.sonuc, 'tek');
  yakin(e.x![0], 0.8);
  yakin(e.x![1], 1.4);
  // adımları baştan uygulayınca aynı son matris çıkıyor: E_k ⋯ E_1 [A | b]
  let M: Matris = e.baslangic;
  for (const a of e.adimlar) {
    M = matrisCarp(a.E, M);
    matYakin(M, a.matris);
  }
  matYakin(M, e.son);
  // 3×3: x + y + z = 6, 2y + 5z = −4, 2x + 5y − z = 27 → (5, 3, −2)
  const f = elemeAdimlari([[1, 1, 1], [0, 2, 5], [2, 5, -1]], [6, -4, 27]);
  assert.equal(f.sonuc, 'tek');
  [5, 3, -2].forEach((x, i) => yakin(f.x![i], x));
  assert.ok(f.adimlar.some((a) => a.tur === 'olcekle') && f.adimlar.some((a) => a.tur === 'cikar'));
  // satır değişimi gerekiyor: ilk pivot 0
  const g = elemeAdimlari([[0, 1], [1, 0]], [2, 3]);
  assert.equal(g.adimlar[0].tur, 'degis');
  assert.deepEqual(g.x, [3, 2]);
  // çözümsüz: iki paralel doğru
  const y = elemeAdimlari([[1, 1], [2, 2]], [1, 3]);
  assert.equal(y.sonuc, 'yok');
  assert.equal(y.tutarsiz, 1);
  // sonsuz: aynı doğru iki kez
  const s = elemeAdimlari([[1, 1], [2, 2]], [1, 2]);
  assert.equal(s.sonuc, 'sonsuz');
  assert.deepEqual(s.serbest, [1]);
  const A: Matris = [[1, 1], [2, 2]];
  for (const t of [0, 1, -3]) {
    const x = s.x!.map((v, i) => v + t * s.yonler![0][i]);
    matrisVektor(A, x).forEach((v, i) => yakin(v, [1, 2][i]));
  }
  // 3×3 sonsuz: tek serbest değişken
  const u = elemeAdimlari([[1, 2, 3], [4, 5, 6], [7, 8, 9]], [6, 15, 24]);
  assert.equal(u.sonuc, 'sonsuz');
  matrisVektor([[1, 2, 3], [4, 5, 6], [7, 8, 9]], u.x!).forEach((v, i) => yakin(v, [6, 15, 24][i]));
});

test('matris hücreleri: parametre, işlemler, hatalar, biçim', () => {
  const d = matrisDerle([['cos(theta)', '-sin(theta)'], ['sin(theta)', 'cos(theta)']], [['s', '0'], ['0', '1']]);
  assert.deepEqual(d.parametreler.sort(), ['s', 'theta']);
  const m = d.bagla({ theta: Math.PI / 2, s: 2 })!;
  matYakin(m.A, [[0, -1], [1, 0]]);
  // AB ve BA farklı
  const ab = islemUygula('AB', m.A, m.B).M;
  const ba = islemUygula('BA', m.A, m.B).M;
  matYakin(ab, [[0, -1], [2, 0]]);
  matYakin(ba, [[0, -2], [1, 0]]);
  // ters ve devrik
  matYakin(matrisCarp(m.A, islemUygula('ters', m.A, m.B).M), [[1, 0], [0, 1]]);
  assert.ok(islemUygula('ters', [[1, 2], [2, 4]], m.B).hata);
  // hatalı hücre
  const h = matrisDerle([['1', 'zz'], ['0', '1']], [['1', '0'], ['0', '1']]);
  assert.equal(h.hatalar.length, 1);
  assert.equal(h.hatalar[0].j, 1);
  assert.equal(h.bagla({}), null);
  // t = 0 birim, t = 1 matris
  matYakin(araMatris([[2, 0], [0, 3]], 0), [[1, 0], [0, 1]]);
  matYakin(araMatris([[2, 0], [0, 3]], 1), [[2, 0], [0, 3]]);
  assert.equal(sayiTex(0.5), '\\frac{1}{2}');
  assert.equal(sayiTex(-3), '-3');
  assert.equal(sayiMetin(1.5), '3/2');
});

test('hazır örneklerin hepsi derleniyor ve incelenebiliyor', () => {
  for (const o of MORNEKLER) {
    const d = matrisDerle(o.A, o.B ?? o.A);
    assert.equal(d.hatalar.length, 0, o.id);
    const m = d.bagla(o.parametreler ?? {})!;
    assert.equal(m.A.length, o.n, o.id);
    const { M, hata } = islemUygula(o.islem ?? 'A', m.A, m.B, o.us);
    assert.ok(!hata, o.id);
    const a = matrisIncele(M);
    assert.ok(Number.isFinite(a.det), o.id);
  }
  // izdüşüm örneklerinde det = 0
  for (const id of ['izdusum', 'izdusum3']) {
    const o = MORNEKLER.find((x) => x.id === id)!;
    const m = matrisDerle(o.A, o.B!).bagla({})!;
    assert.ok(!matrisIncele(m.A).tersVar, id);
  }
});

// ------------------------------------------------------------------------------- v0.12 · düz dille okuma

test('det ≈ 1 olan matriste alan "değişmiyor" denir (dönme matrisi det = 0,99999… verebilir)', () => {
  assert.equal(hacimDegisimi(1), 'ayni');
  assert.equal(hacimDegisimi(0.9999999999), 'ayni');
  assert.equal(hacimDegisimi(-1 + 1e-12), 'ayni');
  assert.equal(hacimDegisimi(0.999), 'kuculur');
  assert.equal(hacimDegisimi(1.001), 'buyur');
  assert.equal(hacimDegisimi(0, false), 'coker');
  for (const t of [0.3, 0.9, 2.5, 5.1]) assert.equal(hacimDegisimi(matrisIncele(dondur(t)).det), 'ayni');
  // özdeğer cümlesindeki ölçek parçası: |λ| = 1 ise "1 katı" denmez
  assert.equal(olcekParcasi(1 + 1e-12), 'uzaklıkları değiştirmeden');
  assert.match(olcekParcasi(2), /^2 kat büyütüp$/);
  assert.match(olcekParcasi(0.5), /küçültüp$/);
});

test('"Bu matris düzlemi ne yapıyor?" cümlesi', () => {
  const c = (M: Matris) => donusumCumlesi(matrisIncele(M));
  assert.equal(c([[2, 0], [0, 0.5]]), 'x yönünde 2 kat geriyor, y yönünde yarıya sıkıştırıyor.');
  assert.match(c(dondur(0.9)), /döndürüyor; uzaklıklar ve alan değişmiyor/);
  assert.match(c(dondur(0.9)), /51\.57°/);
  assert.match(c([[1, 1], [0, 1]]), /kayma/);
  assert.match(c([[0.5, 0.5], [0.5, 0.5]]), /bir doğruya çökertiyor/);
  assert.match(c([[0, 0], [0, 0]]), /sıfıra gönderiyor/);
  assert.match(c([[2, 1], [1, 2]]), /3 kat geriyor/);
  assert.match(c([[2, 0, 0], [0, 1, 0], [0, 0, 0.5]]), /z yönünde yarıya sıkıştırıyor/);
  assert.match(c([[Math.cos(0.9), -Math.sin(0.9), 0], [Math.sin(0.9), Math.cos(0.9), 0], [0, 0, 1]]), /z ekseni etrafında/);
});

test('açılış örneği germe: eksenler özvektör, alan değişmez', () => {
  const germe = MORNEKLER.find((o) => o.id === 'olcekleme')!;
  assert.equal(germe.ad, 'Germe (2×2)');
  const a = matrisIncele([[2, 0], [0, 0.5]]);
  assert.equal(hacimDegisimi(a.det, a.tersVar), 'ayni');
});
