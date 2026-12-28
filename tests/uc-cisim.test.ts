import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  acisalMomentum,
  enerji,
  hazirSistem,
  konumFarki,
  momentum,
  sistemKopyala,
  sistemKur,
  zamanIlerle,
} from '../src/scripts/fizik/uc-cisim.ts';

function yakin(actual: number, expected: number, tol: number, ad: string) {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${ad}: beklenen ${expected} ± ${tol}, çıkan ${actual} (fark ${Math.abs(actual - expected)})`,
  );
}

describe('Üç cisim ve sekiz çizen yıldızlar (29)', () => {
  it('sekiz yörüngesi: E = -1,287142 ve T = 6,32591398 sonunda başlangıca 1e-6 içinde döner', () => {
    const bas = sistemKur(hazirSistem('sekiz'));
    const d = sistemKopyala(bas);
    yakin(enerji(d), -1.287142, 1e-6, 'sekiz enerji');
    const T = 6.32591398;
    zamanIlerle(d, T, 1e-11);
    assert.equal(d.carpisti, false);
    const fark = konumFarki(d, bas);
    assert.ok(fark < 1e-6, `sekiz periyot dönüş farkı < 1e-6 olmalı, çıkan ${fark}`);
    yakin(enerji(d), bas.e0, 1e-8, 'sekiz enerji korunumu');
  });

  it('Lagrange eşkenar üçgeni: bir turda (T = 3,627599) başa döner (±1e-6)', () => {
    const bas = sistemKur(hazirSistem('ucgen'));
    const d = sistemKopyala(bas);
    const T = (2 * Math.PI) / Math.sqrt(3);
    yakin(T, 3.627599, 1e-6, 'üçgen periyot');
    zamanIlerle(d, T, 1e-11);
    const fark = konumFarki(d, bas);
    assert.ok(fark < 1e-6, `üçgen periyot dönüş farkı < 1e-6 olmalı, çıkan ${fark}`);
  });

  it('iki cisim (a = 1, M = 1, e = 0,5): periyot 6,283185 ve 10 turda enerji ±1e-8', () => {
    const a = 1;
    const e = 0.5;
    const m1 = 0.6;
    const m2 = 0.4;
    const M = m1 + m2;
    const rp = a * (1 - e);
    const vp = Math.sqrt((M * (1 + e)) / (a * (1 - e)));
    const bas = sistemKur([
      { m: m1, x: -m2 * rp, y: 0, vx: 0, vy: -m2 * vp },
      { m: m2, x: m1 * rp, y: 0, vx: 0, vy: m1 * vp },
    ]);
    const d = sistemKopyala(bas);
    const T = 2 * Math.PI;
    yakin(T, 6.283185, 1e-6, 'iki cisim periyot');

    const L0 = acisalMomentum(d);
    zamanIlerle(d, 10 * T, 1e-11);
    assert.equal(d.carpisti, false);
    yakin(enerji(d), bas.e0, 1e-8, 'iki cisim 10 tur enerji');
    yakin(acisalMomentum(d), L0, 1e-9, 'iki cisim açısal momentum');
    const p = momentum(d);
    yakin(Math.hypot(p.px, p.py), 0, 1e-10, 'iki cisim momentum');
    const fark = konumFarki(d, bas);
    assert.ok(fark < 1e-5, `iki cisim 10 tur sonunda başa dönmeli, fark ${fark}`);
  });

  it('Pisagor problemi: E = -12,816667, t = 70 te m=3 kaçar, m=4 ve 5 çift kalır, enerji sapması < 1e-6', () => {
    const d = sistemKur(hazirSistem('pisagor'));
    yakin(enerji(d), -12.816667, 1e-6, 'Pisagor başlangıç enerjisi');
    zamanIlerle(d, 70, 1e-11, 500000);
    assert.equal(d.carpisti, false, 'Pisagor t=70 e kadar çarpışmadan ilerlemeli');

    const eSapma = Math.abs(enerji(d) - d.e0);
    assert.ok(eSapma < 1e-6, `Pisagor enerji sapması < 1e-6 olmalı, çıkan ${eSapma}`);

    // t = 70'te 3 kütleli (indeks 0) uzaklaşmış, 4 (1) ile 5 (2) birbirine yakın çift kalmış olmalı
    const r01 = Math.hypot(d.y[4] - d.y[0], d.y[5] - d.y[1]);
    const r02 = Math.hypot(d.y[8] - d.y[0], d.y[9] - d.y[1]);
    const r12 = Math.hypot(d.y[8] - d.y[4], d.y[9] - d.y[5]);
    assert.ok(r12 < 5, `4 ve 5 çift kalmalı (r12 = ${r12})`);
    assert.ok(r01 > 10 && r02 > 10, `3 kütleli cisim kaçmalı (r01 = ${r01}, r02 = ${r02})`);
  });
});
