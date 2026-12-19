// Ortak terim sözlüğü (v0.12): eşleştirme saf fonksiyonla sınanır. Çalıştırmak için: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { terimBul, TERIMLER } from '../src/scripts/gorsel/terimler.ts';

test('terimler kelime başından eşleşir, ekleriyle birlikte işaretlenir', () => {
  const b = terimBul('ÖZDEĞERLER VE ÖZVEKTÖRLER');
  assert.deepEqual(b.map((x) => x.metin), ['ÖZDEĞERLER', 'ÖZVEKTÖRLER']);
  assert.equal(terimBul('Diverjans pozitifse kaynak')[0].metin, 'Diverjans');
  assert.equal(terimBul('Kısmi toplam ve Yakınsama yarıçapı').length, 2);
});

test('kısa terimler yalnız kendileri eşleşir (iz ≠ izle, akı ≠ akıl)', () => {
  assert.deepEqual(terimBul('iz = 4, izle, izin').map((x) => x.metin), ['iz']);
  assert.deepEqual(terimBul('akı ve akıl').map((x) => x.metin), ['akı']);
  assert.deepEqual(terimBul('rank 2 ve ranklar').map((x) => x.metin), ['rank']);
});

test('sözlükteki her terimin tek cümlelik, boş olmayan açıklaması var', () => {
  for (const t of TERIMLER) {
    assert.ok(t.kok.length > 0 && t.acikla.length > 20, t.kok.join());
    assert.ok(!t.acikla.includes('\n'));
  }
});
