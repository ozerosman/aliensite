// Kara delik motorunun saf hesap tarafı: kara cisim rengi, disk sıcaklık profili, ISCO.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { karaCisim, karaCisimTablosu, diskProfili, diskTepeYaricapi } from '../src/scripts/kara-delik-renk.js';

test('kara cisim: soğuk kırmızı, ~6500 K neredeyse beyaz, sıcak mavimsi', () => {
  const soguk = karaCisim(2000);
  assert.equal(soguk.r, 1);
  assert.ok(soguk.b < 0.05, `2000 K mavi kanal ${soguk.b}`);
  const beyaz = karaCisim(6500);
  for (const k of [beyaz.r, beyaz.g, beyaz.b]) assert.ok(k > 0.85, `6500 K kanal ${k}`);
  const sicak = karaCisim(20000);
  assert.equal(sicak.b, 1);
  assert.ok(sicak.r < 0.85);
});

test('kara cisim: görünür parlaklık sıcaklıkla artıyor', () => {
  let once = 0;
  for (const T of [1000, 2000, 3000, 5000, 8000, 15000, 30000]) {
    const Y = karaCisim(T).Y;
    assert.ok(Y > once, `${T} K`);
    once = Y;
  }
});

test('kara cisim tablosu: 256 × RGBA, parlaklık baytı tekdüze artıyor', () => {
  const t = karaCisimTablosu(256);
  assert.equal(t.length, 1024);
  for (let i = 1; i < 256; i++) assert.ok(t[i * 4 + 3] >= t[(i - 1) * 4 + 3]);
});

test('disk profili: iç kenarda sıfır, en yüksek yer 49/36 r_iç', () => {
  const ic = 3;
  assert.equal(diskProfili(ic, ic), 0);
  const tepe = diskTepeYaricapi(ic);
  const f = diskProfili(tepe, ic);
  for (const r of [3.2, 3.6, 4.0, 4.2, 5, 8, 12]) assert.ok(diskProfili(r, ic) <= f + 1e-12, `r = ${r}`);
  // Dışarıda r^(−3/4) gibi azalır
  const oran = diskProfili(400, ic) / diskProfili(100, ic);
  assert.ok(Math.abs(oran - Math.pow(4, -0.75)) < 0.02);
});
