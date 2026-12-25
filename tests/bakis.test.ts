import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../src/scripts/astronomi/bakis.ts';
const G = B.GUN;
const yakin = (ms: number, y: number, a: number, g: number, gun: number, m: string) => assert.ok(Math.abs(ms - Date.UTC(y, a - 1, g, 12)) < gun * G, `${m}: ${new Date(ms).toISOString()}`);

test('Mars 2024–25 ve 2027 geri hareketleri', () => {
  const a = B.geriHareket('mars', Date.UTC(2024, 9, 1));
  yakin(a.bas, 2024, 12, 7, 1.5, 'baş'); yakin(a.bit, 2025, 2, 24, 1.5, 'son');
  const b = B.geriHareket('mars', Date.UTC(2026, 11, 25));
  yakin(b.bas, 2027, 1, 10, 1.5, 'baş'); yakin(b.bit, 2027, 4, 1, 2, 'son');
  const o = B.geriHareket('mars', Date.UTC(2026, 11, 25), -1);
  assert.ok(Math.abs(o.bas - a.bas) < G && Math.abs(o.bit - a.bit) < G);
});
test('geri hareket karşılıklı: Mars’tan bakınca Dünya aynı anda, aynı hızla geri gider', () => {
  for (let i = 0; i < 30; i++) { const t = Date.UTC(2026, 0, 1) + i * 25 * G; assert.ok(Math.abs(B.kayma('dunya', 'mars', t) - B.kayma('mars', 'dunya', t)) < 1e-9); }
});
test('2026–2027 tutulmaları: gerçek eğimde türleriyle; yarı gölgeler sayılmaz', () => {
  const t = B.dizilisler(Date.UTC(2026, 0, 1), Date.UTC(2028, 0, 1)).map((z) => [new Date(z.ms).toISOString().slice(0, 10), z.tur, B.tutulma(z)]).filter((x) => x[2] !== 'yok');
  assert.deepEqual(t, [
    ['2026-02-17', 'yeniay', 'halkali'], ['2026-03-03', 'dolunay', 'tam'], ['2026-08-12', 'yeniay', 'tam'], ['2026-08-28', 'dolunay', 'parcali'],
    ['2027-02-06', 'yeniay', 'halkali'], ['2027-08-02', 'yeniay', 'tam'],
  ]);
});
test('yeniay anı: 12 Ağustos 2026, 17:37 UT (±10 dk)', () => {
  const z = B.dizilisler(Date.UTC(2026, 7, 10), Date.UTC(2026, 7, 14))[0];
  assert.ok(Math.abs(z.ms - Date.UTC(2026, 7, 12, 17, 37)) < 10 * 60000, new Date(z.ms).toISOString());
});
test('eğim sıfırsa her yeniay ve her dolunay tutulma', () => {
  const d = B.dizilisler(Date.UTC(2027, 0, 1), Date.UTC(2028, 0, 1));
  assert.ok(d.length >= 24 && d.every((z) => B.tutulma(z, 0) !== 'yok'));
});
test('gün uzunluğu: Ankara’da gündönümleri, ekvator, kutup gecesi', () => {
  assert.ok(Math.abs(B.gunUzunlugu(39.93, 23.44) - 15.0) < 0.05);
  assert.ok(Math.abs(B.gunUzunlugu(39.93, -23.44) - 9.33) < 0.05);
  assert.ok(Math.abs(B.gunUzunlugu(0, 0) - 12.11) < 0.02);
  assert.equal(B.gunUzunlugu(80, -23.44), 0); assert.equal(B.gunUzunlugu(80, 23.44), 24);
  const o = B.gunesYolu(39.93, 23.44, 0); assert.ok(Math.abs(o.yuk - 73.51) < 0.01 && Math.abs(o.yon - 180) < 0.01);
  assert.ok(B.gunesYolu(39.93, 0, -90).yon - 90 < 0.01);
});
