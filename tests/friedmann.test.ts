import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  VARSAYILAN_EVREN,
  acisalUzaklikTepesiZ,
  cokusSiniriOL,
  esHareketliMpc,
  evrenYasi,
  hizlanmaBaslangiciZ,
  olayUfkuGly,
  olcekTarihcesi,
  parcacikUfkuGly,
  patlamasizSiniriOL,
  yasAtZ,
  type EvrenTarifi,
} from '../src/scripts/astronomi/friedmann.ts';

const yakin = (a: number, b: number, tol: number, ad: string) =>
  assert.ok(Math.abs(a - b) <= tol, `${ad}: çıkan=${a}, beklenen=${b} ± ${tol}`);

describe('Evrenin tarifi — genel Friedmann hesabı', () => {
  it('Planck 2018 (H0=67,4, Ωm=0,315, Ωr=9,2e-5, düz): yaş ve z=1, 3 yaşları', () => {
    yakin(evrenYasi(VARSAYILAN_EVREN), 13.7907, 0.005, 'bugünkü yaş');
    yakin(yasAtZ(1, VARSAYILAN_EVREN), 5.8407, 0.005, 'z=1 yaşı');
    yakin(yasAtZ(3, VARSAYILAN_EVREN), 2.1384, 0.005, 'z=3 yaşı');
  });

  it('eş-hareketli uzaklıklar z = 0,5 · 1 · 3 · 1089 (±%0,05)', () => {
    const beklenen: [number, number][] = [
      [0.5, 1951.3],
      [1, 3400.9],
      [3, 6504.6],
      [1089, 13864.2],
    ];
    for (const [z, hedef] of beklenen) {
      const cikan = esHareketliMpc(z, VARSAYILAN_EVREN);
      yakin(cikan, hedef, hedef * 0.0005, `χ(z=${z})`);
    }
  });

  it('hızlanmanın başlaması, açısal uzaklık tepesi, parçacık ve olay ufku', () => {
    const zHiz = hizlanmaBaslangiciZ(VARSAYILAN_EVREN)!;
    yakin(zHiz, 0.6322, 0.001, 'hızlanma başlangıcı z');

    const zTepe = acisalUzaklikTepesiZ(VARSAYILAN_EVREN)!;
    yakin(zTepe, 1.588, 0.003, 'açısal uzaklık tepesi z');

    yakin(parcacikUfkuGly(VARSAYILAN_EVREN), 46.13, 0.05, 'parçacık ufku (Gly)');
    yakin(olayUfkuGly(VARSAYILAN_EVREN), 16.68, 0.05, 'olay ufku (Gly)');
  });

  it('H0 = 70: yalnız madde (9,3123 Gyr) ve boş evren (13,9685 Gyr)', () => {
    const madde: EvrenTarifi = { H0: 70, Om: 1, Or: 0, OL: 0, w: -1 };
    const bos: EvrenTarifi = { H0: 70, Om: 0, Or: 0, OL: 0, w: -1 };
    yakin(evrenYasi(madde), 9.3123, 0.001, 'yalnız madde yaşı');
    yakin(evrenYasi(bos), 13.9685, 0.001, 'boş evren yaşı');
  });

  it('kapalı madde evreni (Ωm = 2): en büyük a = 2, genişleme ve çöküş simetrik (±1e-4)', () => {
    const kapali: EvrenTarifi = { H0: 70, Om: 2, Or: 0, OL: 0, w: -1 };
    const tar = olcekTarihcesi(kapali, -40, 120);
    assert.equal(tar.kader, 'coker');
    assert.ok(tar.aMaks !== null && tar.yasGyr !== null && tar.cokusGyr !== null);
    yakin(tar.aMaks!, 2.0, 1e-4, 'a_max');
    // Analitik: toplam ömür = 2π / H0, yarı ömür (dönüş) = π / H0
    const toplam = tar.yasGyr! + tar.cokusGyr!;
    const beklenenToplam = 2 * Math.PI * (3.0856775814913673e19 / 70 / 3.15576e16);
    yakin(toplam / beklenenToplam, 1.0, 1e-4, 'toplam ömür oranı');
    // Genişleme süresi == çöküş süresi (±1e-4)
    assert.ok(tar.tTepeGyr !== null);
    const genisSure = tar.tTepeGyr! - tar.t[0];
    const cokusSure = tar.t[tar.t.length - 1] - tar.tTepeGyr!;
    yakin(genisSure / cokusSure, 1.0, 1e-4, 'genişleme/çöküş simetrisi');
  });

  it('patlamasız (sıçramalı) ve büyük yırtılma (w < -1) çözümleri tanınır', () => {
    const sicrama: EvrenTarifi = { H0: 67.4, Om: 0.1, Or: 0, OL: 2.0, w: -1 };
    assert.equal(olcekTarihcesi(sicrama, -40, 40).kader, 'patlamasiz');
    assert.ok(2.0 > patlamasizSiniriOL(0.1));

    const yirtilma: EvrenTarifi = { H0: 67.4, Om: 0.315, Or: 9.2e-5, OL: 0.6849, w: -1.5 };
    const tYirt = olcekTarihcesi(yirtilma, -20, 60);
    assert.equal(tYirt.kader, 'yirtilma');
    assert.ok(tYirt.yirtilmaGyr !== null && tYirt.yirtilmaGyr > 15 && tYirt.yirtilmaGyr < 60);

    // Faz sınırları tutarlı
    assert.equal(cokusSiniriOL(0.5), 0);
    assert.ok(cokusSiniriOL(2.0) > 0);
    yakin(patlamasizSiniriOL(0), 1, 1e-6, 'Ωm=0 patlamasız sınırı');
  });

  it('çöken evrende olay ufku: Ωm = 2 için (3π/2) c/H0', () => {
    const kapali: EvrenTarifi = { H0: 70, Om: 2, Or: 0, OL: 0, w: -1 };
    // a = 1 − cos η, bugün η = π/2, çöküş η = 2π
    const DH = (299792.458 / 70) * 3.261563777e-3;
    yakin(olayUfkuGly(kapali) / DH, 1.5 * Math.PI, 1e-5, 'olay ufku / D_H');
  });

  it('kader ve yaş çizilen aralığa bağlı değil', () => {
    const ev = (Om: number, OL: number, w = -1, H0 = 70): EvrenTarifi => ({ H0, Om, Or: 0, OL, w });
    // Ωm = 1,1: a_maks = 11; çevrim ömrü 2π·(Ωm/2)/(Ωm−1)^1,5 · 1/H0 (30 Gyr penceresinin çok dışında)
    const r = olcekTarihcesi(ev(1.1, 0));
    assert.equal(r.kader, 'coker');
    yakin(r.aMaks!, 11, 1e-6, 'a_maks');
    const omur = ((Math.PI * 1.1) / 0.1 ** 1.5) * (3.0856775814913673e19 / 70 / 3.15576e16);
    yakin((r.yasGyr! + r.cokusGyr!) / omur, 1, 1e-6, 'toplam ömür');
    // H0 = 40'ta boş evren 24,4 Gyr yaşında; pencere −20'de bitse de yaş bulunur
    yakin(olcekTarihcesi(ev(0, 0, -1, 40)).yasGyr!, 24.4448, 0.001, 'H0 = 40 yaşı');
    // Analitik sınırlarla bütün düzlem
    for (let i = 1; i <= 25; i++) {
      for (let j = -12; j <= 26; j++) {
        const Om = i * 0.1 + 0.003;
        const OL = j * 0.1 + 0.017;
        const bek = OL > patlamasizSiniriOL(Om) ? 'patlamasiz' : OL < cokusSiniriOL(Om) ? 'coker' : 'sonsuz';
        assert.equal(olcekTarihcesi(ev(Om, OL)).kader, bek, `Ωm=${Om} ΩΛ=${OL}`);
      }
    }
  });

  it('w, −1 e yakınken büyük yırtılma zamanı', () => {
    const e: EvrenTarifi = { H0: 67.4, Om: 0.315, Or: 0, OL: 0.685, w: -1.05 };
    yakin(olcekTarihcesi(e).yirtilmaGyr!, 232.637, 0.05, 'w = −1,05');
  });
});
