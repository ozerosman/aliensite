import { test } from 'node:test';
import assert from 'node:assert/strict';
import { R0, TAU_SON, TAU_UFUK, gGelen, gGiden, gorunenT, gorunenTau, rTau, tauR, varis } from '../src/scripts/gorelilik/inis-zaman.ts';
import { UFUK_R, dususOzSuresi, dususUzakSure } from '../src/scripts/gorelilik/inis.ts';
const yakin = (a: number, b: number, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} ${b}`);

test('öz süre eski hesapla aynı, r ve tau birbirinin tersi', () => { yakin(TAU_UFUK, dususOzSuresi(R0, UFUK_R)); yakin(TAU_SON, dususOzSuresi(R0, 0)); for (const r of [13, 6, 2, 0.4]) yakin(rTau(tauR(r)), r); });
test('varış = Schwarzschild zamanı + ışığın yolu (r* farkı)', () => {
  const y = (r: number) => r + 2 * Math.log(r / 2 - 1);
  for (const r of [12, 8, 4, 2.5, 2.05]) yakin(varis(tauR(r)), dususUzakSure(R0, r) + y(R0) - y(r), 1e-4);
});
test('eğimler: giden 1/(1−b), gelen 1/(1+b), ikisi de frekans oranıyla tutarlı', () => {
  const h = 1e-4; for (const r of [12, 6, 3, 2.2]) { const s = tauR(r); yakin((varis(s + h) - varis(s - h)) / 2 / h * gGiden(r), 1, 1e-4); yakin((gorunenT(s + h) - gorunenT(s - h)) / 2 / h / gGelen(r), 1, 1e-4); }
});
test('ufuktan sonraki ışık varmıyor, arkadaş saati ufuk anını hiç göremiyor', () => {
  assert.equal(varis(TAU_UFUK + 0.01), Infinity); for (const t of [0.5, 10, 40, 80]) { const s = gorunenTau(t); assert.ok(s < TAU_UFUK); yakin(varis(s), t, 1e-4); }
});
test('ufuk yakınında sönme e^(−t/4)', () => { const g = (t: number) => gGiden(rTau(gorunenTau(t))); yakin(Math.log(g(110) / g(120)), 2.5, 0.01); });
test('düşen, evrenin sonunu görmüyor: merkeze kadar 16,1 M', () => { yakin(gorunenT(TAU_SON), 16.1, 0.05); yakin(gGelen(2), 0.5); });
