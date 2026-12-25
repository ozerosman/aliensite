// Yıldızlar ve Samanyolu (v0.33): koordinat dönüşümleri, birimler, parlaklık, kol modeli. Çalıştırmak için: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PC_AB, PC_IY, R0, MERKEZ, KOLLAR, CUBUK, ekvVektor, ekvdenEkliptik, galaktikKartezyen, galaktikEkvatoral, galaktikYon, yildizEkliptik, mutlakKadir, gorunurKadir, GUNES_MUTLAK_KADIR, paralakstanPc, isikYili, yolaCikisYili, yilYaz, kolYaricapi, kolNoktalari, kolTam, galaktosentrik, azimutKartezyen, modelNoktalari, aralik, sicaklikBV } from '../src/scripts/astronomi/galaksi.ts';

const DER = Math.PI / 180;
const yakin = (a: number, b: number, h: number, ad = '') => assert.ok(Math.abs(a - b) <= h, `${ad} ${a} ≠ ${b} ± ${h}`);
const radec = (v: number[]) => ({ ra: ((Math.atan2(v[1], v[0]) / DER) + 360) % 360, dec: Math.asin(v[2] / Math.hypot(...v)) / DER });

test('galaktik merkez yönü (l = 0, b = 0): RA 266,405°, Dec −28,936°', () => {
  const { ra, dec } = radec(galaktikEkvatoral(galaktikKartezyen(0, 0, 1)));
  yakin(ra, 266.405, 0.01, 'ra'); yakin(dec, -28.936, 0.01, 'dec');
});
test('kuzey galaktik kutup: RA 192,859°, Dec +27,128°', () => {
  const { ra, dec } = radec(galaktikEkvatoral(galaktikKartezyen(0, 90, 1)));
  yakin(ra, 192.859, 0.01, 'ra'); yakin(dec, 27.128, 0.01, 'dec');
});
test('ekvatoral → galaktik → ekvatoral gidiş dönüşü uzunluk ve yön korur', () => {
  for (const [ra, dec] of [[10, 20], [200, -70], [310, 45]]) {
    const g = galaktikYon(ra, dec);
    const geri = radec(galaktikEkvatoral(galaktikKartezyen(g.l, g.b, 1)));
    yakin(geri.ra, ra, 1e-9); yakin(geri.dec, dec, 1e-9);
  }
  yakin(Math.hypot(...galaktikEkvatoral([3, 4, 12])), 13, 1e-12, 'dönüşüm dik olmalı');
});
test('ekliptik çevirisi: gök kutbu 23,44° yana yatar, ekinoks yönü sabit', () => {
  const k = ekvdenEkliptik(ekvVektor(0, 90));
  yakin(Math.asin(k[2]) / DER, 90 - 23.43928, 1e-4);
  assert.deepEqual(ekvdenEkliptik(ekvVektor(0, 0)).map((x) => Math.round(x * 1e9) / 1e9), [1, 0, 0]);
  yakin(yildizEkliptik(0, 0, 10)[0], 10, 1e-9);
});

test('birimler: 1 pc = 206265 AB = 3,2616 ışık yılı; paralaks → uzaklık', () => {
  yakin(PC_AB, 206264.806, 0.01); yakin(PC_IY, 3.26156, 1e-5);
  yakin(paralakstanPc(768.5), 1.301, 0.001, 'Proxima paralaksı 768,5 mas');
  yakin(isikYili(1), 3.2616, 1e-4);
});
test('mutlak kadir: Sirius ≈ +1,4, Vega ≈ +0,6, Güneş 10 pc\'te 4,83', () => {
  yakin(mutlakKadir(-1.46, 2.637), 1.42, 0.02, 'Sirius');
  yakin(mutlakKadir(0.03, 7.68), 0.60, 0.02, 'Vega');
  yakin(gorunurKadir(GUNES_MUTLAK_KADIR, 10), 4.83, 1e-12);
  yakin(gorunurKadir(GUNES_MUTLAK_KADIR, 1), -0.17, 1e-12, '1 pc\'ten Güneş');
});
test('Alfa Centauri\'den bakınca Güneş Kassiopeia yönünde ve ≈ 0,4 kadir', () => {
  // Alfa Cen A: RA 219,905°, Dec −60,838°, 1,3248 pc. Güneş tam karşı yönde.
  const ra = (219.905 + 180) % 360, dec = 60.838;
  assert.ok(ra > 0 && ra < 50 && dec > 46 && dec < 77, `Kassiopeia sınırları içinde değil: ${ra}, ${dec}`);
  yakin(gorunurKadir(GUNES_MUTLAK_KADIR, 1.3248), 0.44, 0.01);
});
test('ışık yola çıktığında: yıl hesabı ve MÖ/MS yazımı', () => {
  assert.equal(yolaCikisYili(1272 / PC_IY, 2026), 754);
  assert.equal(yolaCikisYili(0, 2026), 2026);
  assert.equal(yolaCikisYili(11600 / PC_IY, 2026), -9575, 'MÖ 9575 (yıl 0 yok)');
  assert.equal(yilYaz(-9575), 'MÖ 9575'); assert.equal(yilYaz(-24556), 'MÖ 24.556'); assert.equal(yilYaz(754), 'MS 754');
});
test('renk: B−V 0,65 ≈ 5750 K (Güneş), B−V 0 ≈ 10 000 K', () => {
  yakin(sicaklikBV(0.65), 5750, 150); yakin(sicaklikBV(0), 9600, 700);
});

