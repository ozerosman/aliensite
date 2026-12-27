import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bosMasa, kur, type Masa } from '../src/scripts/elektronik/lab/devre.ts';
import { hazirKur } from '../src/scripts/elektronik/lab/hazir.ts';
import { dogrula, metindenMasa, metne } from '../src/scripts/elektronik/lab/kayit.ts';
import { multimetreOlc, SIGORTA_ESIK } from '../src/scripts/elektronik/lab/multimetre.ts';

const yakin = (a: number, b: number, e: number, m = '') =>
  assert.ok(Math.abs(a / b - 1) <= e, `${m} beklenen=${b}, okunan=${a}`);

function gucDevresi(v = 10, ilim = 1): Masa {
  const m = bosMasa();
  m.uretec.acik = false;
  m.kaynak = { acik: true, v, ilim };
  m.teller = [
    { id: 'w1', a: { j: 'ps+' }, b: { d: '7a' }, renk: 'kirmizi' },
    { id: 'w2', a: { j: 'ps-' }, b: { d: '1T-' }, renk: 'siyah' },
  ];
  return m;
}

test('gerilim bölücü: DC V doğru oranı ve ters polariteyi okur', () => {
  const m = gucDevresi(10, 1);
  m.parcalar = [
    { id: 'R1', tur: 'R', deger: 1e3, bacak: ['7b', '13b'] },
    { id: 'R2', tur: 'R', deger: 3e3, bacak: ['13c', '19c'] },
  ];
  m.teller.push({ id: 'w3', a: { d: '19a' }, b: { d: '19T-' }, renk: 'siyah' });
  m.mm = { kip: 'V', kirmizi: '13d', siyah: '19d', sigortaAtik: false };

  const s = multimetreOlc(m);
  assert.equal(s.bagli, true);
  assert.ok(s.deger !== null);
  // 3 kΩ || 10 MΩ ile 1 kΩ + 0,05 Ω kaynak direnci → ≈ 7,5 V
  yakin(s.deger!, 7.5, 1e-3, 'bölücü çıkış');

  // Probları ters çevir: −7,5 V
  m.mm = { kip: 'V', kirmizi: '19d', siyah: '13d', sigortaAtik: false };
  const ters = multimetreOlc(m);
  assert.ok(ters.deger !== null && ters.deger < 0);
  yakin(ters.deger!, -7.5, 1e-3, 'ters polarite');
  assert.ok(ters.ekran.startsWith('−'));
});

test('sinyal üreteci açıkken DC V kararlı hâl ortalamasını (2 V ofset) ölçer', () => {
  const m = hazirKur('rc-33k-4n7'); // kare dalga 100 Hz, 1 V – 3 V (ofset 2 V)
  m.mm = { kip: 'V', kirmizi: '7d', siyah: '19d', sigortaAtik: false };
  const s = multimetreOlc(m);
  assert.ok(s.deger !== null);
  yakin(s.deger!, 2.0, 0.02, 'kare dalga DC ortalaması');
});

test('iç direncin yüklemesi: 10 MΩ + 10 MΩ bölücüde 10 MΩ voltmetre V/2 yerine V/3 okur', () => {
  const m = gucDevresi(9, 1);
  m.parcalar = [
    { id: 'R1', tur: 'R', deger: 10e6, bacak: ['7b', '13b'] },
    { id: 'R2', tur: 'R', deger: 10e6, bacak: ['13c', '19c'] },
  ];
  m.teller.push({ id: 'w3', a: { d: '19a' }, b: { d: '19T-' }, renk: 'siyah' });
  m.mm = { kip: 'V', kirmizi: '13d', siyah: '19d', sigortaAtik: false };

  // Yüksüz: 9 V × 10M / (10M + 10M) = 4,5 V
  // 10 MΩ iç dirençle: R2 || 10M = 5M → 9 V × 5M / (10M + 5M) = 3,0 V
  const s = multimetreOlc(m);
  assert.ok(s.deger !== null);
  yakin(s.deger!, 3.0, 1e-4, '10 MΩ yükleme');
});

