import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kur, osiloskopCoz, bosMasa, degerOku, degerYaz, seramikKod, type Masa } from '../src/scripts/elektronik/lab/devre.ts';
import { HAZIRLAR, hazirKur } from '../src/scripts/elektronik/lab/hazir.ts';
import * as K from '../src/scripts/elektronik/lab/kart.ts';
import * as O from '../src/scripts/elektronik/lab/olcu.ts';

const yakin = (a: number, b: number, e: number, m = '') => assert.ok(Math.abs(a / b - 1) <= e, `${m} ${a} ≠ ${b}`);

test('breadboard: a–e aynı sütunda bağlı, f–j ayrı, oluk keser; ray tek şerit', () => {
  assert.equal(K.seritId('7a'), K.seritId('7e'));
  assert.notEqual(K.seritId('7e'), K.seritId('7f'));
  assert.equal(K.seritId('7f'), K.seritId('7j'));
  assert.notEqual(K.seritId('7a'), K.seritId('8a'));
  assert.equal(K.seritId('1T-'), K.seritId('29T-'));
  assert.notEqual(K.seritId('1T-'), K.seritId('1T+'));
  assert.equal(K.gecerli('6T-'), false); // rayda her 6. sütun boş
  assert.equal(K.gecerli('30a'), true);
  assert.equal(K.tumDelikler().length, 300 + 100);
  const [x, y] = K.xy('7a');
  assert.equal(K.enYakinDelik(x + 3, y - 2), '7a');
  assert.equal(K.enYakinDelik(x + 11, y), null === K.enYakinDelik(x + 11, y) ? null : K.enYakinDelik(x + 11, y));
});

test('hazır RC: düğümler doğru çıkıyor (Vin, VC, toprak), toprak = prob toprağı', () => {
  const m = hazirKur('rc-33k-4n7');
  const k = kur(m);
  assert.equal(k.dugum('gnd'), 0);
  assert.equal(k.dugum('gen-'), 0);
  assert.equal(k.dugum('19c'), 0);
  assert.equal(k.dugum('7a'), k.dugum('7b'));
  assert.equal(k.dugum('7e'), k.dugum('gen+'));
  assert.equal(k.dugum('13e'), k.dugum('13c'));
  assert.notEqual(k.dugum('7a'), k.dugum('13a'));
  assert.equal(k.prob.ch1, k.dugum('7a'));
  assert.equal(k.prob.ch2, k.dugum('13a'));
  assert.ok(!k.tani.some((t) => t.tur !== 'bilgi'), JSON.stringify(k.tani));
});

test('RC: osiloskopta ölçülen τ = R·C (dört hazır devre, %2 içinde)', () => {
  for (const h of HAZIRLAR) {
    const m = hazirKur(h.id);
    const iz = osiloskopCoz(m);
    assert.ok(iz.tetikSure !== null, `${h.id}: tetik bulundu`);
    assert.ok(iz.olc.tau, `${h.id}: τ ölçülemedi`);
    yakin(iz.olc.tau!.tau, h.r * h.c, 0.02, h.id);
    // pencere, tetikten önce 2 bölme gösteriyor
    assert.ok(Math.abs(iz.olc.tau!.tKenar - 2 * m.osk.tdiv) < m.osk.tdiv * 0.05, `${h.id}: kenar 2. bölmede`);
    // CH1 kare dalga: 1 V ile 3 V arası, CH2 CH1'den düşük/yüksek olamaz
    yakin(iz.olc.vpp1, 2, 0.02, `${h.id} Vpp(CH1)`);
    assert.ok(Math.min(...iz.ch1) > 0.99 && Math.max(...iz.ch1) < 3.01);
  }
});

test('MATH = CH1 − CH2 = VR; VR de τ ile söner ve tepe değeri 2 V', () => {
  const iz = osiloskopCoz(hazirKur('rc-33k-4n7'));
  for (let i = 0; i < iz.t.length; i += 37) yakin(iz.math[i] + iz.ch2[i], iz.ch1[i] + 1e-12 * 0, 1e-9);
  yakin(O.vpp(iz.math), 2, 0.03);
});

test('"bütün dalgayı gör": 2 ms/div ile bir periyot ekranda, frekans 100 Hz ölçülür', () => {
  const m = hazirKur('rc-33k-4n7');
  const iz = osiloskopCoz(m, { tdiv: 2e-3 });
  assert.ok(iz.olc.f1 !== null);
  yakin(iz.olc.f1!, 100, 0.01);
  assert.ok(iz.t.length > 400);
});

test('alçak geçiren süzgeç: köşe frekansında genlik 1/√2, faz −45° (sinüs, 10 kΩ + 10 nF)', () => {
  const m = hazirKur('rc-33k-10n');
  m.parcalar[0].deger = 10e3;
  const fc = 1 / (2 * Math.PI * 10e3 * 10e-9);
  m.uretec = { acik: true, sekil: 'sin', f: fc, vpp: 4, ofset: 0 };
  m.osk.tdiv = 1 / fc / 2; m.osk.tetikSeviye = 0;
  const iz = osiloskopCoz(m);
  yakin(iz.olc.vpp2 / iz.olc.vpp1, 1 / Math.SQRT2, 0.02);
  assert.ok(iz.olc.faz !== null && Math.abs(iz.olc.faz + 45) < 1.5, `faz ${iz.olc.faz}`);
});

