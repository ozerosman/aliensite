import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import * as K from '../src/scripts/kuran/kok-veri.ts';
import { sahislar } from '../src/lib/ayet.ts';
const oku = (y: string) => readFileSync(new URL(`../${y}`, import.meta.url), 'utf8');
const h: K.HamKok = JSON.parse(oku('public/kuran/kokler.json')), sureler: K.SureB[] = JSON.parse(oku('src/data/kuran/sureler.json')), metin = oku('public/kuran/tanzil-uthmani-1.1.txt');
const d = K.dizinKur(h, sureler), al = K.ayetOku(metin);
const yalin = (x: string) => x.normalize('NFC').replace(/[^\u0621-\u064a\u0671]/g, '').replace(/[ٱآأإ]/g, 'ا');
test('Tanzil dosyası değiştirilmemiş ve telif notu içinde', () => {
  assert.equal(createHash('sha256').update(readFileSync(new URL('../public/kuran/tanzil-uthmani-1.1.txt', import.meta.url))).digest('hex'), 'ac0724796cbbda0f4801470fbbd11d0f3c5802067bae0493466d0128b0c667af');
  assert.ok(metin.includes('Tanzil Project'));
});
test('sayılar: 1642 kök, 77 429 kelime, her surenin ayeti; her ayetin kelimesi metinle eşit', () => {
  assert.equal(h.kok.length, 1642); assert.equal(d.toplam, 77429); assert.equal(d.sureBas[114], 6236);
  for (let s = 1; s <= 114; s++) for (let a = d.sureBas[s - 1]; a < d.sureBas[s]; a++) assert.equal(al(a, a - d.sureBas[s - 1] + 1, s, h.bol).length, h.kelime[a], `${s}:${a}`);
});
test('ق ل م: dört yer, Alak 4 dahil; işaretlenen kelime gerçekten kalem', () => {
  const k = d.ac('qlm')!; assert.deepEqual(k.gecisler.map((g) => `${g.sure}:${g.no}`), ['3:44', '31:27', '68:1', '96:4']);
  for (const g of k.gecisler) assert.ok(yalin(al(g.ayet, g.no, g.sure, h.bol)[g.kelime]).includes('قل'), `${g.sure}:${g.no}`);
});
test('işaretlenen kelimede kökün harfleri var (ع ل م bütün geçişleri, ق ر أ ilk iki harf)', () => {
  for (const g of d.ac('Elm')!.gecisler) assert.match(yalin(al(g.ayet, g.no, g.sure, h.bol)[g.kelime]), /ع.*ل.*م/, `${g.sure}:${g.no}`);
  const q = d.ac('qrA')!; assert.equal(q.gecisler.length, 88); for (const g of q.gecisler) assert.match(yalin(al(g.ayet, g.no, g.sure, h.bol)[g.kelime]), /ق.*ر/);
});
test('Fâtiha ve Alak sayfasındaki kök sayıları ağdakiyle aynı', () => {
  for (const n of ['001', '096']) for (const a of JSON.parse(oku(`src/data/kuran/sure/${n}.json`)).ayetler) for (const w of a.kelimeler) if (w.kokId) assert.equal(d.ac(w.kokId)!.gecisler.length, w.kokSayi, w.kokId);
});
test('Alak 1–5: metin Tanzil ile aynı, her kelimenin anlamı ve kökü yazılı, görüşlerin kaynağı var', () => {
  const s = JSON.parse(oku('src/data/kuran/sure/096.json')), z = JSON.parse(oku('src/data/kuran/sure/096-sozluk.json')), t = JSON.parse(oku('src/data/kuran/sure/096-tefsir.json'));
  s.ayetler.forEach((a: any, i: number) => { assert.equal(al(d.sureBas[95] + i, i + 1, 96, h.bol).join(' '), a.ar); assert.equal(z.kelimeler[i].length, a.kelimeler.length); for (const k of a.kelimeler) if (k.kokId) assert.ok(z.kokler[k.kokId], k.kokId); for (const g of t.ayetler[i + 1].gorusler) assert.ok(g.gorus && g.yer && /^https:/.test(g.url)); });
  assert.ok(sahislar(s.ayetler[0].kelimeler[0].bolut).includes('sen'));
});
test('arama: Latin, Arapça ve anlam', () => {
  assert.ok(K.kokAra(h, 'klm', {}).includes('qlm')); assert.ok(K.kokAra(h, 'kalem', {}).includes('qlm')); assert.equal(K.kokAra(h, 'قرأ', {})[0], 'qrA');
  assert.ok(K.kokAra(h, 'kwm', {}).includes('qwm'));
  assert.ok(K.kokAra(h, 'okumak', { qrA: 'okumak' }).includes('qrA')); assert.deepEqual(K.kokAra(h, '  ', {}), []);
});
