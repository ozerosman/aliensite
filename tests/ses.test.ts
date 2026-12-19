// Ambiyans sesi (v0.12): ruh tablosu ve dünya ayarı tutarlı mı? Çalıştırmak için: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RUHLAR } from '../src/scripts/ses.ts';
import { dunyalar } from '../src/site.config.ts';

test('dünyaların ses alanı var olan bir ruha gidiyor', () => {
  for (const d of dunyalar) if (d.ses) assert.ok(RUHLAR[d.ses], `${d.id} → ${d.ses}`);
  assert.ok(dunyalar.some((d) => d.ses === 'uzay'), 'Uzay dünyasında ses var');
  assert.ok(dunyalar.some((d) => d.ses === 'tezgah'), 'Matematik Tezgâhı dünyasında ses var');
});

test('ruhlar: pentatonik (5 nota), artan aralık, makul gürlük, alçak temel', () => {
  for (const [ad, r] of Object.entries(RUHLAR)) {
    assert.equal(r.notalar.length, 5, ad);
    assert.ok(r.notalar.every((n, i) => i === 0 || n > r.notalar[i - 1]), ad);
    assert.ok(r.aralik[0] > 0 && r.aralik[1] > r.aralik[0], ad);
    assert.ok(r.notaSes > 0 && r.notaSes <= 0.1, ad);
    assert.ok(r.temel >= 40 && r.temel <= 100, ad);
    assert.ok(r.oranlar.length >= 2 && r.oranlar[0] === 1, ad);
  }
});
