import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DER_RAD,
  HAZIR_DEVRELER,
  beklenen,
  chsh,
  devreCalistir,
  dolaniklik,
  enBuyukChsh,
  indirgenmis,
  kapiUygula,
  normKare,
  olc,
  sifirDurum,
  tohumluRng,
  zxVektor,
  type DevreAdimi,
} from '../src/scripts/kubit/iki-kubit.ts';

const yakin = (a: number, b: number, e = 1e-9, msg = '') =>
  assert.ok(Math.abs(a - b) <= e, `${msg}: ${a} ≠ ${b} (±${e})`);

const boy = (v: [number, number, number]) => Math.hypot(v[0], v[1], v[2]);

describe('iki kübit ve dolanıklık (18)', () => {
  it('Bell devresi H(1), CNOT(1→2): |00⟩ ve |11⟩ yarı yarıya, C = 1, iki Bloch oku 0 boyda', () => {
    const d = devreCalistir(HAZIR_DEVRELER.bell);
    yakin(d.re[0] ** 2 + d.im[0] ** 2, 0.5, 1e-9, 'P(00)');
    yakin(d.re[1] ** 2 + d.im[1] ** 2, 0, 1e-9, 'P(01)');
    yakin(d.re[2] ** 2 + d.im[2] ** 2, 0, 1e-9, 'P(10)');
    yakin(d.re[3] ** 2 + d.im[3] ** 2, 0.5, 1e-9, 'P(11)');
    yakin(dolaniklik(d), 1, 1e-9, 'C');
    yakin(boy(indirgenmis(d, 1)), 0, 1e-9, '|r1|');
    yakin(boy(indirgenmis(d, 2)), 0, 1e-9, '|r2|');
  });

  it('ayrık durum Ry(60°)(1), Ry(40°)(2): C = 0, iki okun boyu 1', () => {
    const d = devreCalistir(HAZIR_DEVRELER.ayrik);
    yakin(dolaniklik(d), 0, 1e-9, 'C');
    yakin(boy(indirgenmis(d, 1)), 1, 1e-9, '|r1|');
    yakin(boy(indirgenmis(d, 2)), 1, 1e-9, '|r2|');
  });

  it('yarım dolanık Ry(30°)(1), CNOT(1→2): C = 0,5, oklar 0,8660254, en büyük CHSH 2,2360680', () => {
    const d = devreCalistir(HAZIR_DEVRELER.yarim);
    yakin(dolaniklik(d), 0.5, 1e-9, 'C');
    yakin(boy(indirgenmis(d, 1)), 0.8660254037844386, 1e-7, '|r1|');
    yakin(boy(indirgenmis(d, 2)), 0.8660254037844386, 1e-7, '|r2|');
    yakin(enBuyukChsh(d), 2.23606797749979, 1e-7, 'max CHSH');
  });

  it('H(2), CNOT(2→1) ilk Bell devresiyle aynı durumu üretir', () => {
    const d1 = devreCalistir(HAZIR_DEVRELER.bell);
    const d2 = devreCalistir([
      { tur: 'H', kubit: 2 },
      { tur: 'CNOT21', kubit: 2 },
    ]);
    for (let i = 0; i < 4; i++) {
      yakin(d2.re[i], d1.re[i], 1e-9, `re[${i}]`);
      yakin(d2.im[i], d1.im[i], 1e-9, `im[${i}]`);
    }
  });

  it('Bell durumunda CHSH (a: 0°, 90°; b: 45°, −45°, z–x düzlemi) = 2,8284271', () => {
    const d = devreCalistir(HAZIR_DEVRELER.bell);
    const s = chsh(
      d,
      zxVektor(0 * DER_RAD),
      zxVektor(90 * DER_RAD),
      zxVektor(45 * DER_RAD),
      zxVektor(-45 * DER_RAD),
    );
    yakin(s, 2 * Math.SQRT2, 1e-7, 'CHSH');
    yakin(beklenen(d, zxVektor(0), zxVektor(60 * DER_RAD)), 0.5, 1e-9, 'E(0,60)');
  });

  it('CNOT(1→2) = H(2)·CZ·H(2) ve her kapı normu korur', () => {
    // Genel dolanık-karışık fazlı başlangıç durumu
    const bas = devreCalistir([
      { tur: 'Ry', kubit: 1, aci: 1.1 },
      { tur: 'S', kubit: 1 },
      { tur: 'Rx', kubit: 2, aci: 0.7 },
      { tur: 'T', kubit: 2 },
    ]);

    const cnot = kapiUygula(bas, { tur: 'CNOT12', kubit: 1 });
    let hczh = kapiUygula(bas, { tur: 'H', kubit: 2 });
    hczh = kapiUygula(hczh, { tur: 'CZ', kubit: 1 });
    hczh = kapiUygula(hczh, { tur: 'H', kubit: 2 });
    for (let i = 0; i < 4; i++) {
      yakin(cnot.re[i], hczh.re[i], 1e-9, `CNOT=H·CZ·H re[${i}]`);
      yakin(cnot.im[i], hczh.im[i], 1e-9, `CNOT=H·CZ·H im[${i}]`);
    }

    const tumKapilar: DevreAdimi[] = [
      { tur: 'X', kubit: 1 },
      { tur: 'Y', kubit: 2 },
      { tur: 'Z', kubit: 1 },
      { tur: 'H', kubit: 2 },
      { tur: 'S', kubit: 1 },
      { tur: 'T', kubit: 2 },
      { tur: 'Rx', kubit: 1, aci: 0.9 },
      { tur: 'Ry', kubit: 2, aci: 1.3 },
      { tur: 'Rz', kubit: 1, aci: -0.4 },
      { tur: 'CNOT12', kubit: 1 },
      { tur: 'CNOT21', kubit: 2 },
      { tur: 'CZ', kubit: 1 },
      { tur: 'SWAP', kubit: 1 },
    ];
    let cur = sifirDurum();
    for (const kapi of tumKapilar) {
      cur = kapiUygula(cur, kapi);
      yakin(normKare(cur), 1, 1e-12, `norm ${kapi.tur}`);
    }
  });

  it('Bell durumunda 100 000 ölçüm: aynı eksende hep aynı; 60° farkla uyuşma 0,75 (±0,01)', () => {
    const bell = devreCalistir(HAZIR_DEVRELER.bell);
    const rng = tohumluRng(42);
    const e0 = zxVektor(0);
    const e35 = zxVektor(35 * DER_RAD);
    const e60 = zxVektor(60 * DER_RAD);

    let ayniEx = 0;
    const N = 100_000;
    for (let i = 0; i < N; i++) {
      const m1 = olc(bell, 1, e35, rng);
      const m2 = olc(m1.durum, 2, e35, rng);
      if (m1.sonuc === m2.sonuc) ayniEx++;
    }
    assert.equal(ayniEx, N, 'aynı eksende sonuçlar her zaman aynı olmalı');

    let ayni60 = 0;
    for (let i = 0; i < N; i++) {
      const m1 = olc(bell, 1, e0, rng);
      const m2 = olc(m1.durum, 2, e60, rng);
      if (m1.sonuc === m2.sonuc) ayni60++;
    }
    const oran = ayni60 / N;
    yakin(oran, 0.75, 0.01, `60° uyuşma oranı=${oran}`);
  });
});
