// Kadim Dünya zaman çizgisi hesabı (v0.18): ölçekler, etiket yerleşimi, radyokarbon.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BUGUN,
  konum,
  centikler,
  yilOnce,
  ortaMO,
  yilYazi,
  aralikYazi,
  yilOnceYazi,
  c14Kalan,
  c14Olculen,
  c14Oku,
  satirlariAta,
  YARI_OMUR,
  type ZamanNokta,
} from '../src/scripts/kadim/zaman.ts';

const EN = 12000;

test('bugün sağ uçta, en eski sol uçta; iki ölçekte de', () => {
  for (const o of ['dogrusal', 'log'] as const) {
    assert.equal(konum(0, o, EN), 1);
    assert.ok(Math.abs(konum(EN, o, EN)) < 1e-12);
  }
});

test('her iki ölçekte de sıra korunur: daha eski olan daha solda', () => {
  for (const o of ['dogrusal', 'log'] as const) {
    let onceki = Infinity;
    for (let y = 0; y <= EN; y += 100) {
      const x = konum(y, o, EN);
      assert.ok(x <= onceki + 1e-12, `${o}: ${y} yıl önce sıra bozuldu`);
      onceki = x;
    }
  }
});

test('doğrusalda Göbeklitepe–Giza boşluğu Giza–bugün boşluğundan büyük görünür; logaritmikte tersine döner', () => {
  const gt = yilOnce(9530); // D yapısı sıvasının ortası
  const giza = yilOnce(2560);
  const d = (a: number, b: number, o: 'dogrusal' | 'log') => Math.abs(konum(a, o, EN) - konum(b, o, EN));
  assert.ok(d(gt, giza, 'dogrusal') > d(giza, 0, 'dogrusal'), 'doğrusal: ilk boşluk büyük');
  assert.ok(d(gt, giza, 'log') < d(giza, 0, 'log'), 'log: ilk boşluk küçük');
  // sayısal: 7.000 yıl ve 4.600 yıl
  const oran = (gt - giza) / giza;
  assert.ok(oran > 1.4 && oran < 1.6, `oran ${oran.toFixed(2)}`);
});

test('çentikler: bugünle başlar, en çok sınırda biter', () => {
  const d = centikler('dogrusal', EN);
  assert.equal(d[0], 0);
  assert.equal(d[d.length - 1], 12000);
  const l = centikler('log', EN);
  assert.deepEqual(l, [0, 100, 300, 1000, 3000, 10000]);
});

test('yıl yazımı: MÖ, MS, aralık', () => {
  assert.equal(yilYazi(9745), 'MÖ 9.745');
  assert.equal(yilYazi(-2026), 'MS 2.026');
  assert.equal(aralikYazi(9745, 9314), 'MÖ 9.745–9.314');
  assert.equal(aralikYazi(2560), 'MÖ 2.560');
  assert.equal(yilOnceYazi(11555), '11.550 yıl önce');
  assert.equal(yilOnceYazi(0), 'bugün');
  assert.equal(yilOnce(2560), 2560 + BUGUN);
});

test('¹⁴C: yarı ömürde yarısı kalır, iki yarı ömürde dörtte biri', () => {
  assert.ok(Math.abs(c14Kalan(YARI_OMUR) - 0.5) < 1e-12);
  assert.ok(Math.abs(c14Kalan(2 * YARI_OMUR) - 0.25) < 1e-12);
  assert.equal(c14Kalan(0), 1);
});

test('¹⁴C: konvansiyonel yaş 5568 için ölçülen oran 1/2 (Libby yarı ömrü)', () => {
  assert.ok(Math.abs(c14Olculen(5568) - 0.5) < 1e-12);
  // Göbeklitepe D sıvası: 9984 BP → modern standardın ~%28,9'u
  assert.ok(Math.abs(c14Olculen(9984) - 0.2886) < 0.001);
});

test('D yapısı sıvası: ölçülen ¹⁴C, takvim yaşından beklenenden fazla (atmosfer o zaman ¹⁴C bakımından zengindi)', () => {
  const d: ZamanNokta = {
    id: 'd',
    kisa: 'D',
    ad: 'D',
    bas: 9745,
    bit: 9314,
    etiket: 'bulgu',
    cumle: '',
    c14: { bp: 9984, sapma: 42 },
  };
  const o = c14Oku(d)!;
  assert.ok(o.takvimYasi > 11400 && o.takvimYasi < 11600, `takvim yaşı ${o.takvimYasi}`);
  assert.ok(Math.abs(o.beklenen - 0.249) < 0.005, `beklenen ${o.beklenen}`);
  assert.ok(o.olculen! > o.beklenen);
  assert.ok(o.atmosferFazlasi! > 0.1 && o.atmosferFazlasi! < 0.2, `fazla ${o.atmosferFazlasi}`);
});

test('¹⁴C: çok yeni noktalarda (bugün, birkaç yüz yıl) okuma verilmez', () => {
  const b: ZamanNokta = { id: 'b', kisa: 'b', ad: 'b', bas: -2026, etiket: 'bulgu', cumle: '' };
  assert.equal(c14Oku(b), null);
  assert.equal(ortaMO({ ...b, bas: 100, bit: 50 }), 75);
});

test('etiket satırları: uzak etiketler aynı satırda, yakınlar üst üste', () => {
  const a = satirlariAta(
    [
      { x: 100, gen: 80 },
      { x: 400, gen: 80 },
      { x: 700, gen: 80 },
    ],
    900,
  );
  assert.deepEqual(a, [0, 0, 0]);
  const b = satirlariAta(
    [
      { x: 500, gen: 100 },
      { x: 520, gen: 100 },
      { x: 540, gen: 100 },
      { x: 900, gen: 100 },
    ],
    1000,
  );
  assert.deepEqual([b[0], b[1], b[2]].sort(), [0, 1, 2]);
  assert.equal(b[3], 0);
});

test('etiket satırları: hiçbir iki etiket aynı satırda çakışmaz (rastgele denemeler)', () => {
  let tohum = 7;
  const r = () => ((tohum = (tohum * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let deneme = 0; deneme < 200; deneme++) {
    const W = 400 + r() * 800;
    const n = 3 + Math.floor(r() * 9);
    const kutular = Array.from({ length: n }, () => ({ x: r() * W, gen: 50 + r() * 90 }));
    const sat = satirlariAta(kutular, W, 8);
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        if (sat[i] !== sat[j]) continue;
        const aralik = (k: { x: number; gen: number }) => {
          const sol = Math.min(Math.max(0, k.x - k.gen / 2), Math.max(0, W - k.gen));
          return [sol, sol + k.gen];
        };
        const [as, ae] = aralik(kutular[i]);
        const [bs, be] = aralik(kutular[j]);
        assert.ok(ae + 8 <= bs + 1e-9 || be + 8 <= as + 1e-9, `deneme ${deneme}: ${i} ile ${j} çakışıyor`);
      }
    }
  }
});
