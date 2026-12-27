import test from 'node:test';
import assert from 'node:assert/strict';
import { hidrojenNm, fotonEv, iyonNm, iyonlasmaEv, ELEMENTLER, N, blok, dizilim, enOlasi, etkinYuk, kabukProfili, radyal, sonTepe, yaricap, yer } from '../src/scripts/kimya/atom.ts';
const yakin = (a: number, b: number, e: number) => assert.ok(Math.abs(a - b) < e, `${a} ≠ ${b}`);
test('118 element, elektron sayısı proton sayısına eşit', () => { assert.equal(N, 118); assert.equal(new Set(ELEMENTLER.map((e) => e.sembol)).size, 118); for (let z = 1; z <= N; z++) assert.equal(dizilim(z).reduce((t, k) => t + k.e, 0), z, `Z=${z}`); });
test('Slater etkin yükleri bilinen değerlerde', () => { yakin(etkinYuk(2, 1, 0), 1.7, 1e-9); yakin(etkinYuk(6, 2, 1), 3.25, 1e-9); yakin(etkinYuk(11, 3, 0), 2.2, 1e-9); yakin(etkinYuk(17, 3, 1), 6.1, 1e-9); yakin(etkinYuk(26, 4, 0), 3.75, 1e-9); yakin(etkinYuk(26, 3, 2), 6.25, 1e-9); });
test('hidrojende en olası uzaklık a0; satırda sağa küçülür, alkalide sıçrar', () => { yakin(yaricap(1), 1, 1e-9); for (const [a, b] of [[3, 10], [11, 18]]) for (let z = a; z < b; z++) assert.ok(yaricap(z + 1) < yaricap(z)); for (const z of [2, 10, 18, 36, 54, 86]) assert.ok(yaricap(z + 1) > 2 * yaricap(z)); });
test('profil: her elektron bir kez sayılır, tepe n*²/Z* yerinde', () => { const f = kabukProfili(26); let t = 0; for (let r = 0.002; r < 40; r += 0.004) t += f(r).reduce((a, b) => a + b) * 0.004; yakin(t, 26, 0.2); const g = kabukProfili(1); assert.ok(g(1)[0] > g(0.95)[0] && g(1)[0] > g(1.05)[0]); yakin(enOlasi(1, 1, 0), 1, 1e-9); });
test('radyal: düğüm sayısı n-l-1, 1s ve 2p tepeleri', () => { for (let n = 1; n < 8; n++) for (let l = 0; l < Math.min(n, 4); l++) { let d = 0, o = radyal(n, l, 0.001); for (let x = 0.01; x < 60; x += 0.01) { const y = radyal(n, l, x); if (y * o < 0) d++; if (y) o = y; } assert.equal(d, n - l - 1, `${n},${l}`); } yakin(sonTepe(1, 0), 2, 0.02); yakin(sonTepe(2, 1), 4, 0.02); });
test('tablo: yerler tek, bilinen köşeler', () => { assert.equal(new Set(ELEMENTLER.map((e) => yer(e.z).join())).size, 118); assert.deepEqual(yer(2), [17, 0]); assert.deepEqual(yer(5), [12, 1]); assert.deepEqual(yer(26), [7, 3]); assert.deepEqual(yer(57), [2, 7.5]); assert.deepEqual(yer(71), [2, 5]); assert.deepEqual(yer(118), [17, 6]); assert.equal(blok(26), 2); assert.equal(blok(6), 1); assert.equal(blok(92), 3); });
test('hidrojen çizgileri: 656, 486, 434, 410 nm; 2den 1e morötesi 122 nm', () => { assert.deepEqual([3, 4, 5, 6].map((n) => Math.round(hidrojenNm(n, 2))), [656, 486, 434, 410]); assert.equal(Math.round(hidrojenNm(2, 1)), 122); yakin(fotonEv(hidrojenNm(2, 1)), 10.2, 0.01); });
test('tek elektronlu iyonlar (H, He⁺, Li²⁺): boşluk dalga boyları (±0,02 nm) ve iyonlaşma enerjisi (±0,01 eV)', () => {
  const tablo: [number, number, number, number, number][] = [
    [3, 2, 656.47, 164.05, 72.91],
    [4, 3, 1875.63, 468.72, 208.31],
    [6, 4, 2625.88, 656.20, 291.63],
    [8, 4, 1945.10, 486.08, 216.02],
    [5, 4, 4052.28, 1012.66, 450.04],
    [7, 5, 4653.79, 1162.97, 516.85],
    [9, 6, 5908.23, 1476.46, 656.16],
  ];
  for (const [u, a, h, he, li] of tablo) {
    yakin(iyonNm(1, u, a), h, 0.02);
    yakin(iyonNm(2, u, a), he, 0.02);
    yakin(iyonNm(3, u, a), li, 0.02);
  }
  // Çekirdek kütlesi farkı: He⁺ 6→4 çizgisi H 3→2'nin azıcık altında
  assert.ok(iyonNm(2, 6, 4) < iyonNm(1, 3, 2));
  assert.ok(iyonNm(3, 9, 6) < iyonNm(2, 6, 4));
  // Son elektronu sökme enerjisi (eV)
  yakin(iyonlasmaEv(1), 13.60, 0.01);
  yakin(iyonlasmaEv(2), 54.42, 0.01);
  yakin(iyonlasmaEv(3), 122.44, 0.01);
});
