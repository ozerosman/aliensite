import test from 'node:test';
import assert from 'node:assert/strict';
import { FILM, acisal, carpan, dusen, enCok, filmEps, ilerlet, isikCember, kararli, surukleme, ufuk, yorungeye } from '../src/scripts/gorelilik/kerr.ts';
const yakin = (a: number, b: number, e = 1e-6) => assert.ok(Math.abs(a - b) <= e * Math.max(1, Math.abs(b)), `${a} ≠ ${b}`);
test('dönmeyen delikte bilinen yarıçaplar', () => { yakin(ufuk(0), 2); yakin(kararli(0), 6); yakin(isikCember(0), 3); yakin(carpan(6, 0), Math.SQRT2); });
test('en hızlı delikte hepsi 1', () => { yakin(ufuk(1), 1); yakin(kararli(1), 1); yakin(isikCember(1), 1, 1e-5); });
test('a = 0,998: r = 1,237 (Thorne 1974)', () => yakin(kararli(0.998), 1.237, 1e-3));
test('filmin istediği dönüş: 1 − a yaklaşık 1,3e-14 (Thorne)', () => { yakin(enCok(filmEps), FILM, 1e-3); assert.ok(filmEps > 1.1e-14 && filmEps < 1.6e-14, String(filmEps)); });
test('kararlı yörünge kalıyor, içeridekiler düşüyor', () => {
  for (const [r, a, kalir] of [[7, 0, true], [5, 0, false], [3, 0.9, true], [2, 0.9, false], [1.8, 0.99, true]] as const) { const c = yorungeye(r, a); for (let i = 0; i < 1500; i++) ilerlet(c, a, 0.4); assert.equal(c.r > r * 0.9, kalir, `${r} ${a} → ${c.r}`); }
});
test('çember yörüngenin açısal hızı', () => { const c = yorungeye(8, 0.7, 0); ilerlet(c, 0.7, 10); yakin(c.f, 10 * acisal(8, 0.7), 1e-6); yakin(c.r, 8, 1e-8); });
test('dönmeden düşen, uzayla birlikte sürükleniyor; a = 0 ise dümdüz', () => {
  const c = dusen(10, 0, 0); ilerlet(c, 0, 200); assert.equal(c.f, 0); const d = dusen(10, 0, 0.9); ilerlet(d, 0.9, 1); assert.ok(d.f > 0); const f = d.f, r = d.r; ilerlet(d, 0.9, 1e-3); yakin((d.f - f) / 1e-3, surukleme(r, 0.9), 1e-2);
});
