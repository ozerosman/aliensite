import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ayristir,
  yaz,
  topla,
  carp,
  toplaAdim,
  carpAdim,
  kesirAc,
  sonluMu,
  duzgunMu,
  bolenSayisi,
  isaretDuzeni,
  civiSayisi,
  buyuklukAdaylari,
  karekokAlt,
  kes,
  ybcOzeti,
  babilYontemi,
  deger,
  tamsayidan,
  esitMi,
  YBC,
  satirDuzeni,
  ondaliktan,
  onluAcilim,
  carpanlar,
} from '../src/scripts/kadim/altmis.ts';

const A = (s: string) => ayristir(s)!;

test('ayrıştırma ve yazma gidiş-dönüş', () => {
  for (const s of ['1;24,51,10', '0;7,30', '42;25,35', '1,1', '59', '1,0;30']) assert.equal(yaz(A(s)), s);
  assert.equal(yaz(A('3661')), '1,1,1');
  assert.equal(ayristir('60,1'), null);
  assert.equal(ayristir('1;60'), null);
  assert.equal(ayristir('abc'), null);
  assert.equal(ayristir(''), null);
  assert.equal(yaz(A('1;0,0')), '1');
});

test('değer: 1;24,51,10 ≈ 1,41421296', () => {
  assert.ok(Math.abs(deger(A('1;24,51,10')) - 1.4142129629629) < 1e-12);
  assert.equal(deger(A('1,1,1')), 3661);
});

test('toplama: elde 59 + 1 → 1,0', () => {
  assert.equal(yaz(topla(A('59'), A('1'))), '1,0');
  assert.equal(yaz(topla(A('0;30'), A('0;30'))), '1');
  assert.equal(yaz(topla(A('1;24,51,10'), A('0;35,8,50'))), '2');
});

test('toplama adımları: sütun sütun elde', () => {
  const { sutunlar, sonuc } = toplaAdim(A('59;59'), A('0;1'));
  assert.equal(yaz(sonuc), '1,0');
  assert.equal(sutunlar[0].toplam, 60);
  assert.equal(sutunlar[0].yazilan, 0);
  assert.equal(sutunlar[0].giden, 1);
  assert.equal(sutunlar[1].geleneElde, 1);
  assert.equal(sutunlar.length, 2);
});

test('çarpma: 30 × 1;24,51,10 = 42;25,35 (tabletteki köşegen)', () => {
  assert.equal(yaz(carp(A('30'), A('1;24,51,10'))), '42;25,35');
});

test('çarpma adımları kısmi çarpımların toplamıdır', () => {
  const a = A('1;24,51,10');
  const b = A('2,30;30');
  const { kismi, sonuc } = carpAdim(a, b);
  let t = tamsayidan(0);
  for (const k of kismi) t = topla(t, k.sonuc);
  assert.ok(esitMi(t, sonuc));
  assert.ok(esitMi(sonuc, carp(a, b)));
  assert.equal(kismi.length, 3);
});

test('ondalık denk: 3661 ve 3661 × 1 / ters', () => {
  assert.equal(yaz(carp(A('1,1,1'), A('1'))), '1,1,1');
  assert.equal(yaz(carp(A('2'), A('30'))), '1,0');
});

test('1/n açılımı: 1/8 = 0;7,30, 1/9 = 0;6,40, 1/7 tekrarlı', () => {
  const s = kesirAc(1n, 8n);
  assert.equal(yaz(s.alt), '0;7,30');
  assert.equal(s.sonlu, true);
  assert.equal(yaz(kesirAc(1n, 9n).alt), '0;6,40');
  const y = kesirAc(1n, 7n);
  assert.equal(y.sonlu, false);
  assert.equal(y.periyot, 3);
  assert.equal(y.baslangic, 0);
  assert.equal(yaz(kesirAc(1n, 7n, 6).alt), '0;8,34,17,8,34,17');
});

test('1/n tekrarı enCok sınırından sonra da bulunur', () => {
  const y = kesirAc(1n, 13n, 2); // periyot 4 > 2 basamak (60 mod 13 = 8, 8^4 = 1 mod 13)
  assert.equal(y.sonlu, false);
  assert.equal(y.periyot, 4);
  assert.equal(yaz(y.alt), '0;4,36');
});

test('sonlu mu: 60 ve 10 tabanı', () => {
  assert.equal(sonluMu(8, 60), true);
  assert.equal(sonluMu(9, 60), true);
  assert.equal(sonluMu(7, 60), false);
  assert.equal(sonluMu(9, 10), false);
  assert.equal(sonluMu(8, 10), true);
  assert.equal(sonluMu(3, 10), false);
  assert.equal(sonluMu(81, 60), true);
  assert.equal(sonluMu(1, 60), true);
  assert.equal(duzgunMu(16), true);
  assert.equal(duzgunMu(14), false);
});

test('bölen sayısı: 60 → 12, 10 → 4', () => {
  assert.equal(bolenSayisi(60), 12);
  assert.equal(bolenSayisi(10), 4);
});

test('çivi işaretleri', () => {
  assert.deepEqual(isaretDuzeni(0), { on: 0, satirlar: [] });
  assert.deepEqual(isaretDuzeni(1), { on: 0, satirlar: [1] });
  assert.deepEqual(isaretDuzeni(59), { on: 5, satirlar: [3, 3, 3] });
  assert.equal(civiSayisi(59), 14);
  assert.equal(civiSayisi(24), 2 + 4);
  assert.throws(() => isaretDuzeni(60));
  for (let i = 1; i <= 59; i++) assert.equal(civiSayisi(i), Math.floor(i / 10) + (i % 10));
});

