import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  HAZIR_GECISLER,
  akiKararmali,
  derinliktenK,
  gecisSuresiSaat,
  ortuOrani,
} from '../src/scripts/astronomi/gecis.ts';

describe('gezegen geçişi hesabı', () => {
  it('ortuOrani(0.1, z) beklenen değerlere ±1e-7 içinde uyar', () => {
    const beklenen: readonly [number, number][] = [
      [0, 0.01],
      [0.95, 0.00797336],
      [1.0, 0.00489387],
      [1.05, 0.00188856],
      [1.1, 0],
    ];
    for (const [z, bek] of beklenen) {
      const sonuc = ortuOrani(0.1, z);
      assert.ok(Math.abs(sonuc - bek) < 1e-7, `z=${z}: çıkan=${sonuc}, beklenen=${bek}`);
    }
  });

  it('Dünya, Jüpiter ve HD 209458 b derinlikleri (ppm) ve geçiş süreleri (saat)', () => {
    const dunya = HAZIR_GECISLER.find((g) => g.id === 'dunya')!;
    const dunyaPpm = ortuOrani(dunya.rpKm / dunya.ryKm, 0) * 1e6;
    const dunyaSaat = gecisSuresiSaat(dunya.rpKm, dunya.ryKm, dunya.aAb, dunya.pGun, dunya.b);
    assert.ok(Math.abs(dunyaPpm - 83.86) < 0.02, `Dünya ppm=${dunyaPpm}`);
    assert.ok(Math.abs(dunyaSaat - 13.1) < 0.02, `Dünya saat=${dunyaSaat}`);

    const jupiter = HAZIR_GECISLER.find((g) => g.id === 'jupiter')!;
    const jupPpm = ortuOrani(jupiter.rpKm / jupiter.ryKm, 0) * 1e6;
    const jupSaat = gecisSuresiSaat(jupiter.rpKm, jupiter.ryKm, jupiter.aAb, jupiter.pGun, jupiter.b);
    assert.ok(Math.abs(jupPpm - 10098) < 2, `Jüpiter ppm=${jupPpm}`);
    assert.ok(Math.abs(jupSaat - 32.55) < 0.02, `Jüpiter saat=${jupSaat}`);

    const hd = HAZIR_GECISLER.find((g) => g.id === 'hd209458b')!;
    const hdPpm = ortuOrani(hd.rpKm / hd.ryKm, 0) * 1e6;
    const hdSaat = gecisSuresiSaat(hd.rpKm, hd.ryKm, hd.aAb, hd.pGun, hd.b);
    assert.ok(Math.abs(hdPpm - 14620) < 2, `HD ppm=${hdPpm}`);
    assert.ok(Math.abs(hdSaat - 3.08) < 0.02, `HD saat=${hdSaat}`);
  });

  it('akiKararmali(0.1, z, 0.4, 0.25) beklenen değerlere ±3e-5 içinde uyar', () => {
    const beklenen: readonly [number, number][] = [
      [0, 0.98789],
      [0.5, 0.98861],
      [0.9, 0.9918],
      [1.0, 0.99662],
    ];
    for (const [z, bek] of beklenen) {
      const sonuc = akiKararmali(0.1, z, 0.4, 0.25);
      assert.ok(Math.abs(sonuc - bek) < 3e-5, `z=${z}: çıkan=${sonuc.toFixed(6)}, beklenen=${bek}`);
    }
  });

  it('u1 = u2 = 0 iken kararmalı hesap 1 - ortuOrani ile özdeştir (ve küçük u ile süreklidir)', () => {
    for (const z of [0, 0.2, 0.5, 0.9, 0.95, 1.0, 1.05, 1.1]) {
      const a0 = akiKararmali(0.1, z, 0, 0);
      const bek = 1 - ortuOrani(0.1, z);
      assert.ok(Math.abs(a0 - bek) < 1e-12, `z=${z}: a0=${a0}, bek=${bek}`);

      // İntegral yolunu da u1 = 1e-12 ile doğrula
      const aEps = akiKararmali(0.1, z, 1e-12, 0);
      assert.ok(Math.abs(aEps - bek) < 1e-6, `z=${z}: integral=${aEps}, bek=${bek}`);
    }
  });

  it('merkez geçişinde kenar kararması kök tahminini gerçek yarıçaptan az büyük çıkarır', () => {
    const kGercek = 0.1;
    const aki = akiKararmali(kGercek, 0, 0.4, 0.25);
    const kTahmin = derinliktenK(aki);
    assert.ok(kTahmin > kGercek, `kTahmin=${kTahmin} > ${kGercek}`);
  });
});
