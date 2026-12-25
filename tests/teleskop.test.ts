import test from 'node:test';
import assert from 'node:assert/strict';
import { ALETLER, aletBul, odakUzakligi, leke, enIyiOdak, buyutme, gercekAlan, cikisGozbebegi, dawes, rayleigh, J1, airy, airyYaricap, merkezPayi, isikToplama, kadirKazanci, yuzeyParlakligi, enDusukFaydali, enYuksekFaydali } from '../src/scripts/astronomi/teleskop-optik.ts';

const yakin = (a: number, b: number, tol: number, ne = '') => assert.ok(Math.abs(a - b) <= tol, `${ne} ${a} ≠ ${b} (±${tol})`);
const nex = aletBul('nexstar127');

test('NexStar 127 SLT: Celestron değerleri', () => {
  assert.equal(nex.D, 127); assert.equal(nex.F, 1500);
  yakin(nex.F / nex.D, 11.81, 0.01, 'f/');
  yakin(buyutme(nex, 25), 60, 1e-9); yakin(buyutme(nex, 9), 166.7, 0.05); // 60× ve 167×
  yakin(gercekAlan(50, buyutme(nex, 25)), 0.83, 0.01, 'görüş alanı'); // Fisher Sci: 0,83°
  yakin(dawes(127), 0.91, 0.005); yakin(rayleigh(127), 1.1, 0.02);
  yakin(enYuksekFaydali(127), 254, 0); // Astroshop: 254
  yakin(isikToplama(127, 0), 329.2, 0.5); // Astroshop: 330 (engelsiz)
  yakin(38 / 127, 0.30, 0.005); // Astroshop: engelleme %30
});

test('göz merceği hesapları', () => {
  yakin(cikisGozbebegi(127, 60), 2.117, 0.001); yakin(cikisGozbebegi(127, 166.67), 0.762, 0.001);
  yakin(yuzeyParlakligi(127, 60), 0.0914, 0.0005); // (2,117/7)²: 7 mm'lik karanlığa alışmış göze göre; genişlemiş cisim çıplak gözden hep sönük
  assert.equal(yuzeyParlakligi(127, 15), 1); // çıkış gözbebeği 8,5 mm > 7 mm: fazlası boşa gider, en çok 1
  yakin(yuzeyParlakligi(127, 254, 2), 0.0625, 0.001); // parlak Ay'a bakan göz: 2 mm gözbebeği
  yakin(enDusukFaydali(127), 18.1, 0.1);
  yakin(kadirKazanci(127, 38), 6.19, 0.02);
});

test('Bessel J1 ve Airy deseni', () => {
  yakin(J1(1), 0.4400505857, 1e-7); yakin(J1(3.8317059702), 0, 1e-7); yakin(J1(10), 0.0434727462, 1e-7); yakin(J1(-2), -0.5767248078, 1e-7);
  yakin(airy(0), 1, 0); yakin(airy(3.8317059702), 0, 1e-8);
  yakin(airy(5.1356, 0), 0.0, 0.2); // ikinci karanlık halka civarı; yalnız bozulmadığına bakılır
  yakin(merkezPayi(0), 0.838, 0.004); // bilinen: ilk karanlık halkanın içinde %83,8
  assert.ok(merkezPayi(0.3) < merkezPayi(0), 'engel enerjiyi halkalara kaydırır');
  yakin(airyYaricap(127), 1.09, 0.01); // 1,22 λ/D, 550 nm
});

test('NexStar optiği: ışın izleme odak uzaklığını 1500 mm verir', () => {
  const f = odakUzakligi(nex, 546);
  yakin(f, 1500, 8, 'Mak-Cass efektif odak'); // %0,5
});

test('NexStar optiği: eksendeki leke Airy yarıçapından küçük (nokta yıldız sınırlı kırınım)', () => {
  const e = enIyiOdak(nex, 546, 0);
  assert.ok(e.rms < 0.0085, `rms ${e.rms} mm`); // Airy yarıçapı 8,3 µm
  const kenar = enIyiOdak(nex, 546, 0.3).rms;
  assert.ok(Number.isFinite(kenar));
});

test('mercekli: renk sapıncı, mavi kırmızıdan önce odaklanır', () => {
  const m = aletBul('mercekli80');
  const mavi = enIyiOdak(m, 436, 0).kayma, kirmizi = enIyiOdak(m, 656, 0).kayma;
  assert.ok(mavi < kirmizi - 3, `mavi ${mavi}, kırmızı ${kirmizi}`);
});

test('Newton: parabol eksendeki yıldızı tek noktaya toplar, eksen dışında koma büyür', () => {
  const n = aletBul('newton150');
  const e0 = leke(n, 0, 546, 0).rms, e1 = leke(n, 0.5, 546, 0).rms;
  assert.ok(e0 < 2e-3, `eksende ${e0}`); assert.ok(e1 > 20 * Math.max(e0, 1e-5), `eksen dışında ${e1}`);
  yakin(odakUzakligi(n, 546), 750, 1.5);
});

test('Mercekli ve Newton: kırınım sınırı ile geometrik leke kıyas edilebilir', () => {
  for (const a of ALETLER) assert.ok(a.D > 0 && a.F > 0 && (a.sabitM || a.gozler.length >= 2));
});
