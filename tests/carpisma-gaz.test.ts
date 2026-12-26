// Galaksiler çarpışınca: yapışkan parçacık gazı. Momentum korunur, enerji yalnız azalır. Çalıştırmak için: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { yapiskanAdim } from '../src/scripts/astronomi/carpisma/gaz.ts';
import { rastgele } from '../src/scripts/astronomi/carpisma/rastgele.ts';

function kume(n: number, seed: number) {
  const r = rastgele(seed);
  const konum = new Float64Array(3 * n), hiz = new Float64Array(3 * n), gal = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) { konum[3 * i + k] = (r() - 0.5) * 6; hiz[3 * i + k] = (r() - 0.5) * 200; }
    gal[i] = i % 2;
  }
  return { konum, hiz, gal };
}
const toplam = (h: Float64Array) => { const p = [0, 0, 0]; for (let i = 0; i < h.length; i++) p[i % 3] += h[i]; return p; };
const kin = (h: Float64Array) => { let e = 0; for (let i = 0; i < h.length; i++) e += 0.5 * h[i] * h[i]; return e; };

test('β = 1: hiçbir şey değişmez, kayıp sıfır', () => {
  const { konum, hiz, gal } = kume(800, 1);
  const h0 = Float64Array.from(hiz);
  const s = yapiskanAdim(konum, hiz, gal, { h: 1, beta: 1 });
  for (let i = 0; i < hiz.length; i++) assert.ok(Math.abs(hiz[i] - h0[i]) < 1e-12);
  assert.ok(Math.abs(s.kayip) < 1e-18);
});

test('toplam momentum korunur, kinetik enerji azalır, kayıp muhasebesi tutar', () => {
  const { konum, hiz, gal } = kume(800, 2);
  const p0 = toplam(hiz), e0 = kin(hiz);
  const s = yapiskanAdim(konum, hiz, gal, { h: 1, beta: 0.5 });
  const p1 = toplam(hiz), e1 = kin(hiz);
  p0.forEach((x, k) => assert.ok(Math.abs(x - p1[k]) < 1e-8 * 800, `momentum ${k}`));
  assert.ok(e1 < e0);
  assert.ok(Math.abs(e0 - e1 - s.kayip) < 1e-6 * e0, `kayıp ${s.kayip} ≠ ${e0 - e1}`);
});

test('çok adımda enerji tekdüze azalır, hücre içi göreli hız sönümlenir', () => {
  const { konum, hiz, gal } = kume(500, 3);
  let onceki = kin(hiz);
  for (let i = 0; i < 20; i++) {
    yapiskanAdim(konum, hiz, gal, { h: 2, beta: 0.7 });
    const e = kin(hiz);
    assert.ok(e <= onceki + 1e-9);
    onceki = e;
  }
});

test('karşı sayısı: bir hücrede 3 parçacık galaksi 0, 2 parçacık galaksi 1 ise karşıları 2 ve 3', () => {
  const konum = new Float64Array([0.1, 0.1, 0.1, 0.2, 0.2, 0.2, 0.3, 0.3, 0.3, 0.4, 0.4, 0.4, 0.5, 0.5, 0.5, 9, 9, 9]);
  const hiz = new Float64Array(18);
  const gal = new Uint8Array([0, 0, 0, 1, 1, 1]);
  const s = yapiskanAdim(konum, hiz, gal, { h: 1, beta: 0.5 });
  assert.deepEqual(Array.from(s.karsi), [2, 2, 2, 3, 3, 0]);
});
