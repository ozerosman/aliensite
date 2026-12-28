import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { enAzAgirlikliEslestir, eslestirTamDP } from '../src/scripts/kubit/eslestirme.ts';
import {
  d3TamMantiksalHata,
  mantiksalHataMi,
  monteCarlo2B,
  monteCarlo3B,
  tekrarKoduHata,
  tohumluUretec,
  yuzeyCoz2B,
  yuzeyKoduKur,
  zSendromHesapla,
} from '../src/scripts/kubit/yuzey-kodu.ts';

const yakin = (a: number, b: number, tol: number, ad: string) =>
  assert.ok(Math.abs(a - b) <= tol, `${ad}: çıkan=${a}, beklenen=${b} ± ${tol}`);

describe('Gürültülü çipte bilgi saklamak — yüzey kodu ve MWPM', () => {
  it('tekrar kodu n = 3, 5, 7 (p = 0,01 ve p = 0,1)', () => {
    yakin(tekrarKoduHata(3, 0.01), 2.98e-4, 1e-10, 'n=3 p=0,01');
    yakin(tekrarKoduHata(5, 0.01), 9.8506e-6, 1e-11, 'n=5 p=0,01');
    yakin(tekrarKoduHata(7, 0.01), 3.4167e-7, 1e-12, 'n=7 p=0,01');
    yakin(tekrarKoduHata(3, 0.1), 0.028, 1e-10, 'n=3 p=0,1');
    yakin(tekrarKoduHata(5, 0.1), 0.00856, 1e-10, 'n=5 p=0,1');
    yakin(tekrarKoduHata(7, 0.1), 0.002728, 1e-10, 'n=7 p=0,1');
  });

  it('Blossom algoritması 60 rastgele grafikte tam bitmask DP ile birebir aynı ağırlığı verir', () => {
    const rast = tohumluUretec(4242);
    for (let rep = 0; rep < 60; rep++) {
      const k = 4 + (rep % 6); // k = 4..9
      const mes = new Float64Array(k * k);
      const sin = new Float64Array(k);
      for (let i = 0; i < k; i++) {
        sin[i] = 1 + Math.floor(rast() * 6);
        for (let j = i + 1; j < k; j++) {
          const w = 1 + Math.floor(rast() * 8);
          mes[i * k + j] = w;
          mes[j * k + i] = w;
        }
      }
      const dp = eslestirTamDP(mes, sin, k);
      const bl = enAzAgirlikliEslestir(mes, sin, k, true);
      assert.ok(Math.abs(bl.agirlik - dp.agirlik) < 1e-6, `rep=${rep} k=${k}: DP=${dp.agirlik}, Blossom=${bl.agirlik}`);
    }
  });

  it('d = 3 Z yüzleri ve 512 durum tam toplamı (±1e-6)', () => {
    const yapi = yuzeyKoduKur(3);
    const zKubitler = yapi.zYuzler.map((y) => y.kubitler);
    assert.deepEqual(zKubitler, [
      [0, 1, 3, 4],
      [2, 5],
      [3, 6],
      [4, 5, 7, 8],
    ]);

    const beklenen: [number, number][] = [
      [0.01, 0.00173099],
      [0.05, 0.0368644],
      [0.1, 0.119695],
      [0.15, 0.216874],
    ];
    for (const [p, hedef] of beklenen) {
      yakin(d3TamMantiksalHata(p), hedef, 1e-6, `d=3 p=${p}`);
    }
  });

  it('her tek hata her d’de onarılır; d = 5’te her iki hata onarılır', () => {
    for (const d of [3, 5, 7, 9]) {
      const yapi = yuzeyKoduKur(d);
      const hata = new Uint8Array(yapi.nVeri);
      for (let q = 0; q < yapi.nVeri; q++) {
        hata.fill(0);
        hata[q] = 1;
        const s = zSendromHesapla(yapi, hata);
        const coz = yuzeyCoz2B(yapi, s, true);
        const kalan = new Uint8Array(yapi.nVeri);
        for (let i = 0; i < yapi.nVeri; i++) kalan[i] = hata[i] ^ coz.duzeltme[i];
        assert.equal(mantiksalHataMi(d, kalan), false, `d=${d} tek hata q=${q} onarılmadı`);
      }
    }

    const y5 = yuzeyKoduKur(5);
    const hata = new Uint8Array(25);
    for (let a = 0; a < 25; a++) {
      for (let b = a + 1; b < 25; b++) {
        hata.fill(0);
        hata[a] = 1;
        hata[b] = 1;
        const s = zSendromHesapla(y5, hata);
        const coz = yuzeyCoz2B(y5, s, false);
        const gercekZl = (hata[0] ^ hata[1] ^ hata[2] ^ hata[3] ^ hata[4]) & 1;
        assert.equal(gercekZl ^ coz.zlParite, 0, `d=5 çift hata (${a},${b}) onarılmadı`);
      }
    }
  });

  it('2B eşik: d = 5 ve d = 9 eğrileri p = 0,103 ± 0,01’de kesişir (20 000 deneme, tohumlu)', () => {
    const y5 = yuzeyKoduKur(5);
    const y9 = yuzeyKoduKur(9);
    const pAlt = 0.093;
    const pUst = 0.113;
    const f5Alt = monteCarlo2B(y5, pAlt, 20000, 3810);
    const f9Alt = monteCarlo2B(y9, pAlt, 20000, 3811);
    const f5Ust = monteCarlo2B(y5, pUst, 20000, 3812);
    const f9Ust = monteCarlo2B(y9, pUst, 20000, 3813);
    // p = 0,093'te büyük kod daha iyi (f9 < f5); p = 0,113'te küçük kod daha iyi (f9 > f5)
    assert.ok(f9Alt < f5Alt, `p=${pAlt}: f9=${f9Alt} < f5=${f5Alt} olmalı`);
    assert.ok(f9Ust > f5Ust, `p=${pUst}: f9=${f9Ust} > f5=${f5Ust} olmalı`);
    const dAlt = f5Alt - f9Alt;
    const dUst = f9Ust - f5Ust;
    const pKesisim = pAlt + (pUst - pAlt) * (dAlt / (dAlt + dUst));
    yakin(pKesisim, 0.103, 0.01, '2B eşik kesişimi');
  });

  it('3B ölçüm hatalı kip: d = 5 ve d = 9 eğrileri p = 0,029 ± 0,005’te kesişir', () => {
    const y5 = yuzeyKoduKur(5);
    const y9 = yuzeyKoduKur(9);
    const pAlt = 0.024;
    const pUst = 0.034;
    const f5Alt = monteCarlo3B(y5, pAlt, 5000, 3820);
    const f9Alt = monteCarlo3B(y9, pAlt, 5000, 3821);
    const f5Ust = monteCarlo3B(y5, pUst, 5000, 3822);
    const f9Ust = monteCarlo3B(y9, pUst, 5000, 3823);
    assert.ok(f9Alt < f5Alt, `3B p=${pAlt}: f9=${f9Alt} < f5=${f5Alt} olmalı`);
    assert.ok(f9Ust > f5Ust, `3B p=${pUst}: f9=${f9Ust} > f5=${f5Ust} olmalı`);
    const dAlt = f5Alt - f9Alt;
    const dUst = f9Ust - f5Ust;
    const pKesisim = pAlt + (pUst - pAlt) * (dAlt / (dAlt + dUst));
    yakin(pKesisim, 0.029, 0.005, '3B eşik kesişimi');
  });
});
