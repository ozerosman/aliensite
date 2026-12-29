import test from 'node:test';
import assert from 'node:assert/strict';
import { BUYUT, KAPI, buyut, kalmaOlasiligi, kapi, npnAnahtar, tabanAkimi } from '../src/scripts/elektronik/transistor3b/hesap.ts';
test('zar ortadayken transistör yarı açık, sonuna kadar itilince kırpılır, çekilince kapanır', () => {
  const o = buyut(tabanAkimi(0)); assert.ok(o.vce > 2 && o.vce < 7, `vce ${o.vce}`); assert.ok(!o.kirpik); assert.ok(o.kat > 100 && o.kat < 230, `kat ${o.kat}`);
  assert.ok(buyut(tabanAkimi(1)).kirpik); assert.ok(buyut(tabanAkimi(-1)).ic < 1e-5); assert.ok(buyut(tabanAkimi(1)).ic < BUYUT.v / BUYUT.r);
});
test('PNP ters: zar itilince akım azalır', () => { assert.ok(buyut(tabanAkimi(0.5, true), true).ic < buyut(tabanAkimi(-0.5, true), true).ic); });
test('tabanda kalma olasılığı 1/(1+kat)', () => { const ib = tabanAkimi(0), o = buyut(ib); assert.ok(Math.abs(kalmaOlasiligi(ib, o.ic) - 1 / (1 + o.kat)) < 1e-9); });
test('kapı: N kanal artıyla açılır, P kanal eksiyle; kapalıyken akım yok', () => {
  assert.ok(kapi(9).id > 0.08 && kapi(9).id < KAPI.v / KAPI.r); assert.ok(kapi(0).id < 1e-6); assert.ok(kapi(0, true).id > 0.07); assert.ok(kapi(9, true).id < 1e-6);
});
test('NPN bırakılınca durur', () => { assert.ok(npnAnahtar(true) > 0.08); assert.equal(npnAnahtar(false), 0); });
