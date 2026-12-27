import test from 'node:test';
import assert from 'node:assert/strict';
import { LAMBA, adim, akim, parlaklik, sonmeSuresi, yedekSuresi } from '../src/scripts/elektronik/kart/lamba.ts';
import { elektrolitikC } from '../src/scripts/elektronik/kondansator-fizik.ts';

test('karttaki C1 ile elektrolitik modelinin kapasitesi aynı', () => { assert.ok(Math.abs(LAMBA.C / elektrolitikC(25).C - 1) < 0.01); });
test('boşalma: RC sonunda akım ilk değerin 1/e katı, adım boyundan bağımsız', () => {
  const T = LAMBA.R * LAMBA.C; let a: number = LAMBA.V0, b: number = LAMBA.V0;
  for (let i = 0; i < 1000; i++) a = adim(a, T / 1000, false, LAMBA.R, LAMBA.C);
  b = adim(b, T, false, LAMBA.R, LAMBA.C);
  assert.ok(Math.abs(a - b) < 1e-9);
  assert.ok(Math.abs(akim(b, LAMBA.R) / akim(LAMBA.V0, LAMBA.R) - Math.exp(-1)) < 1e-9);
});
test('kondansatör sökülünce ışık anında gider, takılıyken yanar', () => { assert.equal(adim(12, 0.01, false, 1e4, 0), 0); assert.equal(adim(0, 0.01, true, 1e4, 0), 12); assert.equal(akim(0, 1e4), 0); });
test('dolma: fiş takılınca kaynağa yaklaşır', () => { assert.ok(adim(0, 0.2, true, 1e4, LAMBA.C) > 11.9); });
test('sönme süresi RC ile doğru orantılı', () => { assert.ok(Math.abs(sonmeSuresi(2e4, 1e-4) / sonmeSuresi(1e4, 1e-4) - 2) < 1e-12); });
test('parlaklık 0-1 ve artan', () => { assert.ok(parlaklik(0) === 0 && parlaklik(1e-3) < parlaklik(5e-3) && parlaklik(1) === 1); });
test('yedek süresi: Q = C ΔV = I t', () => { assert.ok(Math.abs(yedekSuresi(10, 2.5, 1.5, 1e-6) - 1e7) < 1e-3); });
