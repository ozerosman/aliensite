import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../src/scripts/elektronik/transistor-fizik.ts';

const yakin = (a: number, b: number, e: number, m?: string) => assert.ok(Math.abs(a / b - 1) <= e, `${m ?? ''} ${a} ≠ ${b}`);

test('BJT: IS, VBE(10 mA) = 0,70 V olacak biçimde bulunur; baz akımı VBE ile üstel artar (60 mV ≈ ×10)', () => {
  const n = F.bjtDenge(F.N3904, 1e-4, 5);
  assert.ok(n.ic > 5e-3 && n.ic < 30e-3);
  const a = F.bjtDenge(F.N3904, 1e-5, 5), b = F.bjtDenge(F.N3904, 1e-4, 5);
  const dec = (b.vbe - a.vbe) / Math.log10(b.ic / a.ic);
  assert.ok(dec > 0.058 && dec < 0.062, `dekat başına ${dec * 1000} mV`);
  yakin(F.bjtDenge(F.N3904, 10e-3 / F.bjtHfe(F.N3904, 10e-3), 1).vbe, 0.7, 0.01);
});

test('2N3904: hFE(10 mA, VCE = 1 V) datasheet aralığında (100–300); 100 mA\'de ≥ 30 ve 10 mA\'dekinden küçük', () => {
  const h10 = F.bjtHfe(F.N3904, 10e-3), h100 = F.bjtHfe(F.N3904, 100e-3), h1 = F.bjtHfe(F.N3904, 1e-3);
  assert.ok(h10 >= 100 && h10 <= 300, `${h10}`);
  assert.ok(h100 >= 30 && h100 < h10, `${h100}`);
  assert.ok(h1 >= 70 && h1 <= 300, `${h1}`);
  const h3906 = F.bjtHfe(F.N3906, 10e-3);
  assert.ok(h3906 >= 100 && h3906 <= 300, `${h3906}`);
});

test('doyma gerilimi: IC/IB = 10 iken VCE(sat) datasheet sınırının altında', () => {
  const v10 = F.bjtVceSat(F.N3904, 10e-3, 1e-3), v50 = F.bjtVceSat(F.N3904, 50e-3, 5e-3);
  assert.ok(v10 > 0.02 && v10 <= 0.2, `3904 @10 mA: ${v10}`);
  assert.ok(v50 > v10 && v50 <= 0.3, `3904 @50 mA: ${v50}`);
  assert.ok(F.bjtVceSat(F.N3906, 10e-3, 1e-3) <= 0.25);
  assert.ok(F.bjtVceSat(F.N3906, 50e-3, 5e-3) <= 0.4);
});

test('Early etkisi: aktif bölgede sabit IB ile VCE arttıkça IC yaklaşık (1 + VCE/VA) kadar artar', () => {
  const a = F.bjtDenge(F.N3904, 50e-6, 2), b = F.bjtDenge(F.N3904, 50e-6, 20);
  yakin(b.ic / a.ic, (1 + 20 / F.N3904.VA) / (1 + 2 / F.N3904.VA), 0.03);
  assert.equal(F.bjtBolge(a), 'aktif');
});

test('yük doğrusu: çalışma noktası hem aygıt eğrisinde hem doğruda; IB = 0 kesim, büyük IB doyma', () => {
  const vcc = 12, rc = 470;
  for (const ib of [20e-6, 60e-6, 120e-6]) {
    const q = F.bjtYuk(F.N3904, ib, vcc, rc);
    yakin(q.ic, (vcc - q.vce) / rc, 1e-6);
    yakin(q.ib, ib, 1e-6);
  }
  const kes = F.bjtYuk(F.N3904, 0, vcc, rc);
  assert.ok(kes.vce > 11.9 && F.bjtBolge(kes) === 'kesim');
  const doy = F.bjtYuk(F.N3904, 1e-3, vcc, rc);
  assert.ok(doy.vce < 0.2 && F.bjtBolge(doy) === 'doyma');
  assert.ok(doy.ic / doy.ib < F.bjtHfe(F.N3904, doy.ic), 'doymada IC/IB, β\'dan küçük');
  const orta = F.bjtYuk(F.N3904, 60e-6, vcc, rc);
  assert.equal(F.bjtBolge(orta), 'aktif');
  assert.ok(orta.vce > 3 && orta.vce < 9);
});

