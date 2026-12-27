import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { cevre, duvar, gozler, karistir } from '../src/scripts/kuran/konu/petek.ts';
import { AY_YILI, GUNES_YILI, ayYili, fark, turSonu } from '../src/scripts/kuran/konu/takvim.ts';
test('konu sayfalarındaki ayet parçaları Tanzil metniyle harfi harfine aynı', () => {
  const L = readFileSync('public/kuran/tanzil-uthmani-1.1.txt', 'utf8').replace(/^\uFEFF/, '').split('\n'), S = JSON.parse(readFileSync('src/data/kuran/sureler.json', 'utf8')) as { no: number; ayet: number }[];
  for (const f of readdirSync('src/data/kuran/konu')) { const v = JSON.parse(readFileSync(`src/data/kuran/konu/${f}`, 'utf8')); for (const d of v.duraklar) { if (!d.ayet) continue; const satir = L[S.filter((s) => s.no < v.sure).reduce((t, s) => t + s.ayet, 0) + d.ayet - 1]; assert.ok(` ${satir} `.includes(` ${d.kelimeler.map((k: { ar: string }) => k.ar).join(' ')} `), `${f} ${d.id}`); } }
});
test('alanı 1 olan gözün çevresi: üçgen 4,56, kare 4, altıgen 3,72', () => { assert.ok(Math.abs(cevre(3) - 4.559) < 1e-3 && Math.abs(cevre(4) - 4) < 1e-12 && Math.abs(cevre(6) - 3.722) < 1e-3); });
test('ortak duvarlar sayılınca altıgen en az, üçgen en çok', () => { const d = (['altigen', 'kare', 'ucgen'] as const).map((b) => duvar(gozler(b, 60))); assert.ok(d[0] < d[1] && d[1] < d[2], d.join()); assert.ok(d[0] / 60 > cevre(6) / 2); });
test('gözler üst üste binmez, hepsinin alanı 1', () => { for (const b of ['ucgen', 'kare', 'altigen'] as const) for (const k of gozler(b, 40)) { let a = 0; k.forEach((p, i) => { const q = k[(i + 1) % k.length]; a += p[0] * q[1] - q[0] * p[1]; }); assert.ok(Math.abs(Math.abs(a) / 2 - 1) < 1e-9, b); } });
test('renk karışımı: tek renk kendisi', () => { assert.equal(karistir(['#aabbcc']), '#aabbcc'); });
test('300 güneş yılı 309 ay yılını geçer, 310 etmez; dokuzuncu tur 293. yılda', () => { assert.ok(Math.abs(AY_YILI - 354.367) < 1e-3 && Math.abs(GUNES_YILI - AY_YILI - 10.875) < 1e-3); assert.equal(Math.floor(ayYili(300)), 309); assert.ok(Math.abs(ayYili(300) - 309.2067) < 1e-3); assert.equal(Math.floor(turSonu(9)), 293); assert.ok(Math.abs(fark(turSonu(4)) - 4) < 1e-9); });
