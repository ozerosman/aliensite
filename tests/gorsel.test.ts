// v0.11 · Görsel dil: renk sözlüğü, paletler, formül makroları.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { SABIT_RENKLER, SOZLUK_ADLARI, karistir, olcekRengi } from '../src/scripts/gorsel/renkler.ts';
import { formulHtml, parcaKimlikleri } from '../src/scripts/gorsel/formul.ts';
import { matrisTexRenkli } from '../src/scripts/tezgah/matris.ts';
import { dunyalar } from '../src/site.config.ts';

const css = readFileSync('src/styles/global.css', 'utf8');

test('sabit sözlük renkleri CSS ile aynı', () => {
  for (const [ad, renk] of Object.entries(SABIT_RENKLER)) {
    const m = css.match(new RegExp(`--r-${ad}:\\s*(#[0-9a-fA-F]{6})`));
    assert.ok(m, `--r-${ad} global.css'te yok`);
    assert.equal(m![1].toLowerCase(), renk.toLowerCase(), ad);
  }
  for (const ad of SOZLUK_ADLARI) assert.match(css, new RegExp(`\\.r-${ad}\\s*\\{`), `.r-${ad} sınıfı yok`);
});

test('yapılandırmadaki her palet dosyası var ve bütün değişkenleri tanımlıyor', () => {
  const gerekli = ['--zemin', '--zemin-2', '--panel', '--panel-koyu', '--cizgi', '--cizgi-parlak', '--metin', '--soluk', '--vurgu', '--vurgu-2', '--sicak'];
  const paletler = new Set(dunyalar.flatMap((d) => [d.palet, ...(d.paletler ?? []).map((p) => p.id)]));
  for (const p of paletler) {
    const yol = `src/styles/paletler/${p}.css`;
    assert.ok(existsSync(yol), yol);
    assert.match(css, new RegExp(`@import './paletler/${p}.css'`), `${p} global.css'e alınmamış`);
    const icerik = readFileSync(yol, 'utf8');
    for (const v of gerekli) assert.match(icerik, new RegExp(`${v}:`), `${p}: ${v} yok`);
  }
});

test('palet seçenekleri: ilki varsayılan, kimlikler tekil', () => {
  for (const d of dunyalar) {
    if (!d.paletler?.length) continue;
    assert.equal(d.paletler[0].id, d.palet, `${d.id}: ilk seçenek varsayılan olmalı`);
    assert.equal(new Set(d.paletler.map((p) => p.id)).size, d.paletler.length);
  }
});

test('formül makroları: \\parca kimlik ve renk, \\renk sadece renk', () => {
  const tex = 'dV = \\parca{jak}{sonuc}{r^2\\sin\\theta}\\,\\parca{dr}{x}{dr}\\,\\renk{z}{d\\varphi}';
  const h = formulHtml(tex);
  assert.match(h, /data-parca="jak"/);
  assert.match(h, /data-parca="dr"/);
  assert.match(h, /class="[^"]*r-sonuc/);
  assert.match(h, /class="[^"]*r-z/);
  assert.doesNotMatch(h, /katex-error/);
  assert.deepEqual(parcaKimlikleri(tex), ['jak', 'dr']);
});

test('renkli matris: sütunlar x ŷ ẑ renginde, KaTeX hatasız', () => {
  const t = matrisTexRenkli([
    [1, 2, 3],
    [4, 5, 6],
    [7, 8, 9],
  ]);
  assert.equal((t.match(/\\renk\{x\}/g) ?? []).length, 3);
  assert.equal((t.match(/\\renk\{z\}/g) ?? []).length, 3);
  assert.doesNotMatch(t, /[\x08\x0d]/, 'kaçış karakteri bozulmuş');
  assert.doesNotMatch(formulHtml(t), /katex-error/);
});

test('renk karıştırma ve ölçek', () => {
  assert.equal(karistir('#000000', '#ffffff', 0.5), '#808080');
  assert.equal(olcekRengi(['#000000', '#ff0000', '#ffffff'], 0), '#000000');
  assert.equal(olcekRengi(['#000000', '#ff0000', '#ffffff'], 0.5), '#ff0000');
  assert.equal(olcekRengi(['#000000', '#ff0000', '#ffffff'], 1), '#ffffff');
});