test('ısı: PD = 625 mW ile RθJA = 200 °C/W, 25 °C ortamda eklemi tam 150 °C yapar', () => {
  yakin(F.eklemSicakligi(F.N3904.Pd, F.N3904.Rth), 150, 1e-9);
  yakin(F.eklemSicakligi(F.N7000.Pd, F.N7000.Rth), 150, 1e-9);
  yakin(F.eklemSicakligi(F.BS250.Pd, F.BS250.Rth), 150, 1e-9);
});

test('tükenme bölgesi: ileri gerilimde daralır, terste genişler (W ∝ √(φ − V))', () => {
  assert.ok(F.tukenme(0.65) < F.tukenme(0) && F.tukenme(0) < F.tukenme(-5));
  yakin(F.tukenme(-F.PHI * 3), 2, 1e-9);
});

test('2N7000: RDS(on) 10 V\'ta ≈ 1,2 Ω (datasheet tipik), gFS ≈ 320 mS @ 200 mA, eşikte akım çok küçük', () => {
  yakin(F.mosRdsOn(F.N7000, 10), 1.2, 0.05);
  let vgs = 2.1;
  while (F.mosId(F.N7000, vgs, 10) < 0.2) vgs += 0.001;
  yakin(F.mosGm(F.N7000, vgs, 10), 0.32, 0.06);
  assert.ok(vgs > 2.8 && vgs < 3.6, `200 mA için VGS = ${vgs}`);
  assert.ok(F.mosId(F.N7000, 2.1, 10) < 1e-3, 'VGS = Vth iken yalnız birkaç mA\'in altında');
  assert.ok(F.mosId(F.N7000, 1.0, 10) < 1e-6, 'eşiğin çok altında: µA\'den küçük');
});

test('BS250P: RDS(on) −10 V\'ta ≈ 9 Ω (tipik); akım sınırı 230 mA\'e çok şey yetmez', () => {
  yakin(F.mosRdsOn(F.BS250, 10), 9, 0.05);
  assert.ok(F.mosId(F.BS250, 10, 10) > 0.23, 'doymada 10 V sürüşte sınırın üstüne çıkar: sınır akım değil sürüş seçer');
});

test('MOSFET: omik ve doyma bölgeleri VDS = Vov\'da sürekli birleşir; doymada akım VGS ile kare yasada artar', () => {
  const p = F.N7000, vgs = 5, vov = F.vovEtkin(p, vgs);
  yakin(F.mosId(p, vgs, vov - 1e-9), F.mosId(p, vgs, vov + 1e-9), 1e-6);
  const a = F.mosId(p, 4, 20), b = F.mosId(p, 6, 20);
  assert.ok(b / a > 2.5, `kare yasa: ${b / a}`);
  assert.equal(F.mosBolge(p, 5, 1), 'omik');
  assert.equal(F.mosBolge(p, 5, 8), 'doyma');
  assert.equal(F.mosBolge(p, 1, 8), 'kesim');
});

test('MOSFET yük doğrusu: ID = (Vcc − VDS)/Rd; kapı yeterince sürülünce VDS ≈ ID·RDS(on)', () => {
  const q = F.mosYuk(F.N7000, 10, 12, 100);
  yakin(q.id, (12 - q.vds) / 100, 1e-6);
  yakin(q.vds, q.id * F.mosRdsOn(F.N7000, 10), 0.1);
  assert.equal(F.mosBolge(F.N7000, 10, q.vds), 'omik');
  assert.ok(F.mosYuk(F.N7000, 0, 12, 100).vds > 11.99);
});

test('kanal kalınlığı: sıkışmada (doyma) savak ucunda 0; omikte düzgüne yakın; kaynaktan savağa tekdüze azalır', () => {
  const p = F.N7000;
  assert.ok(F.kanalKalinligi(p, 6, 20, 1) < 1e-6);
  assert.ok(F.kanalKalinligi(p, 6, 0.05, 1) > 0.95);
  yakin(F.kanalKalinligi(p, 6, 3, 0), 1, 1e-9);
  const k = [0, 0.25, 0.5, 0.75, 1].map((x) => F.kanalKalinligi(p, 6, 3, x));
  for (let i = 1; i < k.length; i++) assert.ok(k[i] <= k[i - 1] + 1e-12);
  assert.equal(F.kanalKalinligi(p, 0.5, 5, 0.3), 0);
});

test('işaret: PNP ve P kanalda büyüklük negatif okunur', () => {
  assert.equal(F.isaretli(5, 'npn'), 5);
  assert.equal(F.isaretli(5, 'pnp'), -5);
  assert.equal(F.isaretli(5, 'p'), -5);
});
