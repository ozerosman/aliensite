import { test } from 'node:test';
import assert from 'node:assert/strict';
import { basinc, sicaklik, yukseklik, KATLAR } from '../src/scripts/astrobiyoloji/atmosfer.ts';
test('Galileo ölçümleri: 1 bar 166,1 K, 22 bar 427,7 K ve 132 km', () => {
  assert.ok(Math.abs(sicaklik(1) - 166.1) < 1e-9); assert.ok(Math.abs(sicaklik(22) - 427.7) < 1e-6); assert.ok(Math.abs(yukseklik(22) + 132) < 1e-6);
});
test('basınç ve yükseklik birbirinin tersi', () => { for (const b of [0.55, 0.7, 1, 3, 9, 22]) assert.ok(Math.abs(basinc(yukseklik(b)) - b) < 1e-9); });
test('su bulutu donma noktasının yakınında', () => { const t = sicaklik(KATLAR[2].bar); assert.ok(t > 268 && t < 290, String(t)); });
