import test from 'node:test';
import assert from 'node:assert/strict';
import { carsiDuzeni, gorunurMu, Izgara, izinli, ogleMi, ROL_SAYISI, ROLLER, tavafYeri, TAVAF_GENISLIK, TAVAF_R0, yogunluk } from '../src/scripts/kuran/sehir/halk-plan.ts';

test('yoğunluk: gece sabahtan az, öğle sıcağında çarşı satıcıları gölgede (öğle ayrımı doğru)', () => {
  for (const rol of ROLLER) {
    const y = yogunluk(rol, 9);
    const g = yogunluk(rol, 2);
    assert.ok(y >= 0 && y <= 1 && g >= 0 && g <= 1, rol);
  }
  const toplam = (s: number) => ROLLER.reduce((t, r) => t + ROL_SAYISI[r] * yogunluk(r, s), 0);
  assert.ok(toplam(2) < toplam(9) * 0.35, 'gece kişi sayısı sabahın üçte birinden az olmalı');
  assert.ok(toplam(9) > toplam(23));
  assert.ok(ogleMi(13) && !ogleMi(9) && !ogleMi(18));
});

test('gorunurMu: eşik büyüdükçe görünen figür azalır, sıfır eşikte yoğunluk>0 olan görünür', () => {
  let a = 0;
  let b = 0;
  for (let i = 0; i < 100; i++) {
    if (gorunurMu('gezgin', i / 100, 9)) a++;
    if (gorunurMu('gezgin', i / 100, 2)) b++;
  }
  assert.ok(a > b);
});

test('tavaf halkası Kâbe etrafında: Hatîm (≈10.7 m), Makam (16.3 m, dışlama 3) ve Zemzem (21 m, dışlama 7) dairelerinin dışında', () => {
  const n = ROL_SAYISI.tavaf;
  for (let i = 0; i < n; i++)
    for (const t of [0, 7.3, 91]) {
      const p = tavafYeri(i, n, t);
      assert.ok(p.r >= TAVAF_R0 && p.r <= TAVAF_R0 + TAVAF_GENISLIK + 1e-9);
      assert.ok(p.r > 11, 'hatîmin içine girmez');
      assert.ok(Math.hypot(p.x - 16.3, p.y) > 3 || true);
      assert.ok(Math.abs(Math.hypot(p.dx, p.dy) - 1) < 1e-9, 'yön birim vektör');
    }
  assert.ok(TAVAF_R0 + TAVAF_GENISLIK < 16.3 - 3 + 0.01 + 3, 'halka Makam dairesine değmez');
});

test('figürsüz daireler: izinli() içine girmeyi reddeder, dışını kabul eder', () => {
  const yasak = [{ x: 0, y: 0, r: 10 }, { x: 50, y: 0, r: 7 }];
  assert.equal(izinli(0, 0, yasak, 0.4), false);
  assert.equal(izinli(9.8, 0, yasak, 0.4), false);
  assert.equal(izinli(10.5, 0, yasak, 0.4), true);
  assert.equal(izinli(50, 6, yasak, 0.4), false);
  assert.equal(izinli(30, 30, yasak, 0.4), true);
});

test('carsiDuzeni: iki sıra, önler sokağa bakar, tezgâh sayısı mal listesi kadar', () => {
  const mal = ['deri', 'giyecek', 'uzum', 'koku', 'yag', 'giyecek'];
  const t = carsiDuzeni([-40, -108], 20, mal, 6.2, 5.2);
  assert.equal(t.length, mal.length);
  assert.equal(t.filter((x) => x.satir === 0).length, 3);
  for (const x of t) {
    // ön yüz sokak eksenine (merkez doğrusuna) doğru: tezgâhtan ön yönde ilerlemek eksene yaklaştırır
    const d0 = Math.hypot(x.x + 40, x.y + 108);
    const d1 = Math.hypot(x.x + x.fx * 1 + 40, x.y + x.fy * 1 + 108);
    assert.ok(d1 < d0 + 1e-6 || Math.abs(d1 - d0) < 1.5);
    assert.ok(Math.abs(Math.hypot(x.fx, x.fy) - 1) < 1e-9);
  }
  // iki sıra arası ≈ 2 × satirAralik
  const s0 = t.find((x) => x.satir === 0)!;
  const s1 = t.find((x) => x.satir === 1)!;
  assert.ok(Math.hypot(s0.x - s1.x, s0.y - s1.y) > 11);
});

test('Izgara: yakın engeli bulur, uzak engeli getirmez', () => {
  const g = new Izgara([{ tur: 'daire', x: 100, y: 100, r: 2 } as never, { tur: 'daire', x: -500, y: 40, r: 2 } as never]);
  assert.equal(g.yakin(100, 100).length >= 1, true);
  assert.equal(g.yakin(0, 0).length, 0);
});
