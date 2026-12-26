// Galaksiler çarpışınca: kısıtlı üç cisim benzetimi. Geri alma, belirlilik, bozulmamış disk, kuyruk yönü. Çalıştırmak için: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Kisitli, VARSAYILAN, diskDonusumu, uygula, ters, kisitliCalistir, type KisitliAyar } from '../src/scripts/astronomi/carpisma/kisitli.ts';
import { MYR_BIRIM } from '../src/scripts/astronomi/carpisma/ikicisim.ts';

const kucuk = (o: Partial<KisitliAyar> = {}): KisitliAyar => ({ ...VARSAYILAN, n1: 1500, ng: 0, kare: 40, dt: 1, sonra: 600, ...o });

test('disk dönüşümü dik; i = 0 ise dönme ekseni z, i = 90° ise z ekseni yörünge düzleminde', () => {
  const R = diskDonusumu(37, 111);
  const sat = [0, 1, 2].map((i) => Math.hypot(R[3 * i], R[3 * i + 1], R[3 * i + 2]));
  sat.forEach((s) => assert.ok(Math.abs(s - 1) < 1e-12));
  assert.deepEqual(uygula(diskDonusumu(0, 50), 0, 0, 1).map((x) => Math.round(x * 1e9) / 1e9), [0, 0, 1]);
  assert.ok(Math.abs(uygula(diskDonusumu(90, 50), 0, 0, 1)[2]) < 1e-12);
});

test('ters(): aynı düzlem, ters dönme (dönme ekseni işaret değiştirir)', () => {
  const a = { egim: [30, 120] as [number, number], dugum: [15, 200] as [number, number] };
  const b = ters(a);
  for (const g of [0, 1]) {
    const n1 = uygula(diskDonusumu(a.egim[g], a.dugum[g]), 0, 0, 1), n2 = uygula(diskDonusumu(b.egim[g], b.dugum[g]), 0, 0, 1);
    for (let k = 0; k < 3; k++) assert.ok(Math.abs(n1[k] + n2[k]) < 1e-12, `galaksi ${g}`);
  }
});

test('başlangıç: çekirdek uzaklığı r0, kütle merkezi başlangıçta', () => {
  const s = new Kisitli(kucuk());
  const { c1, c2 } = s.cekirdekKonum(s.tBas);
  assert.ok(Math.abs(Math.hypot(c2[0] - c1[0], c2[1] - c1[1]) - 60) < 1e-9);
  assert.ok(Math.abs(s.m1 * c1[0] + s.m2 * c2[0]) < 1e-3);
});

test('zamanı geri almak başlangıç durumuna döndürür (gazsız): KDK adımı geri alınabilir', () => {
  const s = new Kisitli(kucuk());
  const x0 = Float64Array.from(s.x), v0 = Float64Array.from(s.v);
  const dt = 0.8 / MYR_BIRIM, N = 400;
  for (let i = 0; i < N; i++) s.adim(dt);
  let uzak = 0;
  for (let i = 0; i < x0.length; i++) uzak = Math.max(uzak, Math.abs(s.x[i] - x0[i]));
  assert.ok(uzak > 1, 'ileri giderken parçacıklar gerçekten hareket etmeli');
  for (let i = 0; i < N; i++) s.adim(-dt);
  let hata = 0, hataV = 0;
  for (let i = 0; i < x0.length; i++) { hata = Math.max(hata, Math.abs(s.x[i] - x0[i])); hataV = Math.max(hataV, Math.abs(s.v[i] - v0[i])); }
  assert.ok(hata < 1e-6, `konum hatası ${hata} kpc`);
  assert.ok(hataV < 1e-4, `hız hatası ${hataV} km/s`);
});

test('aynı ayar aynı kareleri verir; zaman çubuğunu ileri geri sarınca sahne aynı kalır', () => {
  const a = kisitliCalistir(kucuk()), b = kisitliCalistir(kucuk());
  assert.deepEqual(a.kareler[a.kareler.length - 1], b.kareler[b.kareler.length - 1]);
  const [t0, t1] = a.aralikMyr;
  const T = [t0 + 0.37 * (t1 - t0), t0 + 0.81 * (t1 - t0), t0 + 0.12 * (t1 - t0)];
  const ilk = a.konumlar(T[0]);
  const kopya = Float32Array.from(ilk);
  a.konumlar(T[1]); a.konumlar(T[2]); a.konumlar(t1 + 50); a.konumlar(t0 - 50);
  assert.deepEqual(Float32Array.from(a.konumlar(T[0])), kopya);
  assert.equal(a.kareler.length, kucuk().kare);
});

test('uzaktan geçen çiftte disk bozulmaz: halkaların ortalama yarıçapı korunur', () => {
  const s = kisitliCalistir(kucuk({ rp: 600, r0: 1500, sonra: 300, kare: 20 }));
  const son = s.kareler[s.kareler.length - 1], bas = s.kareler[0];
  const c = (f: Float32Array, g: 0 | 1) => {
    // Çekirdek, o galaksinin yıldızlarının ortalaması
    let mx = 0, my = 0, mz = 0, k = 0;
    for (let i = 0; i < s.nYildiz; i++) if (s.galaksi[i] === g) { mx += f[3 * i]; my += f[3 * i + 1]; mz += f[3 * i + 2]; k++; }
    return [mx / k, my / k, mz / k];
  };
  let sapma = 0, say = 0;
  const cb = c(bas, 0), cs = c(son, 0);
  for (let i = 0; i < s.nYildiz; i++) if (s.galaksi[i] === 0 && s.halka[i] > 0.3 && s.halka[i] < 0.9) {
    const rb = Math.hypot(bas[3 * i] - cb[0], bas[3 * i + 1] - cb[1], bas[3 * i + 2] - cb[2]);
    const rs = Math.hypot(son[3 * i] - cs[0], son[3 * i + 1] - cs[1], son[3 * i + 2] - cs[2]);
    sapma += rs - rb; say += rb;
  }
  assert.ok(Math.abs(sapma / say) < 0.02, `halkaların toplam yarıçapı ${(100 * sapma / say).toFixed(2)} % değişti`);
});

test('kuyruklar: disk dönüşü geçiş yönüyle aynıysa uzun kuyruk, ters ise çok daha az', () => {
  const uzakOran = (egim: [number, number]) => {
    const s = kisitliCalistir(kucuk({ egim, dugum: [0, 0], n1: 2500, sonra: 700, rp: 25 }));
    const son = s.kareler[s.kareler.length - 1];
    const R = s.a.yaricap;
    // Her yıldızın kendi çekirdeğine uzaklığı 2,5 diskyarıçapını aşıyorsa kuyruğa gitmiş sayılır
    const { c1, c2 } = s.cekirdekKonum(s.tSon);
    const Rg = [R, R * Math.sqrt(s.a.q)];
    let uzak = 0;
    for (let i = 0; i < s.nYildiz; i++) {
      const c = s.galaksi[i] ? c2 : c1;
      if (Math.hypot(son[3 * i] - c[0], son[3 * i + 1] - c[1], son[3 * i + 2] - c[2]) > 2.5 * Rg[s.galaksi[i]]) uzak++;
    }
    return uzak / s.nYildiz;
  };
  const dogru = uzakOran([0, 0]), ters_ = uzakOran([180, 180]);
  assert.ok(dogru > 0.05, `aynı yönde dönen: ${dogru}`);
  assert.ok(ters_ < dogru / 3, `ters yönde dönen: ${ters_}, aynı yönde: ${dogru}`);
});
