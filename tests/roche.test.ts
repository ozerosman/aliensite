import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  RHO_GEZEGEN,
  hillIcindekiOran,
  katiRoche,
  rocheAdim,
  rocheEnerji,
  rocheKur,
  siviRoche,
  yiginYaricapi,
} from '../src/scripts/astronomi/roche.ts';

function yakin(actual: number, expected: number, tol: number, ad: string) {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${ad}: beklenen ${expected} ± ${tol}, çıkan ${actual} (fark ${Math.abs(actual - expected)})`,
  );
}

describe('Parçalanan uydu ve Roche sınırı (31)', () => {
  it('sıvı ve katı Roche sınırları (yoğunluk oranı 1; 2; 0,5 ±1e-3)', () => {
    yakin(siviRoche(1), 2.44, 1e-3, 'sıvı 1');
    yakin(siviRoche(2), 3.0742, 1e-3, 'sıvı 2');
    yakin(siviRoche(0.5), 1.9366, 1e-3, 'sıvı 0,5');

    yakin(katiRoche(1), 1.26, 1e-3, 'katı 1');
    yakin(katiRoche(2), 1.5875, 1e-3, 'katı 2');
    yakin(katiRoche(0.5), 1.0001, 1e-3, 'katı 0,5');
  });

  it('yalnız yığın (gezegen yok) 50 serbest düşme süresinde yarıçapı %5 ten az değişir', () => {
    const d = rocheKur({ sayi: 300, gezegenVar: false, yogunlukOrani: 1, tohum: 3101 });
    const tFf = Math.sqrt((3 * Math.PI) / (32 * RHO_GEZEGEN)); // ≈ 1,1107
    const rBas = yiginYaricapi(d);

    const adimSay = Math.round((50 * tFf) / d.dt);
    for (let s = 0; s < adimSay; s++) rocheAdim(d);
    const rSon = yiginYaricapi(d);
    const degisim = Math.abs(rSon - rBas) / rBas;
    assert.ok(degisim < 0.05, `50 t_ff de yarıçap değişimi < %5 olmalı, çıkan %${(degisim * 100).toFixed(2)}`);
  });

  it('yoğunluk oranı 1: d = 4 te 5 tur sonra ≥ %95 Hill içinde; d = 1,5 te < %40 Hill içinde', () => {
    const kos = (uzaklik: number) => {
      const d = rocheKur({ sayi: 300, uzaklik, yogunlukOrani: 1, gezegenVar: true, carpismaAcik: true, tohum: 3102 });
      const T = 2 * Math.PI * Math.pow(uzaklik, 1.5);
      const adimSay = Math.round((5 * T) / d.dt);
      for (let s = 0; s < adimSay; s++) rocheAdim(d);
      return hillIcindekiOran(d);
    };

    const oranUzak = kos(4.0);
    const oranYakin = kos(1.5);
    assert.ok(oranUzak >= 0.95, `d = 4 te 5 tur sonra Hill içi ≥ %95 olmalı, çıkan %${(oranUzak * 100).toFixed(1)}`);
    assert.ok(oranYakin < 0.4, `d = 1,5 te 5 tur sonra Hill içi < %40 olmalı, çıkan %${(oranYakin * 100).toFixed(1)}`);
  });

  it('çarpışma kapalıyken toplam enerji 5 turda %0,5 ten az oynar', () => {
    const uzaklik = 4.0;
    const d = rocheKur({ sayi: 300, uzaklik, yogunlukOrani: 1, gezegenVar: true, carpismaAcik: false, tohum: 3103 });
    const e0 = rocheEnerji(d);
    const T = 2 * Math.PI * Math.pow(uzaklik, 1.5);
    const adimSay = Math.round((5 * T) / d.dt);
    let maksSapma = 0;
    for (let s = 0; s < adimSay; s++) {
      rocheAdim(d);
      if (s % 250 === 0) {
        const sap = Math.abs(rocheEnerji(d) - e0) / Math.abs(e0);
        if (sap > maksSapma) maksSapma = sap;
      }
    }
    let yutulan = 0;
    for (let i = 0; i < d.n; i++) yutulan += d.yutuldu[i];
    assert.equal(yutulan, 0, 'enerji testi sırasında yutulan parça olmamalı');
    assert.ok(maksSapma < 0.005, `5 turda enerji oynaması < %0,5 olmalı, çıkan %${(maksSapma * 100).toFixed(4)}`);
  });
});
