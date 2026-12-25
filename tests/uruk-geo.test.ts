import { test } from 'node:test';
import assert from 'node:assert/strict';
import { egiklik, yuzyil, yorunge, cagKur, gunesDurumu, gunesUfuk, dogusAzimut, donumler, yonFarklari, dortluFark, URUK, TROPIK_YIL } from '../src/scripts/kadim/uruk-geo.ts';

const yakin = (a: number, b: number, t: number, m = '') => assert.ok(Math.abs(a - b) <= t, `${m} ${a} ≠ ${b} (±${t})`);

test('eğiklik: J2000 = 23,4393°, MÖ 3300 ≈ 24,05°', () => {
  yakin(egiklik(0), 23.4393, 0.0005);
  const e = egiklik(yuzyil(-3300));
  assert.ok(e > 24.0 && e < 24.25, `${e}`);
});

test('yörünge: bugünkü e = 0,0167; MÖ 3300 daha büyük; günberi ≈ 280° bugün, ≈ 190° o çağda', () => {
  yakin(yorunge(0).e, 0.0167, 0.0001);
  assert.ok(yorunge(yuzyil(-3300)).e > 0.0185);
  yakin(yorunge(0).gunberi, 283, 1.5);
  yakin(yorunge(yuzyil(-3300)).gunberi, 192, 3);
});

test('d = 0 ekinoks: sapma 0, doğuş tam doğuda', () => {
  const cag = cagKur(-3300);
  yakin(gunesDurumu(cag, 0).sapma, 0, 1e-6);
  yakin(dogusAzimut(0), 90, 1e-9);
});

test('gündönümü: sapma = ±ε, yaz gündönümü doğuşu ≈ 61–62°', () => {
  const cag = cagKur(-3300);
  const d = donumler(cag);
  yakin(gunesDurumu(cag, d.yaz).sapma, cag.egiklik, 0.01);
  yakin(gunesDurumu(cag, d.kis).sapma, -cag.egiklik, 0.01);
  const az = dogusAzimut(cag.egiklik);
  assert.ok(az > 60.5 && az < 62.5, `${az}`);
  // bugünkü eğiklikle fark küçük ama ölçülür
  const bugun = dogusAzimut(23.4393);
  assert.ok(az < bugun && bugun - az > 0.4 && bugun - az < 1.2, `fark ${bugun - az}`);
});

test('mevsim uzunlukları: günberi kayması bugünkünden farklı dağılım verir', () => {
  const eski = donumler(cagKur(-3300));
  const yeni = donumler(cagKur(2000));
  // ilkbahar→yaz: bugün ≈ 92,8 gün; MÖ 3300'de günberi sonbahar civarında olduğundan yaz uzar
  yakin(yeni.yaz, 92.8, 0.6, 'bugün');
  assert.ok(Math.abs(eski.yaz - yeni.yaz) > 0.5, `${eski.yaz} ${yeni.yaz}`);
  assert.ok(eski.yaz < eski.sonbahar && eski.sonbahar < eski.kis && eski.kis < TROPIK_YIL);
});

test('öğle: güneş güneyde, yüksekliği 90 − φ + δ (zaman denklemi payı kadar sapma)', () => {
  const cag = cagKur(-3300);
  const d = donumler(cag).yaz;
  const g = gunesDurumu(cag, d);
  // gerçek öğleyi bul: saat açısı sıfır olan an
  const saat = 12 - g.zamanDenklemi / 15;
  const u = gunesUfuk(cag, d, saat);
  yakin(u.yuk, 90 - URUK.enlem + g.sapma, 0.05);
  yakin(u.yon, 180, 0.5);
});

test('ekinoks sabahı: güneş doğudan yükselir, akşam batıdan iner', () => {
  const cag = cagKur(-3300);
  const sabah = gunesUfuk(cag, 0, 6);
  const aksam = gunesUfuk(cag, 0, 18);
  assert.ok(sabah.yon > 75 && sabah.yon < 105, `${sabah.yon}`);
  assert.ok(aksam.yon > 255 && aksam.yon < 285, `${aksam.yon}`);
  assert.ok(sabah.yuk > -2 && sabah.yuk < 8);
});

test('yön farkları ve dörtlü yapı', () => {
  const cag = cagKur(-3300);
  const f = yonFarklari(cag, 45);
  assert.equal(f.length, 6);
  const yaz = f.find((x) => x.ad === 'Yaz gündönümü doğuşu')!;
  yakin(yaz.fark, Math.abs(yaz.azimut - 45), 1e-9);
  // köşeleri ana yönlere bakan yapı (yön 0): yaz doğuşuna en yakın köşe doğu (90°), fark ≈ 28°
  const k = dortluFark(0, yaz.azimut);
  assert.equal(k.yon, 90);
  yakin(k.fark, 90 - yaz.azimut, 1e-9);
});

test('günberi kaymasının etkisi (sınır): mevsim günü bugünkü günberiyle karşılaştırılınca en çok birkaç gün oynar', () => {
  const eski = cagKur(-3300);
  const sahte = { egiklik: eski.egiklik, yorunge: { e: eski.yorunge.e, gunberi: yorunge(0).gunberi } };
  let en = 0;
  for (let d = 0; d < 365; d += 5) en = Math.max(en, Math.abs(gunesDurumu(eski, d).boylam - gunesDurumu(sahte, d).boylam));
  // λ farkı derece cinsinden (≈ gün cinsinden aynı sayı)
  assert.ok(en > 1 && en < 8, `en çok ${en}°`);
  console.log(`günberi etkisi: aynı günde λ farkı en çok ${en.toFixed(2)}°`);
});
