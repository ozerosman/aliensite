// Eratosthenes (v0.49.0) hesap katmanı: sayılar sayfadaki iddialarla birebir aynı olmalı.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  cagMO, yazGunu, ogleZenit, sehir, meridyenUzakligi, buyukDaire, cevre, eratosthenesSonucu, hataButcesi,
  duzGuneYuksekligi, ucuncuSehir, duzGunOzeti, duzGunesi, kureGunesi, kuyuPenceresi, syeneDonencedeYil, syeneDonenceFarki,
  kendinOlc, golge, ogleSaati, yerelSaat, hesaplananGolge, GERCEK_MERIDYEN_CEVRESI,
} from '../src/scripts/kadim/eratosthenes-geo.ts';
import { gunesDurumu } from '../src/scripts/kadim/uruk-geo.ts';

const yakin = (a: number, b: number, e: number) => assert.ok(Math.abs(a - b) <= e, `${a} ≉ ${b} (±${e})`);
const cag = cagMO(240);
const yaz = yazGunu(cag);

test('MÖ 240: eğiklik ~23,72°, yaz gündönümü ekinoksun ~94 gün sonrası', () => {
  yakin(cag.egiklik, 23.7243, 0.001);
  yakin(yaz, 94.05, 0.3);
  yakin(gunesDurumu(cag, yaz).sapma, cag.egiklik, 0.01);
});

test('öğle zenit uzaklıkları: Syene 0,37°, İskenderiye 7,48°; fark enlem farkı', () => {
  yakin(ogleZenit(cag, yaz, sehir('syene').enlem), 0.365, 0.02);
  yakin(ogleZenit(cag, yaz, sehir('iskenderiye').enlem), 7.476, 0.02);
  yakin(sehir('iskenderiye').enlem - sehir('syene').enlem, 7.1112, 0.001);
});

test('uzaklıklar: meridyen 790,7 km, büyük daire 843,4 km', () => {
  yakin(meridyenUzakligi(24.0889, 31.2001), 790.7, 0.5);
  yakin(buyukDaire(sehir('syene'), sehir('iskenderiye')), 843.4, 1.5);
});

test('Eratosthenes: 250 000 stadyon → 39 375 km (157,5 m) ve 46 250 km (185 m)', () => {
  const t = eratosthenesSonucu();
  yakin(t.km157, 39375, 0.5);
  yakin(t.km185, 46250, 0.5);
  yakin(t.hata157, -1.58, 0.05);
  yakin(t.hata185, 15.6, 0.1);
});

test('hata bütçesi: dönence −%4,8, boylam +%6,7, çap ±%3,8, stadyon +%17,5', () => {
  const b = Object.fromEntries(hataButcesi(cag, yaz).map((k) => [k.id, k.yuzde]));
  yakin(b.donence, -4.8, 0.2);
  yakin(b.boylam, 6.7, 0.2);
  yakin(b.cap, 3.8, 0.2);
  yakin(b.stadyon, 17.46, 0.05);
});

test('çevre formülü: 7,2° ve 5000 stadyon → 250 000 stadyon', () => {
  yakin(cevre(7.2, 5000), 250000, 1e-6);
});

test('düz model: iki şehirden Güneş yüksekliği ~6340 km', () => {
  const z1 = ogleZenit(cag, yaz, sehir('iskenderiye').enlem);
  const z2 = ogleZenit(cag, yaz, sehir('syene').enlem);
  const h = duzGuneYuksekligi(z1, z2, meridyenUzakligi(24.0889, 31.2001));
  yakin(h, 6338, 120);
});

test('üçüncü şehir: yakınlar ayırt edilemez (<0,5°), uzaklar ayrışır (>5°)', () => {
  for (const id of ['meroe', 'rodos', 'bizans', 'ankara']) {
    const u = ucuncuSehir(cag, yaz, id, 0.2);
    assert.ok(u.fark < 0.5, `${id} fark ${u.fark}`);
    assert.ok(u.ayirtEdilemez, id);
  }
  for (const id of ['tromso', 'kaptown']) {
    const u = ucuncuSehir(cag, yaz, id, 0.2);
    assert.ok(u.fark > 5, `${id} fark ${u.fark}`);
    assert.ok(!u.ayirtEdilemez, id);
  }
  yakin(ucuncuSehir(cag, yaz, 'meroe', 0.2).fark, 0.01, 0.05);
  yakin(ucuncuSehir(cag, yaz, 'kaptown', 0.2).fark, 12.3, 0.3);
});

