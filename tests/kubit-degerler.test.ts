import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEGERLER, deger } from '../src/scripts/kubit/kubit-degerler.ts';

test('her değerin kaynağı, yılı, türü ve okuma durumu var; kimlikler benzersiz', () => {
  const idler = new Set<string>();
  for (const d of DEGERLER) {
    assert.ok(d.kaynak.length > 5, d.id); assert.ok(d.yil >= 2006 && d.yil <= 2026, d.id);
    assert.ok(['tipik', 'rekor', 'sahne', 'hesap'].includes(d.tur), d.id); assert.ok(['ozet', 'ikinci', 'yok'].includes(d.okuma), d.id);
    assert.ok(!idler.has(d.id), `tekrar: ${d.id}`); idler.add(d.id);
    if (d.okuma === 'yok') assert.ok(d.tur === 'sahne' || d.tur === 'hesap', `${d.id}: kaynaksız değer yalnız sahne/hesap olabilir`);
  }
});

test('çiftler tutarlı: T2 ≤ 2·T1 (tipik ve rekor); rekor tipikten büyük', () => {
  for (const [a, b] of [['t1-tipik', 't2-tipik'], ['t1-tipik2', 't2-tipik2'], ['t1-rekor', 't2-rekor']]) assert.ok(deger(b).deger <= 2 * deger(a).deger, `${a}/${b}`);
  assert.ok(deger('t1-rekor').deger > deger('t1-tipik').deger && deger('t1-rekor').deger > deger('t1-onceki').deger);
  assert.ok(deger('f-rekor').deger < deger('f-tipik').deger, 'rekor kübit düşük frekanslı');
});

test('rekor ve tipik ayrı türde; "ozet" okuması yalnız gerçekten özet sayfasında görülenlerde', () => {
  assert.ok(DEGERLER.filter((d) => d.tur === 'rekor').length >= 3 && DEGERLER.filter((d) => d.tur === 'tipik').length >= 5);
  assert.deepEqual(DEGERLER.filter((d) => d.okuma === 'ozet').map((d) => d.id).sort(), ['f-rekor', 'sic-etkin', 't1-rekor', 't2-rekor']);
});
