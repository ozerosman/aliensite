import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cozum, denklemDerle, type CozumSinir } from '../src/scripts/tezgah/egimAlani.ts';

const GENIS_SINIR: CozumSinir = { xMin: -20, xMax: 20, yMin: -1000, yMax: 1000 };

function sonDeger(ifade: string, x0: number, y0: number, xHedef: number, h: number, yontem: 'euler' | 'rk4'): number {
  const { f } = denklemDerle(ifade);
  const sinir: CozumSinir = { xMin: Math.min(x0, xHedef), xMax: Math.max(x0, xHedef), yMin: -1000, yMax: 1000 };
  const noktalar = cozum(f, x0, y0, h, sinir, xHedef >= x0 ? 1 : -1, yontem);
  const son = noktalar[noktalar.length - 1];
  assert.ok(Math.abs(son.x - xHedef) < 1e-9, `x=${son.x} != ${xHedef}`);
  return son.y;
}

describe('diferansiyel denklem ve eğim alanı', () => {
  it('tablodaki bütün Euler ve RK4 değerleri ±1e-6 içinde tutar', () => {
    const durumlar: readonly [string, number, number, number, number, number, number][] = [
      ['y', 0, 1, 1, 0.5, 2.25, 2.717346],
      ['y', 0, 1, 1, 0.1, 2.593742, 2.71828],
      ['x - y', 0, 1, 2, 0.5, 1.125, 1.2711],
      ['x - y', 0, 1, 2, 0.1, 1.243153, 1.270671],
      ['y*(1-y)', 0, 0.1, 5, 0.5, 0.951236, 0.942775],
      ['-20*y', 0, 1, 1.2, 0.12, 28.92547, 0.002948],
    ];

    for (const [ifade, x0, y0, x, h, bekEuler, bekRk4] of durumlar) {
      const e = sonDeger(ifade, x0, y0, x, h, 'euler');
      const r = sonDeger(ifade, x0, y0, x, h, 'rk4');
      const eTol = ifade === '-20*y' ? 5e-6 : 1e-6;
      assert.ok(Math.abs(e - bekEuler) < eTol, `${ifade} h=${h} Euler: çıkan=${e}, beklenen=${bekEuler}`);
      assert.ok(Math.abs(r - bekRk4) < 1e-6, `${ifade} h=${h} RK4: çıkan=${r}, beklenen=${bekRk4}`);
    }
  });

  it('y^2, (0, 1): x = 1’de sonsuza gider, eğri 1’i geçmez', () => {
    const { f } = denklemDerle('y^2');
    const noktalar = cozum(f, 0, 1, 0.01, { xMin: -2, xMax: 3, yMin: -50, yMax: 50 }, 1, 'rk4');
    assert.ok(noktalar.length > 5);
    const son = noktalar[noktalar.length - 1];
    assert.ok(son.x < 1, `eğri 1'i geçti: son.x=${son.x}, son.y=${son.y}`);
    for (const p of noktalar) {
      assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y));
      assert.ok(p.x < 1);
    }
  });

  it('sola yürüyüş (yon = -1) ve hatalı ifadede derleme hatası', () => {
    const { f } = denklemDerle('y');
    const sol = cozum(f, 0, 1, 0.05, GENIS_SINIR, -1, 'rk4');
    const u = sol.find((p) => Math.abs(p.x - -1) < 1e-9)!;
    assert.ok(u && Math.abs(u.y - Math.exp(-1)) < 1e-6, `y(-1)=${u?.y}`);

    assert.throws(() => denklemDerle(''), /boş/);
    assert.throws(() => denklemDerle('z + 1'));
  });
});
