import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { bolutAnlat, sahislar } from '../src/lib/ayet.ts';
const oku = (y: string) => JSON.parse(readFileSync(new URL(`../src/data/kuran/sure/${y}`, import.meta.url), 'utf8'));
const s = oku('001.json'), z = oku('001-sozluk.json'), t = oku('001-tefsir.json');

test('Fâtiha metni Tanzil Uthmani 1.1 ile harfi harfine aynı (özet)', () => {
  const metin = s.ayetler.map((a: any) => a.ar).join('\n');
  assert.equal(createHash('sha256').update(metin).digest('hex'), 'd94f39fcd0ae17a2b1add6ad18460673867803743050acdae48113d050ec95f4');
  for (const a of s.ayetler) assert.equal(a.kelimeler.map((k: any) => k.ar).join(' '), a.ar);
});
test('bölütler birleşince kelime çıkıyor', () => {
  // QAC eski Tanzil sürümünü (1.0.2) kullanır; hareke ve uzatma farkları dışında harfler aynı olmalı
  const yalin = (x: string) => x.normalize('NFC').replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '').replace(/آ/g, 'ا');
  for (const a of s.ayetler) for (const k of a.kelimeler) assert.equal(yalin(k.bolut.map((b: any) => b.ar).join('')), yalin(k.ar), k.ar);
});
test('her kelimenin okunuşu ve anlamı, her kökün anlamı var', () => {
  s.ayetler.forEach((a: any, i: number) => a.kelimeler.forEach((k: any, j: number) => {
    assert.ok(z.kelimeler[i][j]?.ok && z.kelimeler[i][j]?.anlam);
    if (k.kokId) assert.ok(z.kokler[k.kokId], k.kokId);
  }));
});
test('söz 5. ayette “sen”e dönüyor: ilk dört ayette hiç “sen” yok', () => {
  const k = s.ayetler.map((a: any) => a.kelimeler.flatMap((w: any) => sahislar(w.bolut)));
  assert.deepEqual(k.slice(0, 4).flat(), []);
  for (const i of [4, 5, 6]) assert.ok(k[i].includes('sen'));
  assert.equal(bolutAnlat({ ar: '', tur: 'V', oz: ['IMPF', '1P'] }), 'fiil, geniş zaman, “biz”');
});
test('her tefsir görüşünün kaynağı ve yeri var; müfessir listede', () => {
  const kim = new Set(t.mufessirler.map((m: any) => m.id));
  for (const a of Object.values<any>(t.ayetler)) for (const g of a.gorusler) assert.ok(kim.has(g.kim) && g.gorus && g.yer && g.kaynak && /^https?:/.test(g.url));
});
