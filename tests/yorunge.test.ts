// Ana sayfa yörüngesi: kartlar diskin ve tanıtım yazısının üstüne binmiyor, hareket sürekli.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { yorungeOlcu, istasyonKonumu, type YorungeAyar } from '../src/scripts/yorunge.ts';

const taban = (g: number, y: number): YorungeAyar => ({ g, y, kartG: 200, kartY: 92, egim: 80, ekAz: 0, metin: { sol: -540, sag: -190, alt: -70 } });

test('geniş ekranda kartlar diskin dışında kalır, yazının arkasından geçerken soluklaşır', () => {
  for (const [g, y] of [[1440, 900], [1920, 1080], [1366, 768], [1280, 800]]) {
    const c = taban(g, y);
    const o = yorungeOlcu(c);
    assert.equal(o.dar, false, `${g}×${y} yörüngeye sığmalı`);
    for (let i = 0; i < 720; i++) {
      const p = istasyonKonumu((i / 720) * Math.PI * 2, c, o);
      const r2 = (p.x / (o.diskX + c.kartG / 2)) ** 2 + (p.y / (o.diskY + c.kartY / 2)) ** 2;
      assert.ok(r2 >= 0.999, `${g}×${y} adım ${i}: kart diske biniyor (${r2.toFixed(3)})`);
      const yaziyaBiner = p.x + c.kartG / 2 > c.metin!.sol + 20 && p.x - c.kartG / 2 < c.metin!.sag - 20 && p.y - c.kartY / 2 < c.metin!.alt - 20;
      if (yaziyaBiner) assert.ok(p.soluk < 0.5, `${g}×${y} adım ${i}: yazının arkasından geçen kart soluklaşmıyor (${p.soluk.toFixed(2)})`);
      assert.ok(Math.abs(p.x) + c.kartG / 2 <= g / 2, `${g}×${y} adım ${i}: kart ekrandan taşıyor`);
    }
  }
});

test('yörünge sürekli: ardışık adımlar arasında sıçrama yok', () => {
  const c = taban(1440, 900);
  const o = yorungeOlcu(c);
  let onceki = istasyonKonumu(0, c, o);
  for (let i = 1; i <= 2000; i++) {
    const p = istasyonKonumu((i / 2000) * Math.PI * 2, c, o);
    assert.ok(Math.hypot(p.x - onceki.x, p.y - onceki.y) < 14, `adım ${i}: sıçrama`);
    onceki = p;
  }
});

test('dar ekran ve yörüngeye sığmayan genişlik: kartlar sahnenin altına dizilir', () => {
  assert.equal(yorungeOlcu(taban(390, 800)).dar, true);
  assert.equal(yorungeOlcu(taban(900, 700)).dar, true);
  assert.equal(yorungeOlcu(taban(1000, 700)).dar, true);
});