test('büyüklük belirsizliği: 1 ve 60 aynı yazı', () => {
  const adaylar = buyuklukAdaylari(A('1'), -1, 1);
  assert.deepEqual(
    adaylar.map((x) => x.deger),
    [1 / 60, 1, 60],
  );
});

test('√2 60 tabanında: 1;24,51,10,7,46,6', () => {
  assert.equal(yaz(karekokAlt(2n, 1n, 6)), '1;24,51,10,7,46,6');
});

test('YBC 7289: fark ve yuvarlama', () => {
  const o = ybcOzeti();
  assert.ok(o.mutlakFark < 0 && Math.abs(o.mutlakFark) < 6.1e-7 && Math.abs(o.mutlakFark) > 5.9e-7);
  assert.ok(Math.abs(o.goreliFark) < 4.3e-7 && Math.abs(o.goreliFark) > 4.2e-7);
  assert.ok(Math.abs(o.mutlakFark) < o.yuvarlamaSiniri);
  assert.equal(o.yuvarlamayaEsit, true);
  assert.equal(o.kosegenTutarli, true);
  assert.ok(Math.abs(o.kosegenDeger - 42.426388888) < 1e-6);
  assert.ok(Math.abs(o.kosegenGercek - 42.4264068711) < 1e-9);
});

test('kes: 577/408 ilk üç basamağı tabletle aynı, dördüncüde ayrılır', () => {
  const a = kesirAc(577n, 408n, 6).alt;
  assert.equal(yaz(a), '1;24,51,10,35,17,38');
  assert.ok(esitMi(kes(a, 3).kesilmis, YBC.oran));
  assert.ok(!esitMi(kes(a, 4).kesilmis, kes(karekokAlt(2n, 1n, 6), 4).kesilmis));
});

test('Babil yöntemi: 3/2 → 17/12 → 577/408 → 665857/470832', () => {
  const b = babilYontemi(3n, 2n, 3);
  assert.deepEqual(
    b.map((x) => `${x.pay}/${x.payda}`),
    ['3/2', '17/12', '577/408', '665857/470832'],
  );
  assert.equal(yaz(b[1].alt), '1;25');
  assert.ok(Math.abs(b[2].hata) < 2.2e-6 && Math.abs(b[2].hata) > 2.1e-6);
  assert.ok(Math.abs(b[3].hata) < 1e-11);
  // her adımda hata kabaca karesine iner
  assert.ok(Math.abs(b[2].hata) < Math.abs(b[1].hata) ** 1.5);
});

test('satır düzeni ve ondalık girdi', () => {
  assert.deepEqual(satirDuzeni(7), [4, 3]);
  assert.deepEqual(satirDuzeni(0), []);
  assert.throws(() => satirDuzeni(10));
  assert.equal(yaz(ondaliktan('3661')!.alt), '1,1,1');
  const y = ondaliktan('1.5')!;
  assert.equal(yaz(y.alt), '1;30');
  assert.equal(y.tam, true);
  const u = ondaliktan('0.1')!; // 1/10 = 0;6 tam
  assert.equal(yaz(u.alt), '0;6');
  const v = ondaliktan('0.123456789')!; // payda 10^9: 60 tabanında 9 basamak ister, 6'da kırpılır
  assert.equal(v.tam, false);
  assert.equal(ondaliktan('0.3333')!.tam, true); // 10'un her kuvveti 60'ın kuvvetini böler: sonlu ondalık 60'ta da sonlu
  assert.equal(ondaliktan('a'), null);
});

test('10 tabanı açılımı', () => {
  const a = onluAcilim(8);
  assert.deepEqual(a.basamaklar, [1, 2, 5]);
  assert.equal(a.sonlu, true);
  const b = onluAcilim(7);
  assert.equal(b.sonlu, false);
  assert.equal(b.periyot, 6);
  assert.deepEqual(b.basamaklar.slice(0, 6), [1, 4, 2, 8, 5, 7]);
  assert.equal(onluAcilim(3).periyot, 1);
  assert.deepEqual(carpanlar(60), [2, 2, 3, 5]);
  assert.deepEqual(carpanlar(97), [97]);
});

import { bilimsel, sabit } from '../src/scripts/kadim/sayi-yazi.ts';
import { basamakCiz, enBuyukHucre } from '../src/scripts/kadim/civi-cizim.ts';

test('bilimsel yazım', () => {
  assert.equal(bilimsel(-5.994e-7), '−6,0×10⁻⁷');
  assert.equal(bilimsel(4.238e-7), '4,2×10⁻⁷');
  assert.equal(sabit(1.4142129629, 8), '1,41421296');
});

test('çivi çizimi: her basamak için çivi sayısı kadar çokgen', () => {
  for (let b = 0; b <= 59; b++) {
    const h = basamakCiz(b);
    const n = (h.svg.match(/class="civi"/g) ?? []).length;
    const bekle = Math.floor(b / 10) + (b % 10);
    assert.equal(n, bekle, `basamak ${b}`);
    assert.ok(h.g >= 0 && h.y >= 0);
  }
  const en = enBuyukHucre();
  for (let b = 0; b <= 59; b++) {
    const h = basamakCiz(b);
    assert.ok(h.g <= en.g + 1e-9 && h.y <= en.y + 1e-9, `basamak ${b} sığmıyor`);
  }
});
