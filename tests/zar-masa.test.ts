import test from 'node:test';
import assert from 'node:assert/strict';
import { Yigin, butunYollar, yolSayisi, zarAt, fenerAcisi, fenerYeri, fenerKutusu, fenerKutuOlasiligi, FENER_KUTU } from '../src/scripts/matematik/zar-masa.ts';
import { zarTamDagilim } from '../src/scripts/matematik/dagilim.ts';
import { mulberry32 } from '../src/scripts/kubit/kubit-fizik.ts';

test('bütün yollar: 6ⁿ tane, toplam sayıları tam dağılımla aynı', () => {
  for (const n of [1, 2, 3]) {
    const y = butunYollar(n), d = zarTamDagilim(n); assert.equal(y.length, 6 ** n); assert.equal(new Set(y.map(String)).size, 6 ** n);
    for (let t = n; t <= 6 * n; t++) { const s = y.filter((a) => a.reduce((p, q) => p + q, 0) === t).length; assert.equal(s, yolSayisi(n, t)); assert.ok(Math.abs(s / 6 ** n - d.olasilik[t - n]) < 1e-12); }
  }
  assert.equal(yolSayisi(2, 7), 6); assert.equal(yolSayisi(3, 10), 27); assert.equal(yolSayisi(2, 13), 0);
});
test('yığın: sınırı aşmaz, hiçbir atış silinmez, sıra hep sütunun sonu', () => {
  const g = mulberry32(3), y = new Yigin(11, 12), ilk = y.satir.map((s) => s);
  for (let i = 0; i < 5000; i++) { const a = zarAt(g, false), b = zarAt(g, false); const c = y.satir[a + b - 2].length, m = y.m, e = y.ekle(a + b - 2, [a, b]); assert.equal(e.sira, c); assert.equal(e.kuculdu, y.m > m); assert.ok(y.tepe <= 12); }
  assert.equal(y.sayac.reduce((a, b) => a + b, 0), 5000);
  assert.ok(y.satir.every((s, i) => s === ilk[i])); assert.ok(y.m > 1 && y.m < 12);
  y.satir.forEach((s, k) => { for (const [a, b] of s) assert.equal(a + b - 2, k); });
});
test('hileli zar altıyı yarı yarıya getirir', () => { const g = mulberry32(5); let a = 0; for (let i = 0; i < 40000; i++) a += +(zarAt(g, true) === 6); assert.ok(Math.abs(a / 40000 - 0.5) < 0.01); });
test('fener: 45° tam uzaklığı kadar yana vurur; kutu olasılıkları benzetimle aynı', () => {
  assert.ok(Math.abs(fenerYeri(Math.PI / 4) - 10) < 1e-12); assert.equal(fenerKutusu(0), 12); assert.equal(fenerKutusu(-0.1), 11); assert.equal(fenerKutusu(60), -1);
  const g = mulberry32(9), s = Array(FENER_KUTU).fill(0), M = 200000; for (let i = 0; i < M; i++) { const k = fenerKutusu(fenerYeri(fenerAcisi(g))); if (k >= 0) s[k]++; }
  s.forEach((v, k) => assert.ok(Math.abs(v / M - fenerKutuOlasiligi(k)) < 0.004));
});
test('fener: 30 ışığın ortalaması tek ışıktan dar değil', () => {
  const g = mulberry32(11), orta = (n: number) => { let i = 0; const M = 20000; for (let j = 0; j < M; j++) { let t = 0; for (let k = 0; k < n; k++) t += fenerYeri(fenerAcisi(g)); if (Math.abs(t / n) < 10) i++; } return i / M; };
  assert.ok(Math.abs(orta(1) - 0.5) < 0.015); assert.ok(Math.abs(orta(30) - 0.5) < 0.015);
});