test('seri akım: 0,1 Ω şönt devreye girer, akım çözücüden gelir ve yanlış açık uç uyarısı vermez', () => {
  const m = gucDevresi(5, 1);
  // Devre 13. sütun ile 19. sütun arasında açık; ampermetre seri olarak kapatıyor
  m.parcalar = [{ id: 'R1', tur: 'R', deger: 100, bacak: ['7b', '13b'] }];
  m.teller.push({ id: 'w3', a: { d: '19a' }, b: { d: '19T-' }, renk: 'siyah' });
  m.mm = { kip: 'A', kirmizi: '13d', siyah: '19d', sigortaAtik: false };

  const K = kur(m);
  assert.ok(!K.tani.some((t) => t.metin.includes('açık uç')), `yanlış açık uç uyarısı: ${JSON.stringify(K.tani)}`);

  const s = multimetreOlc(m);
  assert.equal(s.sigortaAtik, false);
  assert.ok(s.deger !== null);
  // I = 5 V / (0,05 Ω + 100 Ω + 0,1 Ω)
  const beklenen = 5 / (0.05 + 100 + 0.1);
  yakin(s.deger!, beklenen, 1e-5, 'seri akım');

  // Ters polarite: negatif akım
  m.mm = { kip: 'A', kirmizi: '19d', siyah: '13d', sigortaAtik: false };
  const ters = multimetreOlc(m);
  assert.ok(ters.deger !== null);
  yakin(ters.deger!, -beklenen, 1e-5, 'ters seri akım');
});

test('sigorta: 9 V pile (rs = 1,7 Ω) paralel akım kipinde |I| > 0,5 A ile sigorta atar ve değiştirilene kadar atık kalır', () => {
  const m = bosMasa();
  m.uretec.acik = false;
  m.parcalar = [{ id: 'B1', tur: 'PIL', deger: 9, bacak: ['7b', '13b'] }];
  m.mm = { kip: 'A', kirmizi: '7d', siyah: '13d', sigortaAtik: false };

  // İlk ölçüm: 9 V / (1,7 Ω + 0,1 Ω) = 5 A > 0,5 A → sigorta atar
  const s1 = multimetreOlc(m);
  assert.equal(SIGORTA_ESIK, 0.5);
  assert.equal(s1.sigortaAtik, true);
  assert.equal(s1.yeniAtti, true);
  assert.equal(s1.deger, null);
  assert.equal(s1.ekran, 'SİGORTA');
  assert.ok(s1.tani.some((t) => t.tur === 'hata' && /sigorta/i.test(t.metin)));

  // Sigorta atık olarak işaretlendikten sonra şönt artık devrede değil (açık devre)
  m.mm.sigortaAtik = true;
  const K = kur(m);
  assert.equal(K.mm, null);
  const s2 = multimetreOlc(m);
  assert.equal(s2.sigortaAtik, true);
  assert.equal(s2.yeniAtti, false);
  assert.equal(s2.deger, null);
  assert.equal(s2.ekran, 'SİGORTA');

  // Sigorta değiştirilmeden kip değiştirip dönülse bile atık kalır
  m.mm.kip = 'V';
  assert.equal(multimetreOlc(m).sigortaAtik, true);
  m.mm.kip = 'A';
  assert.equal(multimetreOlc(m).ekran, 'SİGORTA');

  // Sigorta değiştirilip güvenli seri yükle tekrar ölçüm yapılır
  m.parcalar.push({ id: 'R1', tur: 'R', deger: 100, bacak: ['7c', '19c'] });
  m.mm = { kip: 'A', kirmizi: '19d', siyah: '13d', sigortaAtik: false };
  const s3 = multimetreOlc(m);
  assert.equal(s3.sigortaAtik, false);
  assert.ok(s3.deger !== null);
  yakin(s3.deger!, 9 / (1.7 + 100 + 0.1), 1e-4, 'sigorta sonrası seri akım');
});

test('varsayılan güç kaynağı (0,1 A sınır) akım kipinde sigortayı attırmaz, ~100 mA okur ve sınır uyarısı verir', () => {
  const m = gucDevresi(5, 0.1);
  m.mm = { kip: 'A', kirmizi: '7d', siyah: '1T-', sigortaAtik: false };

  const s = multimetreOlc(m);
  assert.equal(s.sigortaAtik, false);
  assert.equal(s.kaynakCC, true);
  assert.ok(s.deger !== null);
  yakin(s.deger!, 0.1, 1e-3, 'CC akımı 100 mA');
  assert.ok(s.alt.includes('Kaynak akım sınırına dayandı') || s.tani.some((t) => t.metin.includes('Kaynak akım sınırına dayandı')));
});

