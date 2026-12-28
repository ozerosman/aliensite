import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ASITLER,
  GOSTERGELER,
  gosterge,
  paylar,
  tamponGucu,
  titrasyonPh,
} from '../src/scripts/kimya/asit-baz.ts';

function yakin(actual: number, expected: number, tol: number, ad: string) {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${ad}: beklenen ${expected} ± ${tol}, çıkan ${actual} (fark ${Math.abs(actual - expected)})`,
  );
}

describe('Damla damla asit ve baz (27)', () => {
  it('25 mL 0,1 M HCl ve asetik asit + 0,1 M NaOH pH tablosu (±0,005)', () => {
    const hacimler = [0, 12.5, 24.9, 25, 25.1, 50];
    const hclBek = [1.0, 1.477, 3.698, 7.0, 10.3, 12.523];
    const aseBek = [2.881, 4.757, 7.153, 8.728, 10.3, 12.523];

    for (let i = 0; i < hacimler.length; i++) {
      const vb = hacimler[i];
      yakin(titrasyonPh(25, 0.1, ASITLER.hcl.K, vb, 0.1), hclBek[i], 0.005, `HCl ${vb} mL`);
      yakin(titrasyonPh(25, 0.1, ASITLER.asetik.K, vb, 0.1), aseBek[i], 0.005, `asetik ${vb} mL`);
    }
  });

  it('25 mL 0,1 M fosforik asit + 0,1 M NaOH pH tablosu (±0,005)', () => {
    const tablo: Array<[number, number]> = [
      [0, 1.632],
      [12.5, 2.285],
      [25, 4.704],
      [37.5, 7.201],
      [50, 9.662],
      [75, 12.175],
    ];
    for (const [vb, bek] of tablo) {
      yakin(titrasyonPh(25, 0.1, ASITLER.fosforik.K, vb, 0.1), bek, 0.005, `fosforik ${vb} mL`);
    }
  });

  it('tampon vs saf su: 100 mL içine 1 mL 1 M NaOH (±0,005)', () => {
    // 0,1 M asetik + 0,1 M Na-asetat = toplam 0,2 M asetat türü ve 0,1 M Na⁺
    const phTampon0 = titrasyonPh(100, 0.2, ASITLER.asetik.K, 0, 1.0, 0.1);
    const phTampon1 = titrasyonPh(100, 0.2, ASITLER.asetik.K, 1, 1.0, 0.1);
    yakin(phTampon0, 4.757, 0.005, 'tampon başlangıç');
    yakin(phTampon1, 4.844, 0.005, 'tampon + 1 mL 1 M NaOH');

    const phSu0 = titrasyonPh(100, 0, [], 0, 1.0, 0);
    const phSu1 = titrasyonPh(100, 0, [], 1, 1.0, 0);
    yakin(phSu0, 7.0, 0.005, 'saf su başlangıç');
    yakin(phSu1, 11.996, 0.005, 'saf su + 1 mL 1 M NaOH');
  });

  it('paylar toplamı 1, tampon gücü dC_b/dpH ile tutarlı ve gösterge pK da yarı yarıya', () => {
    const p = paylar(7.2, ASITLER.fosforik.K);
    const top = p.reduce((a, b) => a + b, 0);
    yakin(top, 1.0, 1e-12, 'paylar toplamı');

    // Sayısal türev d(baz)/d(pH) ile tamponGucu karşılaştırması (pH = pKa ≈ 4,757)
    const pKa = -Math.log10(ASITLER.asetik.K[0]);
    const beta = tamponGucu(0.1, ASITLER.asetik.K, pKa);
    const beklenen = Math.LN10 * (10 ** -pKa + 1e-14 / 10 ** -pKa + 0.1 * 0.25);
    yakin(beta, beklenen, 1e-9, 'tampon gücü pKa');

    const g = GOSTERGELER.bromtimol;
    const orta = gosterge(g.pK, g.pK, g.asitRengi, g.bazRengi);
    yakin(orta.r, Math.round(0.5 * (g.asitRengi.r + g.bazRengi.r)), 1, 'gösterge pK orta renk');
  });
});
