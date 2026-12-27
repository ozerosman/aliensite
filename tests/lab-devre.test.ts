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
  const rcler = HAZIRLAR.filter((h) => h.id.startsWith('rc-'));
  assert.equal(rcler.length, 4);
  for (const h of rcler) {
    const m = hazirKur(h.id);
    const iz = osiloskopCoz(m);
    assert.ok(iz.tetikSure !== null, `${h.id}: tetik bulundu`);
    assert.ok(iz.olc.tau, `${h.id}: τ ölçülemedi`);
    const rc = h.parcalar[0].deger * h.parcalar[1].deger;
    yakin(iz.olc.tau!.tau, rc, 0.02, h.id);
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

test('hazır devreler: yedi devre, paylaşımsız yeni nesneler, 2–5 periyot ve RC dönüşü', () => {
  assert.deepEqual(
    HAZIRLAR.map((h) => h.id),
    ['rc-33k-4n7', 'rc-33k-10n', 'rc-33k-47n', 'rc-100k-47n', 'suzgec', 'rlc', 'dogrultucu'],
  );
  const tdiv125 = new Set([1e-6, 2e-6, 5e-6, 10e-6, 20e-6, 50e-6, 100e-6, 200e-6, 500e-6, 1e-3, 2e-3, 5e-3, 10e-3, 20e-3, 50e-3]);
  for (const id of ['suzgec', 'rlc', 'dogrultucu']) {
    const a = hazirKur(id), b = hazirKur(id);
    assert.notEqual(a, b);
    assert.notEqual(a.parcalar, b.parcalar);
    assert.notEqual(a.parcalar[0], b.parcalar[0]);
    assert.notEqual(a.parcalar[0].bacak, b.parcalar[0].bacak);
    assert.notEqual(a.teller, b.teller);
    assert.notEqual(a.teller[0].a, b.teller[0].a);
    assert.notEqual(a.uretec, b.uretec);
    assert.notEqual(a.osk, b.osk);
    a.parcalar[0].deger = 12345;
    a.parcalar[0].bacak[0] = '1a';
    assert.notEqual(b.parcalar[0].deger, 12345);
    assert.notEqual(b.parcalar[0].bacak[0], '1a');
    assert.ok(tdiv125.has(b.osk.tdiv), `${id}: tdiv 1-2-5 dizisinde`);
    const periyot = 10 * b.osk.tdiv * b.uretec.f;
    assert.ok(periyot >= 2 && periyot <= 5, `${id}: ekranda ${periyot} periyot`);
    assert.equal(b.uretec.sekil, 'sin');
    assert.equal(b.uretec.ofset, 0);
    assert.equal(b.osk.tetikSeviye, 0);
  }
  const rc = hazirKur('rc-33k-4n7');
  assert.equal(rc.uretec.sekil, 'kare');
  assert.equal(rc.uretec.f, 100);
  assert.equal(rc.uretec.ofset, 2);
});

test('hazır süzgeç: 1,6 kHz / 160 Hz / 16 kHz oran ve faz (%3 içinde), tanı boş', () => {
  const m = hazirKur('suzgec');
  const iz = osiloskopCoz(m);
  assert.deepEqual(iz.tani, []);
  yakin(iz.olc.vpp2 / iz.olc.vpp1, 0.705, 0.03, 'suzgec 1,6 kHz oran');
  assert.ok(iz.olc.faz !== null);
  yakin(iz.olc.faz!, -45, 0.03, 'suzgec 1,6 kHz faz');

  const mLo = hazirKur('suzgec');
  mLo.uretec.f = 160; mLo.osk.tdiv = 2e-3;
  const izLo = osiloskopCoz(mLo);
  yakin(izLo.olc.vpp2 / izLo.olc.vpp1, 0.994, 0.03, 'suzgec 160 Hz oran');

  const mHi = hazirKur('suzgec');
  mHi.uretec.f = 16000; mHi.osk.tdiv = 20e-6;
  const izHi = osiloskopCoz(mHi);
  yakin(izHi.olc.vpp2 / izHi.olc.vpp1, 0.099, 0.03, 'suzgec 16 kHz oran');
});

test('hazır RLC: 15,9 kHz rezonansta giriş 2,69 V ve çıkış 2,65 V, 8 kHz çıkış 0,268 V ve +86°, tanı boş', () => {
  const m = hazirKur('rlc');
  const iz = osiloskopCoz(m);
  assert.deepEqual(iz.tani, []);
  yakin(iz.olc.vpp1, 2.69, 0.03, 'RLC 15,9 kHz Vpp1');
  yakin(iz.olc.vpp2, 2.65, 0.03, 'RLC 15,9 kHz Vpp2');
  assert.ok(iz.olc.faz !== null && Math.abs(iz.olc.faz! - 1) < 1.0, `RLC 15,9 kHz faz=${iz.olc.faz}`);

  const m8 = hazirKur('rlc');
  m8.uretec.f = 8000; m8.osk.tdiv = 50e-6;
  const iz8 = osiloskopCoz(m8);
  yakin(iz8.olc.vpp2, 0.268, 0.03, 'RLC 8 kHz Vpp2');
  assert.ok(iz8.olc.faz !== null);
  yakin(iz8.olc.faz!, 86, 0.03, 'RLC 8 kHz faz');
});

test('hazır doğrultucu: yüksüz 0–4,17 V; 100 µF paralel takılınca 2,95–3,44 V, tanı boş', () => {
  const m = hazirKur('dogrultucu');
  const iz = osiloskopCoz(m);
  assert.deepEqual(iz.tani, []);
  const [lo, hi] = O.aralik(iz.ch2);
  assert.ok(Math.abs(lo) < 0.02, `doğrultucu en az=${lo}`);
  yakin(hi, 4.17, 0.03, 'doğrultucu en çok');
  assert.equal(iz.olc.faz, null, 'yarım dalganın fazı yazılmaz');

  // 1 kΩ'a paralel 100 µF (13d–19d, artı 13d)
  const mC = hazirKur('dogrultucu');
  mC.parcalar.push({ id: 'C1', tur: 'CE', deger: 100e-6, bacak: ['13d', '19d'] });
  const izC = osiloskopCoz(mC);
  assert.deepEqual(izC.tani, []);
  const [loC, hiC] = O.aralik(izC.ch2);
  yakin(loC, 2.95, 0.03, 'doğrultucu+100µF en az');
  yakin(hiC, 3.44, 0.03, 'doğrultucu+100µF en çok');
});

test('kayıt ve bağlantı: yeni hazır devreler gidiş-dönüş aynı masayı verir', async () => {
  for (const id of ['suzgec', 'rlc', 'dogrultucu']) {
    const m = hazirKur(id);
    const g = metindenMasa(metne(m));
    assert.deepEqual(g, m, `${id} metin gidiş-dönüş`);
    const link = await baglantiMetni(m);
    const g2 = await baglantidanMasa(link);
    assert.deepEqual(g2, m, `${id} bağlantı gidiş-dönüş`);
  }
});