test('Güneş galaksi modelinde merkezden R0 = 8,15 kpc, β = 0', () => {
  const g = galaktosentrik([0, 0, 0]);
  yakin(g.R, R0, 1e-9); yakin(g.beta, 0, 1e-9);
  yakin(azimutKartezyen(R0, 0)[0], 0, 1e-9);
  yakin(Math.hypot(MERKEZ[0] - R0, MERKEZ[1]), 0, 1e-9);
});
test('kol modeli: R_kink\'te yarıçap tablodaki değer; Güneş Yerel kolun yakınında', () => {
  for (const k of KOLLAR) yakin(kolYaricapi(k, k.bKink), k.rKink, 1e-9, k.id);
  const enYakin = (id: string) => Math.min(...kolNoktalari(KOLLAR.find((k) => k.id === id)!, 400).map((p) => Math.hypot(p[0], p[1])));
  assert.ok(enYakin('yerel') < 600, `Yerel kol Güneş'e ${enYakin('yerel')} pc`);
  const per = enYakin('perseus'), sgr = enYakin('sgr-car');
  assert.ok(per > 1500 && per < 2600, `Perseus ${per}`);
  assert.ok(sgr > 900 && sgr < 1900, `Yay–Karina ${sgr}`);
});
test('çubuk: yakın ucu pozitif boylamda, ~5 kpc yarı uzunlukta', () => {
  const uc: [number, number, number] = [MERKEZ[0] - CUBUK.yariUzunluk * Math.cos(CUBUK.aci * DER), CUBUK.yariUzunluk * Math.sin(CUBUK.aci * DER), 0];
  const l = Math.atan2(uc[1], uc[0]) / DER;
  assert.ok(l > 25 && l < 40, `yakın uç l = ${l}`);
});
test('model noktaları: tekrarlanabilir, diske ve çubuğa dağılmış, 20 kpc dışına taşmıyor', () => {
  const a = modelNoktalari(8000, 7), b = modelNoktalari(8000, 7);
  assert.deepEqual(Array.from(a.yer.slice(0, 30)), Array.from(b.yer.slice(0, 30)));
  let en = 0; const sayim = [0, 0, 0, 0, 0, 0, 0];
  for (let i = 0; i < 8000; i++) { sayim[a.tur[i]]++; en = Math.max(en, aralik([a.yer[i * 3], a.yer[i * 3 + 1], a.yer[i * 3 + 2]], MERKEZ)); }
  assert.ok(en < 20000, `en uzak ${en}`);
  assert.ok(sayim.every((s) => s > 20), `bileşen sayıları ${sayim}`);
});

test('kollar öbür yarıya, ölçülen aralığın ötesine aynı sarmal açısıyla uzanır', () => {
  for (const k of KOLLAR) {
    const [b0, b1] = kolTam(k);
    assert.ok(b0 < k.ciz[0] && b1 >= k.ciz[1], k.id);
    // uzantıda yarıçap kolYaricapi ile aynı formülden gelir: süreklilik
    const r1 = kolYaricapi(k, k.ciz[1]), r2 = kolYaricapi(k, k.ciz[1] + 1);
    assert.ok(Math.abs(r2 / r1 - 1) < 0.05);
  }
  // en az bir kol galaksi merkezinin ötesine (Güneş'ten bakınca uzak yarıya) geçer: Güneş'e uzaklık > R0
  const uzak = KOLLAR.some((k) => kolNoktalari(k, 80, kolTam(k)).some((p) => Math.hypot(p[0], p[1]) > R0 + 2000));
  assert.ok(uzak);
  const { tur } = modelNoktalari(20000, 5);
  const say = (t: number) => tur.filter((x) => x === t).length;
  assert.ok(say(4) > 1000 && say(5) > 100 && say(6) > 500, 'uzantı, pembe bulutsu ve toz noktaları var');
});
