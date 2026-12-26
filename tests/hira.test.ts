import test from 'node:test';
import assert from 'node:assert/strict';
import { boya, HIRA, tersIzdusum, uzaklik, yonV, type Isik } from '../src/scripts/kuran/hira.ts';

const D = Math.PI / 180;
test('ters izdüşüm gok.ts izdüşümünü geri alır', () => {
  const az0 = 200, al0 = 21, s0 = Math.sin(al0 * D), c0 = Math.cos(al0 * D);
  for (const [al, az] of [[0, 200], [-12, 160], [30, 250], [-30, 230]]) {
    const a = al * D, d = (az - az0) * D, ks = 2 / (1 + s0 * Math.sin(a) + c0 * Math.cos(a) * Math.cos(d));
    const r = tersIzdusum(ks * Math.cos(a) * Math.sin(d), ks * (c0 * Math.sin(a) - s0 * Math.cos(a) * Math.cos(d)), az0, al0);
    assert.ok(Math.abs(r[0] - al) < 1e-6 && Math.abs(r[1] - az) < 1e-6, `${al},${az} → ${r}`);
  }
});
test('Kâbe Hira’nın güneybatısında, yaklaşık 5 km ve aşağıda', () => {
  assert.ok(HIRA.kabe.az > 215 && HIRA.kabe.az < 228);
  assert.ok(HIRA.kabe.km > 4.8 && HIRA.kabe.km < 5.6 && HIRA.kabe.al < -2);
  assert.ok(Math.abs(uzaklik(250) - HIRA.enUzak) < 1);
});
test('ışık: Güneş’e bakan yamaç daha aydınlık, alçak Güneş daha turuncu, gece koyu', () => {
  const o = (gy: number): Isik => ({ gunes: yonV(gy, 90), gunesYuk: gy, ay: yonV(-20, 0), ayYuk: -20, ayAydin: 0, ufuk: [20, 20, 30], gok: gy > 0 ? [80, 90, 110] : [13, 16, 30] });
  const dogu: [number, number, number] = [0.5, 0, 0.866], bati: [number, number, number] = [-0.5, 0, 0.866];
  assert.ok(boya(dogu, 500, 0.5, o(10))[0] > boya(bati, 500, 0.5, o(10))[0] * 1.5);
  const a = boya(dogu, 500, 0.5, o(4)), b = boya(dogu, 500, 0.5, o(50));
  assert.ok(a[0] / a[2] > b[0] / b[2]);
  assert.ok(Math.max(...boya(dogu, 500, 0.5, o(-30))) < 25);
});
