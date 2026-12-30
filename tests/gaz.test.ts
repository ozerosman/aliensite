import test from 'node:test';
import assert from 'node:assert/strict';
import { BIR, BOY, EN, Gaz, bekleyis, binom } from '../src/scripts/istatistik/gaz.ts';
test('geri sarınca her top son basamağına kadar başladığı yere dönüyor', () => {
  const g = new Gaz(200, 0.03, 0.5, 3), x0 = [...g.x], y0 = [...g.y]; assert.equal(g.solda(0.5), 200); for (let i = 0; i < 2400; i++) g.adim(); assert.ok(g.solda(0.5) < 110, String(g.solda(0.5)));
  g.geri(); for (let i = 0; i < 2400; i++) g.adim(); g.geri(); assert.deepEqual([...g.x], x0); assert.deepEqual([...g.y], y0);
});
test('tek topu milyonda bir kaydırınca dönemiyor', () => { const g = new Gaz(200, 0.03, 0.5, 3); for (let i = 0; i < 2400; i++) g.adim(); g.durt(7); g.geri(); for (let i = 0; i < 2400; i++) g.adim(); assert.ok(g.solda(0.5) < 150, String(g.solda(0.5))); });
test('enerji korunuyor, kimse kutudan çıkmıyor', () => { const g = new Gaz(120, 0.03, 1.5, 5), e = g.enerji(); let en = 0; for (let i = 0; i < 4000; i++) { g.adim(); if (i > 3000) en += g.enerji() / 999; } assert.ok(Math.abs(en / e - 1) < 0.08, `${en / e}`); for (let i = 0; i < 120; i++) assert.ok(g.x[i] > 0 && g.x[i] < EN * BIR && g.y[i] > 0 && g.y[i] < BOY * BIR); });
test('sayma', () => { assert.ok(Math.abs(binom(4, 0) - 1 / 16) < 1e-12); let t = 0; for (let k = 0; k <= 100; k++) t += binom(100, k); assert.ok(Math.abs(t - 1) < 1e-9); assert.equal(bekleyis(5), '32 saniye'); assert.match(bekleyis(60), /evrenin yaşının 3 katı/); });
