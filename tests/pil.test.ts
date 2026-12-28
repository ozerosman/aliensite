import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  FARADAY,
  KAP_HACIM_L,
  faradayKutleG,
  pilAdim,
  pilKur,
  pilOlc,
} from '../src/scripts/kimya/pil.ts';

function yakin(actual: number, expected: number, tol: number, ad: string) {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${ad}: beklenen ${expected} ± ${tol}, çıkan ${actual} (fark ${Math.abs(actual - expected)})`,
  );
}

describe('Elektrokimyasal pil (32)', () => {
  it('Nernst gerilimleri (Zn–Cu, Zn–Ag, bakır derişim pili ±1e-4 V)', () => {
    const znCu1 = pilOlc(pilKur({ solMetal: 'Zn', sagMetal: 'Cu', solDerisim: 1, sagDerisim: 1 }));
    yakin(znCu1.gerilimV, 1.1037, 1e-4, 'Zn–Cu 1 M');
    assert.equal(znCu1.katot, 'sag');
    assert.equal(znCu1.anot, 'sol');

    const znCuSeyrek = pilOlc(pilKur({ solMetal: 'Zn', sagMetal: 'Cu', solDerisim: 1, sagDerisim: 0.001 }));
    yakin(znCuSeyrek.gerilimV, 1.0150, 1e-4, 'Zn²⁺ 1 M / Cu²⁺ 0,001 M');

    const znCuYogun = pilOlc(pilKur({ solMetal: 'Zn', sagMetal: 'Cu', solDerisim: 0.01, sagDerisim: 1 }));
    yakin(znCuYogun.gerilimV, 1.1629, 1e-4, 'Zn²⁺ 0,01 M / Cu²⁺ 1 M');

    const znAg = pilOlc(pilKur({ solMetal: 'Zn', sagMetal: 'Ag', solDerisim: 0.1, sagDerisim: 0.1 }));
    yakin(znAg.gerilimV, 1.5318, 1e-4, 'Zn–Ag ikisi 0,1 M');
    assert.equal(znAg.z, 2);

    const cuDerisim = pilOlc(pilKur({ solMetal: 'Cu', sagMetal: 'Cu', solDerisim: 0.001, sagDerisim: 1 }));
    yakin(cuDerisim.gerilimV, 0.08874, 1e-4, 'Cu derişim pili 0,001 / 1 M');
    assert.equal(cuDerisim.katot, 'sag');
  });

  it('Zn–Cu standart ΔG° = −212,98 kJ/mol ve 1 Ah Faraday kütleleri (±1e-3)', () => {
    const o = pilOlc(pilKur({ solMetal: 'Zn', sagMetal: 'Cu', solDerisim: 1, sagDerisim: 1 }));
    yakin(o.deltaG0Kj, -212.98, 0.02, 'Zn–Cu ΔG° (kJ/mol)');
    yakin(o.deltaGKj, -212.98, 0.02, 'Zn–Cu ΔG (kJ/mol)');

    // 1 Ah = 3600 C
    yakin(faradayKutleG('Zn', 3600), 1.2197, 1e-3, '1 Ah eriyen Zn (g)');
    yakin(faradayKutleG('Cu', 3600), 1.1855, 1e-3, '1 Ah biriken Cu (g)');
  });

  it('tuz köprüsü kaldırılınca akım sıfırlanır', () => {
    const d = pilKur({ solMetal: 'Zn', sagMetal: 'Cu', kopruTakili: false });
    const o = pilAdim(d, 100);
    assert.equal(o.akimA, 0);
    assert.equal(d.toplamYukC, 0);
    assert.equal(d.solDerisim, 1.0);
    assert.equal(d.sagDerisim, 1.0);
  });

  it('pil bitene kadar koşunca E → 0 ve toplam yük tükenen iyonla %0,1 içinde', () => {
    const c0 = 0.05; // 1 L kapta 0,05 mol Cu²⁺ → stokiyometrik yük 2 · 0,05 · F = 9648,53 C
    const d = pilKur({
      solMetal: 'Zn',
      sagMetal: 'Cu',
      solDerisim: 0.1,
      sagDerisim: c0,
      disDirenc: 1.0,
      icDirenc: 0.2,
    });
    const beklenenYukC = 2 * c0 * KAP_HACIM_L * FARADAY;

    // 20 000 s (yaklaşık 5,5 saat, ~1 A civarı akımda tamamen biter)
    let son = pilOlc(d);
    for (let k = 0; k < 2500; k++) {
      son = pilAdim(d, 10);
      if (son.gerilimV < 1e-5) break;
    }

    assert.ok(son.gerilimV < 1e-3, `pil bitince E → 0 olmalı, çıkan ${son.gerilimV} V`);
    const goreceliFark = Math.abs(d.toplamYukC - beklenenYukC) / beklenenYukC;
    assert.ok(
      goreceliFark < 0.001,
      `toplam yük tükenen iyonla %0,1 içinde olmalı; beklenen ${beklenenYukC.toFixed(2)} C, çıkan ${d.toplamYukC.toFixed(2)} C`,
    );
  });
});
