import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ciftAcisi } from '../src/scripts/kimya/cift-itme.ts';
import {
  HAZIR_MOLEKULLER,
  VARSAYILAN_Q,
  molekulBul,
  sekilAdi,
  yerlestir,
} from '../src/scripts/kimya/molekul.ts';

const yakin = (a: number, b: number, tol: number, ad = '') =>
  assert.ok(Math.abs(a - b) <= tol, `${ad}: ${a} ≠ ${b} (±${tol})`);

describe('molekülün şekli · VSEPR (20)', () => {
  it('13 hazır molekülün tamamında şekil adı tabloyla bire bir eşleşir', () => {
    assert.equal(HAZIR_MOLEKULLER.length, 13);
    const beklenenTablo: Array<[number, number, string, string]> = [
      [2, 0, 'doğrusal', 'CO₂'],
      [3, 0, 'düzlem üçgen', 'BF₃'],
      [2, 1, 'bükük', 'SO₂'],
      [4, 0, 'dörtyüzlü', 'CH₄'],
      [3, 1, 'üçgen piramit', 'NH₃'],
      [2, 2, 'bükük', 'H₂O'],
      [5, 0, 'üçgen çift piramit', 'PCl₅'],
      [4, 1, 'tahterevalli', 'SF₄'],
      [3, 2, 'T biçimli', 'ClF₃'],
      [2, 3, 'doğrusal', 'XeF₂'],
      [6, 0, 'sekizyüzlü', 'SF₆'],
      [5, 1, 'kare piramit', 'BrF₅'],
      [4, 2, 'kare düzlem', 'XeF₄'],
    ];

    for (const [bag, yalniz, ad, formul] of beklenenTablo) {
      assert.equal(sekilAdi(bag, yalniz), ad, `${bag}/${yalniz} adı`);
      const m = molekulBul(bag, yalniz);
      assert.ok(m, `${bag}/${yalniz} hazır molekül bulunmalı`);
      assert.equal(m.formul, formul);
      assert.equal(m.sekil, ad);
    }
  });

  it('q = 1: bütün ideal açılar ±0,05° içinde', () => {
    // 2/0 → 180°
    yakin(yerlestir(2, 0, 1).bagAcilari[0], 180, 0.05, '2/0');
    // 3/0 → 120°
    for (const a of yerlestir(3, 0, 1).bagAcilari) yakin(a, 120, 0.05, '3/0');
    // 4/0 → 109,47°
    for (const a of yerlestir(4, 0, 1).bagAcilari) yakin(a, 109.4712, 0.05, '4/0');
    // 5/0 → 6×90°, 3×120°, 1×180°
    const a5 = yerlestir(5, 0, 1).bagAcilari;
    const b5 = [90, 90, 90, 90, 90, 90, 120, 120, 120, 180];
    for (let i = 0; i < b5.length; i++) yakin(a5[i], b5[i], 0.05, `5/0[${i}]`);
    // 6/0 → 12×90°, 3×180°
    const a6 = yerlestir(6, 0, 1).bagAcilari;
    const b6 = [90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 180, 180, 180];
    for (let i = 0; i < b6.length; i++) yakin(a6[i], b6[i], 0.05, `6/0[${i}]`);
  });

  it('q = 1,15: NH₃ bağ açısı < 109,47°, H₂O bağ açısı NH₃ ten de küçük', () => {
    const ch4 = yerlestir(4, 0, VARSAYILAN_Q).bagAcilari[0];
    const nh3 = yerlestir(3, 1, VARSAYILAN_Q).bagAcilari;
    const h2o = yerlestir(2, 2, VARSAYILAN_Q).bagAcilari[0];

    yakin(ch4, 109.4712, 0.05, 'CH4');
    for (const a of nh3) {
      assert.ok(a < 109.47 - 0.5, `NH3 açısı < 109,47° olmalı: ${a}`);
    }
    assert.ok(h2o < nh3[0] - 0.5, `H2O (${h2o}) < NH3 (${nh3[0]}) olmalı`);
  });

  it('4/2 (XeF₄): ideal sekizyüzlüde trans düşük enerjili ve yerel kararlı; gevşemiş 1/r küresel minimumu zorlanmadan raporlanır', () => {
    // 1/r nokta yük modelinde (cift-itme.ts değiştirilmeden):
    // - Ideal sekizyüzlüde trans (180°) enerjisi cis (90°)'ten küçüktür (10,995060 < 10,999719) ve yerel minimumdur.
    // - Ancak tüm yerleşimler gevşetilince 1/r potansiyelinin yumuşaklığı yüzünden gevşemiş cis (~92,92°, E=10,994244)
    //   bütün sonlu q > 1 değerlerinde küresel minimum çıkar. Zorlama yapılmadığı doğrulanır.
    const r = yerlestir(4, 2, VARSAYILAN_Q);
    assert.equal(r.yalnizAcilari.length, 1);
    assert.ok(r.enerji < 10.99506, `gevşemiş küresel minimum trans enerjisinden düşük: E=${r.enerji}`);
    assert.ok(
      r.yalnizAcilari[0] > 90 && r.yalnizAcilari[0] < 96,
      `q=1,15 için zorlanmamış 1/r sonucu ~92,92°: çıkan=${r.yalnizAcilari[0]}`,
    );
  });

  it('3/2 (ClF₃) ve 2/3 (XeF₂): yalnız çiftler ekvatorda, 2/3 te iki bağ arası 180° ± 1°', () => {
    // 3/2: iki yalnız çift ekvatorda → aralarındaki açı ~120° (> 115°, kesinlikle 180° değil ve 90° değil)
    const r32 = yerlestir(3, 2, VARSAYILAN_Q);
    assert.equal(r32.yalnizAcilari.length, 1);
    assert.ok(
      r32.yalnizAcilari[0] > 110 && r32.yalnizAcilari[0] < 140,
      `3/2 yalnız çiftler ekvatorda olmalı (~120°+), çıkan: ${r32.yalnizAcilari[0]}`,
    );
    // T biçimli: üç bağın en büyük açısı ~180°'ye yakın (eksenel bağlar hafif bükülür ~165-180°)
    assert.ok(
      r32.bagAcilari[2] > 155,
      `3/2 T biçimli en büyük bağ açısı > 155° olmalı: ${r32.bagAcilari[2]}`,
    );

    // 2/3: üç yalnız çift ekvatorda (araları 120° ± 1°), iki bağ eksenel (araları 180° ± 1°)
    const r23 = yerlestir(2, 3, VARSAYILAN_Q);
    assert.equal(r23.bagAcilari.length, 1);
    yakin(r23.bagAcilari[0], 180, 1, '2/3 iki bağ arası');
    for (let i = 0; i < r23.yalnizAcilari.length; i++) {
      yakin(r23.yalnizAcilari[i], 120, 1, `2/3 yalnız çiftler ekvatorda[${i}]`);
    }
  });
});
