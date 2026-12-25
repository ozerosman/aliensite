import test from 'node:test';
import assert from 'node:assert/strict';
import { uartBitleri, uartCoz, dalAdim, dalTau, DAL } from '../src/scripts/atolye-hesap.ts';

test('UART: Türkçe metin gidip geri okunuyor', () => {
  assert.equal(uartCoz(uartBitleri('Işık ölçer')), 'Işık ölçer');
});
test('UART: "U" harfi tek tek 0-1 değişir, çerçeve on bit', () => {
  assert.deepEqual(uartBitleri('U', 0), [0, 1, 0, 1, 0, 1, 0, 1, 0, 1]);
});
test('UART: yarım çerçeve okunmaz', () => {
  assert.equal(uartCoz(uartBitleri('AB', 0).slice(0, 15)), 'A');
});
test('kondansatör: ilk anda en çok, bir τ sonra 1/e, sonunda sıfır', () => {
  const i0 = DAL.V / DAL.Rs;
  assert.ok(Math.abs(dalAdim('kondansator', 0, true, dalTau('kondansator')).i / i0 - Math.exp(-1)) < 1e-9);
  assert.ok(dalAdim('kondansator', 0, true, 1).i < 1e-9);
});
test('kondansatör toprağa bağlanınca akım ters döner', () => {
  assert.ok(dalAdim('kondansator', DAL.V, false, 1e-4).i < 0);
});
test('bobin: akım sıfırdan yükselir, kesilince aynı yönde söner', () => {
  const a = dalAdim('bobin', 0, true, dalTau('bobin'));
  assert.ok(Math.abs(a.i / (DAL.V / DAL.Rs) - (1 - Math.exp(-1))) < 1e-9);
  const b = dalAdim('bobin', a.d, false, 1e-4);
  assert.ok(b.i > 0 && b.i < a.i);
});
test('adım bölmek sonucu değiştirmez', () => {
  let d = 0; for (let k = 0; k < 10; k++) d = dalAdim('kondansator', d, true, 1e-4).d;
  assert.ok(Math.abs(d - dalAdim('kondansator', 0, true, 1e-3).d) < 1e-9);
});
