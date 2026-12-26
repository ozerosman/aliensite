import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../src/scripts/elektronik/karsilastirici-fizik.ts';

const yakin = (a: number, b: number, e: number, m = '') => assert.ok(Math.abs(a / b - 1) <= e, `${m} ${a} ≠ ${b}`);
const T = { Vcc: 5, Rp: 10e3, Vref: 2.5, Rth: 10e3 };

test('geri besleme yok: iki eşik de Vref, histerezis 0', () => {
  const e = F.esikler({ ...T, Rh: Infinity });
  yakin(e.UT, 2.5, 1e-12); yakin(e.LT, 2.5, 1e-12);
  assert.ok(Math.abs(e.Vh) < 1e-12);
  // Çıkış yüksekken Vcc, düşükken doyum gerilimi: 5 V / 10 kΩ = 0,5 mA → ≈ 19 mV
  yakin(e.Voh, 5, 1e-12);
  assert.ok(e.Vol > 0.015 && e.Vol < 0.025, `Vol ${e.Vol}`);
});

test('Rh büyükken Vh ≈ Rth/(Rth + Rh)·(Voh − Vol); küçüldükçe büyür', () => {
  const e = F.esikler({ ...T, Rh: 1e6 });
  yakin(e.Vh, (T.Rth / (T.Rth + 1e6)) * (e.Voh - e.Vol), 1e-9);
  assert.ok(F.esikler({ ...T, Rh: 1e5 }).Vh > e.Vh);
  assert.ok(e.UT > e.LT && e.UT > 2.5 && e.LT < 2.5 + 0.0001 + e.Vh);
});

test('Rh bulma: istenen histerezis geri okunur', () => {
  for (const vh of [0.01, 0.05, 0.2, 0.6]) {
    const rh = F.rhBul(vh, T);
    yakin(F.esikler({ ...T, Rh: rh }).Vh, vh, 1e-6, `Vh ${vh}`);
  }
  assert.equal(F.rhBul(0, T), Infinity);
});

test('geçiş: gürültü histerezisten büyükse çıkış defalarca sıçrar; histerezis gürültünün yarı genişliğini aşarsa tek geçiş', () => {
  const g = F.rampaGurultu({ N: 2000, sure: 1, Vbas: 2.2, Vson: 2.8, gurultu: 0.02 });
  const yok = F.esikGecisi(g.v, 2.5, 2.5);
  assert.ok(yok.gecis > 10, `gürültüde çıkış titreşir: ${yok.gecis}`);
  const e = F.esikler({ ...T, Rh: F.rhBul(0.3, T) });
  const var_ = F.esikGecisi(g.v, e.UT, e.LT);
  assert.equal(var_.gecis, 1, 'histerezisle tek geçiş');
  assert.equal(var_.durum[0], true);
  assert.equal(var_.durum[var_.durum.length - 1], false); // giriş eşiğin üstüne çıkınca çıkış düşer
});

test('açık kolektör: yükselme süresi 2,2·Rp·CL; en küçük Rp sürme akımıyla sınırlı', () => {
  yakin(F.yukselme(10e3, 100e-12), 2.2e-6, 1e-12);
  const rp = F.enKucukRp(5);
  assert.ok(rp > 700 && rp < 900, `5 V için ≈ 0,8 kΩ: ${rp}`);
  yakin((5 - F.LM393.Ron * F.LM393.IolMin) / rp, F.LM393.IolMin, 1e-9); // Rp'den akan akım tam I_OL
});

test('gürültü üreteci: tohumlu, ortalaması ≈ 0, sapması ≈ 1', () => {
  const r = F.rastgele(3), x = Array.from({ length: 5000 }, () => F.normal(r));
  const o = x.reduce((a, b) => a + b, 0) / x.length, s = Math.sqrt(x.reduce((a, b) => a + (b - o) ** 2, 0) / x.length);
  assert.ok(Math.abs(o) < 0.05 && Math.abs(s - 1) < 0.05, `${o} ${s}`);
  const a = F.rampaGurultu({ N: 10, sure: 1, Vbas: 0, Vson: 1, gurultu: 0.1 }), b = F.rampaGurultu({ N: 10, sure: 1, Vbas: 0, Vson: 1, gurultu: 0.1 });
  assert.deepEqual(a.v, b.v);
});
