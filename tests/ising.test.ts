import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  TC,
  blokKucult,
  isingKur,
  metropolisTarama,
  miknatislanma,
  onsagerM,
  onsagerU,
  spinBasinaEnerji,
  tamToplam,
  wolffAdim,
} from '../src/scripts/fizik/ising.ts';

function yakin(actual: number, expected: number, tol: number, ad: string) {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${ad}: beklenen ${expected} ± ${tol}, çıkan ${actual} (fark ${Math.abs(actual - expected)})`,
  );
}

describe('Ising modeli (22)', () => {
  it('T_c ve Onsager mıknatıslanma m(T) değerleri (±1e-6)', () => {
    yakin(TC, 2.269185, 1e-6, 'T_c');
    yakin(onsagerM(1.5), 0.986500, 1e-6, 'm(1,5)');
    yakin(onsagerM(2.0), 0.911319, 1e-6, 'm(2)');
    yakin(onsagerM(2.2), 0.784755, 1e-6, 'm(2,2)');
    assert.equal(onsagerM(TC), 0);
    assert.equal(onsagerM(3.0), 0);
  });

  it('Onsager spin başına enerji u(T) değerleri (±1e-5)', () => {
    yakin(onsagerU(1.5), -1.951117, 1e-5, 'u(1,5)');
    yakin(onsagerU(2.0), -1.745565, 1e-5, 'u(2)');
    yakin(onsagerU(2.5), -1.106079, 1e-5, 'u(2,5)');
    yakin(onsagerU(3.0), -0.817310, 1e-5, 'u(3)');
    yakin(onsagerU(4.0), -0.557272, 1e-5, 'u(4)');
    yakin(onsagerU(TC), -Math.SQRT2, 1e-5, 'u(T_c)');
  });

  it('3×3 tam sayım (sarmal) beklenen enerji ve |m| (±1e-6)', () => {
    const t2 = tamToplam(3, 2);
    yakin(t2.u, -1.767678, 1e-6, '3×3 T=2 u');
    yakin(t2.mutlakM, 0.925985, 1e-6, '3×3 T=2 |m|');

    const t3 = tamToplam(3, 3);
    yakin(t3.u, -1.154886, 1e-6, '3×3 T=3 u');
    yakin(t3.mutlakM, 0.701167, 1e-6, '3×3 T=3 |m|');
  });

  it('3×3 ızgarada Metropolis ve Wolff uzun koşuda tam sayımla %1 içinde', () => {
    for (const T of [2, 3]) {
      const tam = tamToplam(3, T);

      // Metropolis
      const dm = isingKur({ L: 3, T, h: 0, baslangic: 'rastgele', tohum: 100 + T });
      for (let i = 0; i < 3000; i++) metropolisTarama(dm);
      let uTop = 0;
      let mTop = 0;
      const ornek = 80000;
      for (let i = 0; i < ornek; i++) {
        metropolisTarama(dm);
        uTop += spinBasinaEnerji(dm);
        mTop += Math.abs(miknatislanma(dm));
      }
      yakin(uTop / ornek, tam.u, Math.abs(tam.u) * 0.01, `Metropolis 3×3 T=${T} u`);
      yakin(mTop / ornek, tam.mutlakM, tam.mutlakM * 0.01, `Metropolis 3×3 T=${T} |m|`);

      // Wolff
      const dw = isingKur({ L: 3, T, h: 0, baslangic: 'rastgele', tohum: 200 + T });
      for (let i = 0; i < 3000; i++) wolffAdim(dw);
      uTop = 0;
      mTop = 0;
      for (let i = 0; i < ornek; i++) {
        wolffAdim(dw);
        uTop += spinBasinaEnerji(dw);
        mTop += Math.abs(miknatislanma(dw));
      }
      yakin(uTop / ornek, tam.u, Math.abs(tam.u) * 0.01, `Wolff 3×3 T=${T} u`);
      yakin(mTop / ornek, tam.mutlakM, tam.mutlakM * 0.01, `Wolff 3×3 T=${T} |m|`);
    }
  });

  it('64×64 ızgarada T = 2 ve 3 için enerji Onsager ile %1 içinde', () => {
    for (const T of [2, 3]) {
      const beklenenU = onsagerU(T);
      const d = isingKur({ L: 64, T, h: 0, baslangic: T < TC ? 'yukari' : 'rastgele', tohum: 777 + T });
      // T = 3'te Wolff kümeleri küçük olduğundan Metropolis taramalarıyla tüm ızgara hızla ısınır
      for (let i = 0; i < 250; i++) metropolisTarama(d);
      let uTop = 0;
      const ornek = 300;
      for (let i = 0; i < ornek; i++) {
        metropolisTarama(d);
        uTop += spinBasinaEnerji(d);
      }
      yakin(uTop / ornek, beklenenU, Math.abs(beklenenU) * 0.01, `64×64 T=${T} u`);
    }
  });

  it('h ≠ 0 iken Wolff adım atmaz ve 2×2 blok küçültme beklenen boyutta', () => {
    const d = isingKur({ L: 8, T: 2.0, h: 0.5, baslangic: 'yukari', tohum: 9 });
    assert.equal(wolffAdim(d), 0);
    const cikti = new Int8Array(16);
    const yeniL = blokKucult(d.spinler, 8, cikti);
    assert.equal(yeniL, 4);
    assert.ok(cikti.every((s) => s === 1));
  });
});