test('direnç ölçümü: tek başına duran 1 MΩ direnç %1 içinde okunur, açık uçlar OL verir', () => {
  const m = bosMasa();
  // bosMasa'da uretec.acik=true ama tel yok (devrede değil); tek başına 1 MΩ direnç
  m.parcalar = [{ id: 'R1', tur: 'R', deger: 1e6, bacak: ['7b', '13b'] }];
  m.mm = { kip: 'ohm', kirmizi: '7d', siyah: '13d', sigortaAtik: false };

  const s = multimetreOlc(m);
  assert.equal(s.ol, false);
  assert.equal(s.enerjili, false);
  assert.ok(s.deger !== null);
  yakin(s.deger!, 1e6, 0.01, '1 MΩ tek başına direnç');

  // Paralel iki 10 kΩ direnç → 5 kΩ (ayrı formül yok, cozucu.ts çözüyor)
  m.parcalar = [
    { id: 'R1', tur: 'R', deger: 10e3, bacak: ['7b', '13b'] },
    { id: 'R2', tur: 'R', deger: 10e3, bacak: ['7c', '13c'] },
  ];
  const sp = multimetreOlc(m);
  assert.ok(sp.deger !== null);
  yakin(sp.deger!, 5e3, 1e-4, 'paralel direnç');

  // Açık uçlar → OL
  m.mm = { kip: 'ohm', kirmizi: '7d', siyah: '25d', sigortaAtik: false };
  const acik = multimetreOlc(m);
  assert.equal(acik.ol, true);
  assert.equal(acik.deger, null);
  assert.equal(acik.ekran, 'OL');
});

test('dirençte kaynak, üreteç ya da pil devredeyse uyarı verir ve sayı göstermez', () => {
  // 1) Güç kaynağı açık ve bağlı
  const m1 = gucDevresi(5, 0.1);
  m1.parcalar = [{ id: 'R1', tur: 'R', deger: 1e3, bacak: ['7b', '13b'] }];
  m1.mm = { kip: 'ohm', kirmizi: '7d', siyah: '13d', sigortaAtik: false };
  const r1 = multimetreOlc(m1);
  assert.equal(r1.enerjili, true);
  assert.equal(r1.deger, null);
  assert.equal(r1.ekran, '—');
  assert.ok(r1.tani.some((t) => t.tur === 'uyari'));

  // Güç kaynağı kapatılınca direnç okunur
  m1.kaynak.acik = false;
  const r1Kapali = multimetreOlc(m1);
  assert.equal(r1Kapali.enerjili, false);
  yakin(r1Kapali.deger!, 1e3, 1e-4, 'kaynak kapalıyken direnç');

  // 2) Hazır RC devresinde üreteç açık ve bağlı
  const m2 = hazirKur('rc-33k-4n7');
  m2.mm = { kip: 'ohm', kirmizi: '7d', siyah: '13d', sigortaAtik: false };
  const r2 = multimetreOlc(m2);
  assert.equal(r2.enerjili, true);
  assert.equal(r2.deger, null);
  assert.equal(r2.ekran, '—');

  // 3) Tahtada pil var
  const m3 = bosMasa();
  m3.parcalar = [
    { id: 'B1', tur: 'PIL', deger: 9, bacak: ['1b', '7b'] },
    { id: 'R1', tur: 'R', deger: 2.2e3, bacak: ['15b', '21b'] },
  ];
  m3.mm = { kip: 'ohm', kirmizi: '15d', siyah: '21d', sigortaAtik: false };
  const r3 = multimetreOlc(m3);
  assert.equal(r3.enerjili, true);
  assert.equal(r3.deger, null);
  assert.equal(r3.ekran, '—');
});

test('süreklilik (Bip): düşük dirençte iletim var, yüksek direnç ve açıkta yok, emoji yok', () => {
  const m = bosMasa();
  m.parcalar = [{ id: 'R1', tur: 'R', deger: 10, bacak: ['7b', '13b'] }];
  m.mm = { kip: 'bip', kirmizi: '7d', siyah: '13d', sigortaAtik: false };
  const r1 = multimetreOlc(m);
  assert.equal(r1.surekli, true);
  assert.ok(r1.alt.includes('Bip'));
  assert.ok(!/\p{Extended_Pictographic}/u.test(r1.ekran + r1.alt));

  m.parcalar[0].deger = 1e3;
  const r2 = multimetreOlc(m);
  assert.equal(r2.surekli, false);

  m.mm = { kip: 'bip', kirmizi: '7d', siyah: '25d', sigortaAtik: false };
  const r3 = multimetreOlc(m);
  assert.equal(r3.surekli, false);
  assert.equal(r3.ol, true);
  assert.equal(r3.ekran, 'OL');
});

test('kayıt doğrulama: multimetre durumu korunur ve geçersiz alanlar temizlenir', () => {
  const m = hazirKur('rc-33k-4n7');
  m.mm = { kip: 'A', kirmizi: '7d', siyah: '13d', sigortaAtik: true };
  const geri = metindenMasa(metne(m))!;
  assert.deepEqual(geri.mm, m.mm);

  const bozuk = dogrula({
    s: 1, parcalar: [], teller: [],
    mm: { kip: 'gecersiz', kirmizi: '99z', siyah: '7a', sigortaAtik: 'evet' },
  })!;
  assert.deepEqual(bozuk.mm, { kip: 'V', kirmizi: null, siyah: '7a', sigortaAtik: false });
});