test('günü akıt: kürede Güneş batar, düz modelde ufka hiç inmez ve çapı ~2–3 kat değişir', () => {
  const al = sehir('iskenderiye');
  const h = 6338;
  const sapma = gunesDurumu(cag, yaz).sapma;
  let kureMin = 90;
  for (let s = 0; s <= 24; s += 0.1) kureMin = Math.min(kureMin, kureGunesi(cag, yaz, s, al.enlem).yuk);
  assert.ok(kureMin < -20, 'küre: gece Güneş ufkun altında');
  const o = duzGunOzeti(h, sapma, al.enlem);
  assert.ok(o.minYuk > 20 && o.minYuk < 30, `düz en alçak ${o.minYuk}`);
  assert.ok(o.oran > 2 && o.oran < 3, `çap oranı ${o.oran}`);
  yakin(duzGunesi(h, sapma, al.enlem, 0).cap, 0.533, 1e-9);
  // öğlede güneş güneyde (180°) olmalı; öğleden sonra batıya (>180°).
  yakin(duzGunesi(h, sapma, al.enlem, 0).yon, 180, 0.01);
  assert.ok(duzGunesi(h, sapma, al.enlem, 30).yon > 180);
});

test('kuyu penceresi: genişlik ve derinlik gün sayısını belirler', () => {
  const sy = sehir('syene').enlem;
  const dar = kuyuPenceresi(cag, sy, 1, 20);
  const genis = kuyuPenceresi(cag, sy, 2, 10);
  assert.ok(genis.gun > dar.gun);
  const kuyu = kuyuPenceresi(cag, sy, 1, 10);
  assert.ok(kuyu.gun > 30 && kuyu.gun < 70, `gün ${kuyu.gun}`);
  assert.ok(kuyu.aralik && Math.abs(kuyu.aralik[0] + kuyu.aralik[1]) < 4, 'gündönümü çevresinde simetrik');
  assert.equal(kuyuPenceresi(cag, sy, 0.001, 1000).gun, 0, 'çok dar-derin kuyu: Güneş çapı bile sığmaz');
});

test('Syene dönencenin 0,37° kuzeyinde (MÖ 240); dönencede olduğu yıl bin yıllar önce', () => {
  yakin(syeneDonenceFarki(-240), 0.365, 0.02);
  const y = syeneDonencedeYil(-6000, -240);
  assert.ok(y !== null && y < -2500 && y > -4500, `yıl ${y}`);
});

test('kendin ölç: Ankara–Asvan gölgeleri modelden → çevre ~40 000 km civarı', () => {
  const an = sehir('ankara');
  const sy = sehir('syene');
  const g1 = hesaplananGolge(cag, yaz, sy.enlem, 1)!;
  const g2 = hesaplananGolge(cag, yaz, an.enlem, 1)!;
  const s = kendinOlc({ cubuk1: 1, golge1: g1, cubuk2: 1, golge2: g2, uzaklik: buyukDaire(sy, an) })!;
  assert.ok(Math.abs(s.hata) < 5, `hata ${s.hata}`);
  assert.equal(kendinOlc({ cubuk1: 0, golge1: 1, cubuk2: 1, golge2: 1, uzaklik: 100 }), null);
  assert.equal(kendinOlc({ cubuk1: 1, golge1: 0.5, cubuk2: 1, golge2: 0.5, uzaklik: 100 }), null, 'açı farkı yoksa sonuç yok');
});

test('yerel saat ve öğle saati tutarlı: öğlede güneş en yüksekte', () => {
  const sy = sehir('syene');
  const s0 = ogleSaati(cag, yaz);
  const yuk = (s: number) => golge(cag, yaz, s, sy.enlem).yuk;
  assert.ok(yuk(s0) >= yuk(s0 - 0.05) && yuk(s0) >= yuk(s0 + 0.05));
  yakin(yerelSaat(12, 29.9187), 12 + (29.9187 - 32.8998) / 15, 1e-9);
  assert.ok(GERCEK_MERIDYEN_CEVRESI > 40000);
});
