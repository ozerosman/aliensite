import test from 'node:test';
import assert from 'node:assert/strict';
import { diyotLamba, ledDevre, bantlar, araGuc, ZAYIF, type AraParca } from '../src/scripts/elektronik/tezgah3b/hesap.ts';
const yak = (a: number, b: number, t: number) => assert.ok(Math.abs(a - b) <= t, `${a} ≠ ${b}`);
test('diyot-lamba: yönler uyuşunca yanar, uyuşmayınca sönük', () => {
  for (const y of [true, false]) { const a = diyotLamba(y, y); yak(a.vd + a.vl, 9, 1e-9); yak(a.vd, 0.8, 0.12); yak(a.i, 0.102, 0.003); assert.equal(diyotLamba(y, !y).i, 0); }
});
test('LED: 5 V ve 150 Ω ile 20 mA; dirençsiz yanar; gerilimler toplanır', () => {
  const a = ledDevre(5, 150, 'kirmizi'); yak(a.i, 0.02, 3e-4); yak(a.vf + a.vr, 5, 1e-6); assert.equal(a.hal, 'yaniyor'); assert.equal(ledDevre(5, 0, 'kirmizi').hal, 'yanar'); assert.equal(ledDevre(1.2, 150, 'kirmizi').hal, 'sonuk'); assert.equal(ledDevre(5, 47, 'mavi').hal, 'fazla');
});
test('LED: gerilim yükselirken kırmızı maviden önce yanar', () => { const ilk = (c: string) => { let v = 0; while (ledDevre(v, 330, c).i < 3e-4) v += 0.01; return v; }; assert.ok(ilk('ir') < ilk('kirmizi') && ilk('kirmizi') < ilk('sari') && ilk('sari') < ilk('mavi') && ilk('mavi') < ilk('mor')); });
test('renk bantları', () => { assert.deepEqual(bantlar(330), [3, 3, 1]); assert.deepEqual(bantlar(47), [4, 7, 0]); assert.deepEqual(bantlar(10000), [1, 0, 3]); });
test('pasif parçada çıkan güç girenden büyük olamaz, transistörde olur', () => {
  for (const p of ['tel', 'direnc', 'kondansator', 'bobin', 'diyot'] as AraParca[]) { const g = araGuc(p); assert.ok(g.lamba <= g.giren); assert.ok(g.lamba < 0.001 * ZAYIF.tam); }
  const t = araGuc('transistor'); yak(t.i, 0.0324, 5e-4); assert.ok(t.lamba / t.giren > 100); assert.ok(t.i * ZAYIF.lamba < ZAYIF.v - ZAYIF.vbe);
});
