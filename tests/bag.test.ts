import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  NIST_BAG_TABLOSU,
  enIyiZeta,
  lcaoDipBul,
  lcaoHesap,
  molekulBasamagi,
  pOrbitalOrtustur,
  tamCozumH2Arti,
  tamDipBul,
} from '../src/scripts/kimya/bag.ts';

const yakin = (a: number, b: number, tol: number, ad: string) =>
  assert.ok(Math.abs(a - b) <= tol, `${ad}: çıkan=${a}, beklenen=${b} ± ${tol}`);

describe('İki atom neden birleşir — H₂⁺ kimyasal bağ hesabı', () => {
  it('ζ = 1 için R = 2 değerleri ve potansiyel dibi (±1e-5)', () => {
    const r2 = lcaoHesap(2, 1);
    yakin(r2.S, 0.586453, 1e-5, 'S(2)');
    yakin(r2.EArti, -0.553771, 1e-5, 'E_+(2)');
    yakin(r2.EEksi, -0.160854, 1e-5, 'E_-(2)');

    const dip = lcaoDipBul(false);
    yakin(dip.R, 2.49283, 1e-4, 'ζ=1 R_dip');
    yakin(dip.EArti, -0.564831, 1e-5, 'ζ=1 E_dip');
    yakin(dip.bagEv, 1.7641, 1e-3, 'ζ=1 bağ enerjisi (eV)');
  });

  it('ζ serbest en iyi çözüm ve virial teoremi |2T + V| < 1e-5', () => {
    const dip = lcaoDipBul(true);
    yakin(dip.R, 2.0033, 1e-4, 'ζ serbest R_dip');
    yakin(dip.zeta, 1.23803, 1e-4, 'ζ serbest ζ*');
    yakin(dip.EArti, -0.586507, 1e-5, 'ζ serbest E_dip');
    yakin(dip.bagEv, 2.354, 1e-3, 'ζ serbest bağ enerjisi (eV)');
    const virial = Math.abs(2 * dip.TArti + dip.VArti);
    assert.ok(virial < 1e-5, `|2T + V| = ${virial}`);
    // enIyiZeta tek R için de tutarlı
    yakin(enIyiZeta(2.0033).EArti, -0.586507, 1e-5, 'enIyiZeta(2,0033)');
  });

  it('silindirik (ρ, z) tam çözüm: R = 2 için E = −0,602634 (±1e-3) ve dip R = 1,997, 2,793 eV', () => {
    const r2 = tamCozumH2Arti(2.0);
    yakin(r2.E, -0.602634, 1e-3, 'tam E(2)');

    const dip = tamDipBul();
    yakin(dip.R, 1.997, 0.01, 'tam R_dip');
    yakin(dip.bagEv, 2.793, 0.02, 'tam bağ enerjisi (eV)');
  });

  it('2p orbitalleri σ ve π örtüşmesi kapalı form ile uyuşur', () => {
    const R = 4.0;
    const p = 0.5 * R; // ζ = 1, p = ζR/2
    const bekPi = Math.exp(-p) * (1 + p + (2 / 5) * p * p + (1 / 15) * p ** 3);
    // Karşı karşıya pozitif loblar (+2p_z,A ile -2p_z,B): -S_aynı = e⁻ᵖ(-1 - p - p²/5 + 2p³/15 + p⁴/15)
    const bekSigma = Math.exp(-p) * (-1 - p - (1 / 5) * p * p + (2 / 15) * p ** 3 + (1 / 15) * p ** 4);
    const { sigma, pi } = pOrbitalOrtustur(R, 1);
    yakin(pi, bekPi, 2e-3, 'S_2pπ(4)');
    yakin(sigma, bekSigma, 2e-3, 'S_2pσ(4)');
  });

  it('bağ derecesi (1–4 elektron) ve NIST tablosu', () => {
    assert.deepEqual(
      [1, 2, 3, 4].map((n) => [molekulBasamagi(n).ad, molekulBasamagi(n).bagDerecesi]),
      [
        ['H₂⁺', 0.5],
        ['H₂', 1],
        ['He₂⁺', 0.5],
        ['He₂', 0],
      ],
    );
    assert.equal(NIST_BAG_TABLOSU[0].pm, 105.7);
    assert.equal(NIST_BAG_TABLOSU[1].pm, 74.1);
  });
});
