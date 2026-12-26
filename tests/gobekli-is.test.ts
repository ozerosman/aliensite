import test from 'node:test';
import assert from 'node:assert/strict';
import { TAS, kutle, merkez, agirlik, cekmeKuvveti, kisiGerek, kaldirmaKuvveti, baslamaAcisi, kanalHacmi, tIcinde, kabartmaGolgesi, dolgu, olayBul, olaylar, zeminler } from '../src/scripts/kadim/gobekli-is.ts';

const D = Math.PI / 180;
test('taşın kütlesi yayımlanan 8-10 ton aralığında', () => { assert.ok(kutle() > 8000 && kutle() < 10000, String(kutle())); });
test('ağırlık merkezi baş yüzünden ortanın üstünde', () => { assert.ok(merkez() > TAS.boy / 2 && merkez() < TAS.boy * 0.65); });
test('çekme: sürtünme düşünce gereken kişi aynı oranda düşer', () => {
  assert.ok(Math.abs(cekmeKuvveti(0.6) / cekmeKuvveti(0.2) - 3) < 1e-9);
  for (const z of zeminler) assert.ok(kisiGerek(cekmeKuvveti(z.mu)) <= 200, z.ad);
});
test('kaldırma: yerde yatarken olanaksız gibi, dikleştikçe sürekli azalır, dik dururken sıfır', () => {
  assert.ok(kaldirmaKuvveti(0) > 2 * agirlik());
  let o = Infinity;
  for (let a = 0; a <= 90; a += 2) { const f = kaldirmaKuvveti(a * D); assert.ok(f <= o + 1e-6, `${a}`); o = f; }
  assert.equal(kaldirmaKuvveti(90 * D), 0);
});
test('kaldırma: çok uzaktan yatay çekişte moment dengesinin elle yazılmış hâli', () => {
  const a = 40 * D, k = TAS.kalin;
  const f = (agirlik() * (merkez() * Math.cos(a) - (k / 2) * Math.sin(a))) / (TAS.boy * Math.sin(a) + k * Math.cos(a));
  assert.ok(Math.abs(kaldirmaKuvveti(a, 1e7, 0) / f - 1) < 1e-4);
});
test('kalabalık ekip daha alçak açıdan başlar', () => { assert.ok(baslamaAcisi(150) < baslamaAcisi(60) && baslamaAcisi(60) < baslamaAcisi(20)); });
test('kanal: uçurumun kenarında kazılacak kaya belirgin az', () => { const a = kanalHacmi(false), b = kanalHacmi(true); assert.ok(b < a * 0.95 && b > a * 0.5, `${a} ${b}`); });
test('T biçimi', () => { assert.ok(tIcinde(5, 1) && !tIcinde(2, 1) && tIcinde(2, 0.5) && tIcinde(2, 0.9, 0.4)); });
test('eğik ışıkta gölge uzar', () => { assert.ok(kabartmaGolgesi(0.02, 5) > 10 * kabartmaGolgesi(0.02, 60)); });
test('zaman: sıra doğru, dolgu 0 ile 1 arasında ve kazıda açılıyor', () => {
  for (let i = 1; i < olaylar.length; i++) assert.ok(olaylar[i].yil > olaylar[i - 1].yil);
  assert.equal(dolgu(-9500), 0); assert.equal(dolgu(-3000), 1); assert.equal(dolgu(2026), 0);
  assert.equal(olayBul(-3000).ad, 'İlk yazı');
});