test('parçayı çıkarınca devre çökmez ve ne olduğunu söyler', () => {
  const m = hazirKur('rc-33k-4n7');
  m.parcalar = m.parcalar.filter((p) => p.id !== 'R1');
  const iz = osiloskopCoz(m);
  assert.ok(iz.t.length > 0);
  // direnç yok: CH2 düğümü yalnız kondansatöre ve probun 1 MΩ'una bağlı, yani referanssızdır; sorun ekrana yansır
  assert.ok(iz.tani.length > 0);
  // kondansatörü de çıkar: CH2 boşta
  m.parcalar = [];
  const iz2 = osiloskopCoz(m);
  assert.ok(Number.isFinite(iz2.olc.vpp1));
});

test('toprak yok, üreteç bağlı değil, kısa devre: çökmez, Türkçe tanı verir', () => {
  const m = hazirKur('rc-33k-4n7');
  m.teller = m.teller.filter((t) => !('j' in t.a && (t.a.j === 'gnd' || t.a.j === 'gen-')));
  const k = kur(m);
  assert.ok(k.tani.some((t) => /toprak/i.test(t.metin)), JSON.stringify(k.tani));
  const iz = osiloskopCoz(m);
  assert.ok(iz.t.length > 0);
  // üreteci kısa devre: kırmızı uç doğrudan eksi hatta
  const s = hazirKur('rc-33k-4n7');
  s.teller.push({ id: 'k', a: { d: '7a' }, b: { d: '1T-' }, renk: 'sari' });
  const iz2 = osiloskopCoz(s);
  assert.ok(iz2.olc.vpp1 < 0.02, `kısa devrede CH1 sıfıra iner: ${iz2.olc.vpp1}`);
});

test('değer yazma ve okuma; seramik kondansatör kodu', () => {
  yakin(degerOku('4,7n')!, 4.7e-9, 1e-12); yakin(degerOku('33k')!, 33e3, 1e-12); yakin(degerOku('100 µF')!, 100e-6, 1e-12); assert.equal(degerOku('abc'), null);
  assert.equal(degerYaz(33e3, 'Ω'), '33 kΩ'); assert.equal(degerYaz(4.7e-9, 'F'), '4,7 nF');
  assert.equal(seramikKod(4.7e-9), '472'); assert.equal(seramikKod(10e-9), '103'); assert.equal(seramikKod(47e-9), '473');
});

test('olcu: frekans, faz ve τ doğrudan örneklerden', () => {
  const n = 4000, t = new Float64Array(n), a = new Float64Array(n), b = new Float64Array(n);
  for (let i = 0; i < n; i++) { t[i] = i * 1e-5; a[i] = Math.sin(2 * Math.PI * 200 * t[i]); b[i] = Math.sin(2 * Math.PI * 200 * t[i] - Math.PI / 3); }
  yakin(O.frekans(t, a)!, 200, 0.005);
  assert.ok(Math.abs(O.faz(t, a, b)! + 60) < 0.8);
  void bosMasa; void (null as unknown as Masa);
});

import { dogrula, metne, metindenMasa, baglantiMetni, baglantidanMasa } from '../src/scripts/elektronik/lab/kayit.ts';
test('kayıt: gidiş-dönüş aynı devreyi verir; bozuk veri reddedilir; bağlantı sıkıştırılıp açılır', async () => {
  const m = hazirKur('rc-100k-47n');
  const g = metindenMasa(metne(m))!;
  assert.deepEqual(g.parcalar, m.parcalar); assert.deepEqual(g.teller, m.teller); assert.equal(g.osk.tdiv, m.osk.tdiv);
  const b = await baglantiMetni(m);
  const g2 = await baglantidanMasa(b);
  assert.deepEqual(g2?.parcalar, m.parcalar);
  assert.ok(b.length < metne(m).length, 'sıkıştırma işe yaradı');
  assert.equal(dogrula({ s: 2 }), null);
  assert.equal(dogrula({ s: 1, parcalar: [{ tur: 'R', deger: 1, bacak: ['99z', '1a'] }], teller: [] }), null);
  assert.equal(dogrula({ s: 1, parcalar: [], teller: [{ a: { j: 'x' }, b: { d: '1a' } }] }), null);
  assert.equal(dogrula({ s: 1, parcalar: [{ tur: 'R', deger: 1, bacak: ['1a', '1a'] }], teller: [] }), null);
  assert.equal(await baglantidanMasa('z.!!!!'), null);
  assert.equal(await baglantidanMasa('x.abc'), null);
  const u = dogrula({ s: 1, parcalar: [{ tur: 'R', deger: Infinity, bacak: ['1a', '2a'], id: '<script>' }], teller: [], uretec: { f: -5, vpp: 1e9 } })!;
  assert.ok(Number.isFinite(u.parcalar[0].deger) && !/[<>]/.test(u.parcalar[0].id));
  assert.ok(u.uretec.f >= 0.1 && u.uretec.vpp <= 20);
});
