import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as I from '../src/scripts/gorelilik/ivmeli.ts';

const yuzdeBindeBir = (a: number, b: number, ad: string) => {
  const bagil = Math.abs(a - b) / Math.max(1e-15, Math.abs(b));
  assert.ok(bagil <= 0.001, `${ad}: ${a} ≠ ${b} (bağıl fark ${(bagil * 100).toFixed(4)}%)`);
};

test('1 g ivme ışık yılı / yıl² biriminde 1,0323', () => {
  yuzdeBindeBir(I.G_YIL, 1.0323, '1 g');
});

test('hedef tablosu: gezgin saati, Dünya saati ve en büyük γ (%0,1 içinde)', () => {
  const beklenen: [string, number, number, number, number, number][] = [
    ['Alfa Centauri (1 g)', 4.37, 1, 3.582, 6.003, 3.256],
    ['Vega (1 g)', 25, 1, 6.440, 26.87, 13.90],
    ['Galaksinin merkezi (1 g)', 26_000, 1, 19.76, 26_002, 13_421],
    ['Andromeda (1 g)', 2_500_000, 1, 28.60, 2_500_002, 1_290_370],
    ['Vega (0,5 g)', 25, 0.5, 10.45, 28.61, 7.452],
    ['Vega (2 g)', 25, 2, 3.857, 25.95, 26.81],
  ];
  for (const [ad, d, gKat, tauB, tB, gB] of beklenen) {
    const oz = I.yolculukOzeti(d, I.ivmeG(gKat));
    yuzdeBindeBir(oz.gezgin, tauB, `${ad} gezgin`);
    yuzdeBindeBir(oz.dunya, tB, `${ad} Dünya`);
    yuzdeBindeBir(oz.enBuyukGama, gB, `${ad} en büyük γ`);
  }
});

test('1 yıl 1 g hızlanma: hız 0,7748c, yol 0,5636 ışık yılı, Dünya 1,187 yıl', () => {
  const a = I.ivmeG(1);
  const h = I.hizlanma(1, a);
  yuzdeBindeBir(h.v, 0.7748, 'v');
  yuzdeBindeBir(h.x, 0.5636, 'x');
  yuzdeBindeBir(h.t, 1.187, 't');
  // Alfa Centauri'nin ilk yarısında durum() aynı sonucu verir
  const d = I.durum(1, 4.37, a);
  assert.ok(Math.abs(d.v - h.v) < 1e-12);
  assert.ok(Math.abs(d.x - h.x) < 1e-12);
  assert.ok(Math.abs(d.t - h.t) < 1e-12);
  assert.equal(d.itis, 1);
});

test('Andromeda ortasında 1 − v farkı γ üzerinden ~3e-13 doğrulukla bulunur', () => {
  const a = I.ivmeG(1);
  const oz = I.yolculukOzeti(2_500_000, a);
  const orta = I.durum(oz.gezgin / 2, 2_500_000, a);
  assert.ok(orta.birEksiV > 2.9e-13 && orta.birEksiV < 3.1e-13, `1 - v = ${orta.birEksiV}`);
  // Doğrudan 1 - v değil, γ'dan gelen formülle tutarlı: 1 - v = 1 / (γ² (1 + v))
  const beklenen = 1 / (oz.enBuyukGama * oz.enBuyukGama * (1 + orta.v));
  assert.ok(Math.abs(orta.birEksiV - beklenen) < 1e-25);
  assert.equal(I.hizMetni(orta.v, orta.birEksiV), 'ışık hızının 3·10⁻¹³ kadar altında');
});

test('ikinci yarı birincinin aynadaki hâli: simetri ve sınır koşulları', () => {
  const d = 25, a = I.ivmeG(1);
  const oz = I.yolculukOzeti(d, a);
  const bas = I.durum(0, d, a);
  const orta = I.durum(oz.gezgin / 2, d, a);
  const son = I.durum(oz.gezgin, d, a);

  assert.equal(bas.x, 0);
  assert.equal(bas.t, 0);
  assert.equal(bas.v, 0);
  assert.equal(bas.gama, 1);

  assert.ok(Math.abs(orta.x - d / 2) < 1e-10);
  assert.ok(Math.abs(orta.t - oz.dunya / 2) < 1e-10);
  assert.ok(Math.abs(orta.gama - oz.enBuyukGama) < 1e-10);

  assert.ok(Math.abs(son.x - d) < 1e-10);
  assert.ok(Math.abs(son.t - oz.dunya) < 1e-10);
  assert.ok(Math.abs(son.v) < 1e-12);
  assert.ok(Math.abs(son.gama - 1) < 1e-12);

  for (const oran of [0.1, 0.25, 0.45]) {
    const s1 = I.durum(oz.gezgin * oran, d, a);
    const s2 = I.durum(oz.gezgin * (1 - oran), d, a);
    assert.ok(Math.abs(s1.x + s2.x - d) < 1e-10, 'konum simetrisi');
    assert.ok(Math.abs(s1.t + s2.t - oz.dunya) < 1e-10, 'Dünya zamanı simetrisi');
    assert.ok(Math.abs(s1.v - s2.v) < 1e-12, 'hız simetrisi');
    assert.ok(Math.abs(s1.gama - s2.gama) < 1e-12, 'γ simetrisi');
    assert.equal(s1.itis, 1);
    assert.equal(s2.itis, -1);
  }
});

test('Newton sınırı: küçük ivme ve kısa yolda τ ≈ 2√(d/a)', () => {
  const a = 1e-4;
  const d = 1e-3; // ad = 1e-7 ≪ 1
  const oz = I.yolculukOzeti(d, a);
  const newton = 2 * Math.sqrt(d / a);
  yuzdeBindeBir(oz.gezgin, newton, 'Newton τ');
  yuzdeBindeBir(oz.dunya, newton, 'Newton t');
  assert.ok(Math.abs(oz.enBuyukGama - 1) < 1e-6);
});

test('hız metni 0,99c eşiğinde biçim değiştirir', () => {
  assert.equal(I.hizMetni(0.77483, 0.22517), '0,7748 c');
  assert.equal(I.hizMetni(0.99, 0.01), '0,9900 c');
  assert.ok(I.hizMetni(0.995, 0.005).includes('ışık hızının'));
  assert.ok(I.hizMetni(0.995, 0.005).includes('kadar altında'));
});
