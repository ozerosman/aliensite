import test from 'node:test';
import assert from 'node:assert/strict';
import * as K from '../src/scripts/astronomi/kozmik-takvim-hesap.ts';
const gun = (t: number, y = 2027) => { const d = K.tarih(y, t); return `${d.gun} ${K.AYLAR[d.ay]}`; };
test('yılın iki ucu: büyük patlama ve bugün', () => { assert.equal(K.yasi(2027, 0), 0); assert.ok(Math.abs(K.yasi(2028, K.yilMs(2028)) - K.YAS) < 1); assert.ok(K.YAS > 1.378e10 && K.YAS < 1.381e10, String(K.YAS)); });
test('bilinen yerler', () => {
  const y = (id: string) => K.yeri(2027, K.olayYasi(K.OLAYLAR.find((o) => o.id === id)!, 2027));
  assert.equal(gun(y('gunes')), '2 Eylül'); assert.equal(gun(y('kambriyen')), '17 Aralık'); assert.equal(gun(y('goktasi')), '30 Aralık');
  const s = K.tarih(2027, y('sapiens')); assert.deepEqual([s.ay, s.gun, s.sa, s.dk], [11, 31, 23, 48]); const g = K.tarih(2027, y('gobekli')); assert.deepEqual([g.sa, g.dk, g.sn], [23, 59, 33]);
  const c = K.tarih(2027, y('cmb')); assert.deepEqual([c.gun, c.sa, c.dk], [1, 0, 14]); for (const o of K.OLAYLAR) { const a = K.olayYasi(o, 2027); assert.ok(a >= 0 && a < K.YAS, o.id); }
});
test('bir saniye yaklaşık 437 yıl', () => assert.ok(Math.abs(K.yasi(2027, 1000) - 437) < 1));
test('ölçek çarpanı kısa formülü tam hesapla uyumlu, hızlanma 7,7 milyar yıl dolayında', () => { for (const t of [3e8, 3e9, 9e9]) assert.ok(Math.abs(K.kaba(t) / K.olcek(t) - 1) < 0.01, String(t)); assert.ok(Math.abs(K.hizlanma() / 1e9 - 7.7) < 0.15); });
test('yıldız doğumu ilk yıldızlardan önce sıfır, tepesi 3–4 milyar yılda', () => { assert.equal(K.parlaklik(5e7), 0); let m = 0, n = 0; for (let t = 2e8; t < K.YAS; t += 5e7) { const p = K.parlaklik(t); if (p > m) { m = p; n = t; } } assert.ok(n > 3e9 && n < 4e9, String(n)); assert.ok(K.parlaklik(K.YAS) > 0.08 && K.parlaklik(K.YAS) < 0.16); });
test('yazılan zamanı anlıyor', () => { const b = 2027; assert.equal(K.coz('66 milyon', b), 66e6); assert.equal(K.coz('3,2 milyar yıl önce', b), 3.2e9); assert.equal(K.coz('1969', b), 58); assert.equal(K.coz('MÖ 3200', b), 5226); assert.equal(K.coz('1.500 yıl önce', b), 1500); assert.equal(K.coz('10 bin', b), 1e4); assert.equal(K.coz('20 milyar', b), null); assert.equal(K.coz('merhaba', b), null); });
test('2027’nin göğü: iki Güneş tutulması, ekinoks', () => { const L = K.yilinGunleri(2027), t = L.filter((x) => /tutulması/.test(x.ad)).map((x) => `${gun(x.t)} ${x.ad}`); assert.ok(t.includes('2 Ağustos Tam Güneş tutulması'), t.join('|')); assert.ok(t.some((x) => /^6 Şubat Halkalı Güneş/.test(x)), t.join('|')); assert.match(gun(L.find((x) => /İlkbahar/.test(x.ad))!.t), /^20 Mart/); assert.ok([12, 13].includes(L.filter((x) => x.tur === 'dolunay').length)); });
