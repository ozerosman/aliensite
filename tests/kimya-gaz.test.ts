import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { GazKutusu, beklenenGecisOrani, hizYogunlugu } from '../src/scripts/kimya/gaz.ts';

describe('çarpışan moleküller (2B gaz)', () => {
  it('aynı hızla başlatılınca dengeye oturur: E>1 için 0,368, E>3 için 0,0498 (±%8)', () => {
    const gaz = new GazKutusu({
      sayi: 400,
      genislik: 100,
      yukseklik: 100,
      yaricap: 1.0,
      sicaklik: 1,
      tohum: 12345,
      duvar: true,
      tepkimeAcik: false,
      ayniHiz: true,
    });

    // Isınma (dengeye ulaşma)
    const dt = 0.05;
    for (let i = 0; i < 600; i++) gaz.adim(dt);

    // Uzun zaman ortalaması
    let sumE1 = 0;
    let sumE3 = 0;
    const ornek = 1200;
    for (let i = 0; i < ornek; i++) {
      gaz.adim(dt);
      sumE1 += gaz.enerjiUstuOran(1);
      sumE3 += gaz.enerjiUstuOran(3);
    }
    const oranE1 = sumE1 / ornek;
    const oranE3 = sumE3 / ornek;

    const bek1 = Math.exp(-1); // 0.3679
    const bek3 = Math.exp(-3); // 0.04979
    assert.ok(Math.abs(oranE1 - bek1) / bek1 < 0.08, `E>1: çıkan=${oranE1}, beklenen=${bek1}`);
    assert.ok(Math.abs(oranE3 - bek3) / bek3 < 0.08, `E>3: çıkan=${oranE3}, beklenen=${bek3}`);
  });

  it('eşiği geçen çarpışma oranı: T=1 Ea=3 -> 0,0498, T=2 Ea=3 -> 0,223 (±%8, >=20 000 çarpışma)', () => {
    for (const [T, Ea, beklenen] of [
      [1, 3, Math.exp(-3)],
      [2, 3, Math.exp(-1.5)],
    ] as const) {
      const gaz = new GazKutusu({
        sayi: 400,
        genislik: 90,
        yukseklik: 90,
        yaricap: 1.0,
        sicaklik: T,
        esik: Ea,
        tohum: 2026 + T * 17,
        duvar: true,
        tepkimeAcik: false,
        ayniHiz: false,
      });

      const dt = 0.04;
      // Önce kısa dengeleme, sonra sayaçları sıfırlayarak en az 20 000 çarpışma ölç
      for (let i = 0; i < 200; i++) gaz.adim(dt);
      const basToplam = gaz.toplamCarpisma;
      const basGecen = gaz.esigiGecen;
      while (gaz.toplamCarpisma - basToplam < 22_000) {
        gaz.adim(dt);
      }
      const olculen = (gaz.esigiGecen - basGecen) / (gaz.toplamCarpisma - basToplam);
      assert.ok(
        Math.abs(olculen - beklenen) / beklenen < 0.08,
        `T=${T}, Ea=${Ea}: çıkan=${olculen.toFixed(5)}, beklenen=${beklenen.toFixed(5)}`,
      );
      assert.ok(Math.abs(beklenenGecisOrani(Ea, T) - beklenen) < 1e-12);
    }
  });

  it('10 000 adımda toplam enerji 1e-9 göreli sapmadan az ve sarmal kutuda momentum korunur', () => {
    // 1. Duvarlı kutuda 10 000 adımda enerji korunumu
    const duvarli = new GazKutusu({
      sayi: 400,
      genislik: 100,
      yukseklik: 100,
      yaricap: 0.9,
      sicaklik: 1.5,
      tohum: 777,
      duvar: true,
      tepkimeAcik: true,
    });
    const e0 = duvarli.toplamEnerji();
    for (let i = 0; i < 10_000; i++) duvarli.adim(0.04);
    const e1 = duvarli.toplamEnerji();
    const goreliSapma = Math.abs(e1 - e0) / e0;
    assert.ok(goreliSapma < 1e-9, `duvarlı enerji göreli sapma=${goreliSapma}`);
    // Tepkime açıkken bazı A'lar B'ye dönüşmüş olmalı
    assert.ok(duvarli.kalanA < duvarli.n, `kalanA=${duvarli.kalanA}`);

    // 2. Duvar yokken (sarmal kutu) enerji ve toplam momentum korunur
    const sarmal = new GazKutusu({
      sayi: 400,
      genislik: 100,
      yukseklik: 100,
      yaricap: 0.9,
      sicaklik: 1.5,
      tohum: 888,
      duvar: false,
      tepkimeAcik: false,
    });
    const se0 = sarmal.toplamEnerji();
    const [px0, py0] = sarmal.toplamMomentum();
    for (let i = 0; i < 2000; i++) sarmal.adim(0.04);
    const se1 = sarmal.toplamEnerji();
    const [px1, py1] = sarmal.toplamMomentum();
    assert.ok(Math.abs(se1 - se0) / se0 < 1e-9, `sarmal enerji sapma=${Math.abs(se1 - se0) / se0}`);
    assert.ok(Math.hypot(px1 - px0, py1 - py0) < 1e-9, `momentum sapma=${Math.hypot(px1 - px0, py1 - py0)}`);
  });

  it('sicaklikYap sıcaklığı tam ölçekler ve hizYogunlugu integrali 1 olur', () => {
    const gaz = new GazKutusu({ sayi: 100, sicaklik: 1, tohum: 9 });
    gaz.sicaklikYap(3.25);
    assert.ok(Math.abs(gaz.sicaklik() - 3.25) < 1e-12);

    // f(v) integrali ≈ 1
    let toplam = 0;
    const dv = 0.01;
    for (let v = 0; v < 20; v += dv) toplam += hizYogunlugu(v + dv * 0.5, 1.5) * dv;
    assert.ok(Math.abs(toplam - 1) < 1e-4, `integral=${toplam}`);
  });
});
