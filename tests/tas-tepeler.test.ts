import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { uzaklik, yurume } from '../src/scripts/kadim/uzaklik.ts';
const veri = JSON.parse(readFileSync(new URL('../src/data/kadim/tas-tepeler.json', import.meta.url), 'utf8'));
const bul = (id: string) => veri.alanlar.find((a: any) => a.id === id);

test('Taş Tepeler: uzaklıklar kaynaktaki değerlerle uyuşuyor', () => {
  for (const [a, b, km] of [['harbetsuvan', 'karahantepe', 6.5], ['harbetsuvan', 'gobeklitepe', 35.1], ['harbetsuvan', 'sefertepe', 26.2], ['sayburc', 'cakmaktepe', 2.9], ['harbetsuvan', 'yenimahalle', 42.9]] as const)
    assert.ok(Math.abs(uzaklik(bul(a), bul(b)) - km) < 0.6, `${a}–${b}: ${uzaklik(bul(a), bul(b))}`);
});
test('Taş Tepeler: her alanın dönemi, kaynağı ve metni var; kimlikler tekil', () => {
  const d = new Set(veri.donemler.map((x: any) => x.id));
  assert.equal(new Set(veri.alanlar.map((a: any) => a.id)).size, veri.alanlar.length);
  for (const a of veri.alanlar) assert.ok(d.has(a.donem) && a.bulgu && a.kaynak && /^https:/.test(a.kaynakUrl), a.id);
});
test('yürüme süresi 15 dakikaya yuvarlanır', () => {
  assert.equal(yurume(4.5), '1 sa');
  assert.equal(yurume(2.9), '45 dk');
});
