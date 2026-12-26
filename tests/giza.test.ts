// Giza (v0.49.1) hesap katmanı: sayfadaki sayılar bu testlerle birebir aynı olmalı.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  G, PIRAMITLER, HUFU_HACMI, piramitHacmi, cekmeKuvveti, kisiSayisi, tasHareketi, kendiliginden, egimAcisi,
  duzRampaHacmi, dolananRampaHacmi, rampaSonuclari, RAMPALAR, tempo, BLOK_SAYISI, golgeUcu, dogruUydur, rastgele, normal,
  tasmaAlani, enYakinSu, suYolu, terrarium, yerelMetre, GIZA, SURTUNME, KISI_GUCU, TAS_KUTLE,
} from '../src/scripts/kadim/giza-geo.ts';
import { cagMO } from '../src/scripts/kadim/eratosthenes-geo.ts';

const yakin = (a: number, b: number, e: number) => assert.ok(Math.abs(a - b) <= e, `${a} ≉ ${b} (±${e})`);

test('Hufu: hacim ≈ 2,59 milyon m³ (kaynaklarda ≈2,6 milyon)', () => {
  yakin(HUFU_HACMI, 2.592e6, 0.01e6);
  yakin(piramitHacmi(PIRAMITLER.hufu.taban, PIRAMITLER.hufu.yukseklik), HUFU_HACMI, 1e-6);
  yakin(PIRAMITLER.hufu.egim, 51.844, 0.001);
});

test('düz zeminde çekme kuvveti = μ m g; yokuşta sin θ eklenir', () => {
  yakin(cekmeKuvveti(1000, 0, 0.5), 0.5 * 1000 * G, 1e-9);
  const th = egimAcisi(10);
  yakin((th * 180) / Math.PI, 5.711, 0.001);
  yakin(cekmeKuvveti(2500, th, 0.25), 2500 * G * (Math.sin(th) + 0.25 * Math.cos(th)), 1e-9);
});

test('ıslak kum kuvveti kuru kumun ~yarısı; kişi sayısı yukarı yuvarlanır', () => {
  const k = cekmeKuvveti(TAS_KUTLE, 0, SURTUNME.kuru);
  const i = cekmeKuvveti(TAS_KUTLE, 0, SURTUNME.islak);
  yakin(i / k, 0.5, 1e-9);
  assert.equal(kisiSayisi(KISI_GUCU * 4, KISI_GUCU), 4);
  assert.equal(kisiSayisi(KISI_GUCU * 4 + 1, KISI_GUCU), 5);
});

test('taş hareketi: yeterli çekmede yukarı, yetersizde duruyor, dik ve kaygan yamaçta kayıyor', () => {
  const th = egimAcisi(10);
  const gerek = cekmeKuvveti(2500, th, 0.5);
  assert.equal(tasHareketi(2500, th, 0.5, gerek + 1).durum, 'yukari');
  assert.equal(tasHareketi(2500, th, 0.5, gerek - 50).durum, 'duruyor'); // tan θ = 0,1 < μ = 0,5
  const dik = egimAcisi(3); // tan θ = 0,33 > μ = 0,25
  assert.equal(kendiliginden(dik, 0.25), true);
  assert.equal(tasHareketi(2500, dik, 0.25, 0).durum, 'kayiyor');
  assert.ok(tasHareketi(2500, dik, 0.25, 0).ivme < 0);
  assert.equal(kendiliginden(th, 0.25), false);
});

test('düz rampa: 1:10, 10 m geniş, 146,6 m → ≈1,07 milyon m³, piramidin ≈%41\'i', () => {
  const V = duzRampaHacmi(146.6, 10, 10);
  yakin(V, 1_074_578, 5);
  yakin(V / HUFU_HACMI, 0.4146, 0.002);
});

test('dolanan rampa: z0\'da sürekli, düz rampadan çok küçük, genişlikle kuadratik büyür', () => {
  const t = Math.tan(PIRAMITLER.hufu.egim * Math.PI / 180);
  const w = 10, z0 = w * t;
  const az = dolananRampaHacmi(z0 - 1e-6, 10, w, PIRAMITLER.hufu.egim);
  const cok = dolananRampaHacmi(z0 + 1e-6, 10, w, PIRAMITLER.hufu.egim);
  yakin(az, cok, 1);
  const V = dolananRampaHacmi(146.6, 10, 10, PIRAMITLER.hufu.egim);
  assert.ok(V < duzRampaHacmi(146.6, 10, 10) / 5);
  yakin(V, 90_400, 700);
  // geniş seki: yaklaşık w² ile büyür (üst bölümde)
  const r = dolananRampaHacmi(146.6, 10, 20, PIRAMITLER.hufu.egim) / V;
  assert.ok(r > 3.4 && r < 4.1, String(r));
});

test('rampa seçenekleri: aynı taşla, yatık rampada az kişi; Hatnub tipi (1:5) daha çok kişi ama düz 1:10\'dan az dolgu', () => {
  const s = rampaSonuclari({ kutle: 2500, mu: 0.25, kisiGucu: 300, H: 146.6, w: 10, alfaDeg: PIRAMITLER.hufu.egim, taban: 230.33 });
  const duz = s.find((x) => x.tur === 'duz')!, hat = s.find((x) => x.tur === 'hatnub')!, dol = s.find((x) => x.tur === 'dolanan')!, ic = s.find((x) => x.tur === 'ic')!;
  assert.equal(s.length, RAMPALAR.length);
  assert.ok(hat.kisi > duz.kisi);
  assert.ok(hat.hacim < duz.hacim);
  assert.ok(dol.hacim < duz.hacim);
  assert.equal(ic.hacim, 0);
  yakin(hat.hacim, 0.5 * 10 * 5 * 146.6 * 146.6, 1);
  yakin(duz.uzunluk, 1466, 1e-9);
  assert.equal(duz.kisi, kisiSayisi(cekmeKuvveti(2500, egimAcisi(10), 0.25), 300));
});

test('tempo: 2,3 milyon blok, 20 yıl, günde 10 saat → ≈1,9 dakikada bir blok', () => {
  const t = tempo(BLOK_SAYISI, 20, 10);
  yakin(t.dkBasina, 1.904, 0.002);
  yakin(t.gunlukBlok, 2_300_000 / 7300, 1e-9);
  yakin(tempo(BLOK_SAYISI, 10, 10).dkBasina, t.dkBasina / 2, 1e-9);
  yakin(tempo(BLOK_SAYISI, 20, 20).dkBasina, t.dkBasina * 2, 1e-9);
});

test('gölge ucu: ekinoksta doğru bir doğru ve tam doğu–batı; gündönümünde eğri', () => {
  const cag = cagMO(2560); // MÖ 2560 → yıl −2560
  const lat = GIZA.hufu.enlem;
  const sec = (d: number) => {
    const p = [];
    for (let s = 9; s <= 15; s += 0.5) { const q = golgeUcu(cag, d, s, lat, 4); if (q) p.push(q); }
    return p;
  };
  const ek = dogruUydur(sec(0))!;
  assert.ok(Math.abs(ek.sapmaDk) < 0.5, `ekinoks sapma ${ek.sapmaDk}′`);
  assert.ok(ek.artik < 0.02, `ekinoks artık ${ek.artik} m`);
  const yaz = dogruUydur(sec(91.3))!;
  assert.ok(yaz.artik > 0.1, `gündönümü artık ${yaz.artik} m`);
});

test('gölge ucu: öğleyin gölge kuzeye düşer (enlem 30°, ekinoks), uzunluk h / tan(60°)', () => {
  const cag = cagMO(2560);
  const q = golgeUcu(cag, 0, 12, 30, 4)!;
  yakin(Math.hypot(q.e, q.k), 4 / Math.tan(60 * Math.PI / 180), 0.05);
  assert.ok(q.k > 0, 'kuzey yarımküre, Güneş güneyde: gölge kuzeye düşer');
});

test('doğru uydurma: bilinen açıyı geri verir; gürültüde sapma ≈ σ·√(12/n)/yayılma', () => {
  const aci = 3 / 60; // derece
  const p = Array.from({ length: 7 }, (_, i) => ({ e: i * 5 - 15, k: Math.tan((aci * Math.PI) / 180) * (i * 5 - 15) }));
  yakin(dogruUydur(p)!.sapmaDk, 3, 1e-6);
  // gürültü: 5 cm, 7 nokta, 30 m yayılma: tek denemede sapma ≈6′ (Hufu'nun 3′'sinden büyük); ortalama doğru
  const r = rastgele(7);
  const s: number[] = [];
  for (let t = 0; t < 4000; t++) s.push(dogruUydur(p.map((q) => ({ e: q.e + 0.05 * normal(r), k: q.k + 0.05 * normal(r) })))!.sapmaDk);
  const ort = s.reduce((a, b) => a + b, 0) / s.length;
  const sd = Math.sqrt(s.reduce((a, b) => a + (b - ort) ** 2, 0) / s.length);
  yakin(ort, 3, 0.4);
  assert.ok(sd > 5 && sd < 8, `sd ${sd}`);
});

test('taşkın: sentetik vadi; seviye yükselince alan büyür ve yalnız tohuma bağlı olan dolar', () => {
  const gen = 20, yuk = 10;
  const h = new Float32Array(gen * yuk).fill(50);
  for (let y = 0; y < yuk; y++) for (let x = 0; x < 6; x++) h[y * gen + x] = 10 + x; // sol şerit: nehir ve kıyı
  for (let y = 0; y < yuk; y++) h[y * gen + 15] = 5; // ayrı çukur (tohuma bağlı değil)
  const a = tasmaAlani(h, gen, yuk, [0, 5], 12.5);
  assert.equal(a.say, 3 * yuk); // x = 0,1,2 → 10, 11, 12
  assert.equal(a.isaret[5 * gen + 15], 0);
  const b = tasmaAlani(h, gen, yuk, [0, 5], 15.5);
  assert.equal(b.say, 6 * yuk);
  const e = enYakinSu(b.isaret, gen, yuk, [10, 5], 30, 30, 1);
  yakin(e.uzaklik, (10 - 5) * 30, 1e-9);
});

test('Terrarium çözme ve yerel metre', () => {
  yakin(terrarium(128, 12, 128), 12.5, 1e-9);
  const q = yerelMetre(GIZA.hafre.enlem, GIZA.hafre.boylam);
  yakin(q.e, -0.00334 * 111320 * Math.cos((29.97917 * Math.PI) / 180), 1);
  assert.ok(q.k < 0 && q.e < 0);
});

test('su yolu: şeritte iki uç arası düz uzunluk; bağlı olmayan uç null', () => {
  const gen = 12, yuk = 5;
  const m = new Uint8Array(gen * yuk);
  for (let x = 0; x < 8; x++) m[2 * gen + x] = 1;
  const y = suYolu(m, gen, yuk, [0, 2], [7, 2], 30, 30)!;
  yakin(y.uzunluk, 7 * 30, 1e-6);
  assert.equal(y.yol.length, 8);
  assert.equal(suYolu(m, gen, yuk, [0, 2], [10, 2], 30, 30), null);
  // köşegen kestirmesi: L şeklinde değil, kare alanda köşegen
  const k = new Uint8Array(gen * yuk).fill(1);
  const d = suYolu(k, gen, yuk, [0, 0], [4, 4], 30, 30)!;
  yakin(d.uzunluk, 4 * Math.SQRT2 * 30, 1e-4);
});

test('su yolu: geniş alanda hızlı biter (float32 yuvarlaması yığını şişirmesin)', () => {
  const gen = 200, yuk = 150;
  const k = new Uint8Array(gen * yuk).fill(1);
  const t0 = Date.now();
  const d = suYolu(k, gen, yuk, [0, 0], [gen - 1, yuk - 1], 53.5, 61.6)!;
  assert.ok(Date.now() - t0 < 1500, `yavaş: ${Date.now() - t0} ms`);
  assert.ok(d.uzunluk > 0 && d.yol.length > 150);
});

import { rampaYolu, yolNokta, platoUzunlugu, enDikEgim } from '../src/scripts/kadim/giza-rampa.ts';
const HG = { H: 146.6, taban: 230.33, alfaDeg: PIRAMITLER.hufu.egim, w: 10 };

test('düz rampa yolu: 1:10, tepeye 146,6 m yükselir, uzunluk ≈ 1466 m, merkeze varır', () => {
  const y = rampaYolu({ tur: 'duz', n: 10, yon: 0, ...HG });
  yakin(y.uzunluk, 1466 * Math.sqrt(1.01), 0.5);
  const son = y.nokta[y.nokta.length - 1];
  yakin(son[2], 146.6, 1e-6);
  yakin(Math.hypot(son[0], son[1]), 0, 1e-6);
  assert.deepEqual(y.nokta[0].map((v) => Math.round(v)), [1466, 0, 0]);
  const m = yolNokta(y, y.uzunluk / 2);
  yakin(m.p[2], 73.3, 0.6);
});

test('dolanan rampa: sarmal; yola uzunluğu ≈ n·H; çevreyi birkaç kez döner; her yükseklikte yüzün dışında', () => {
  const y = rampaYolu({ tur: 'dolanan', n: 10, yon: 0, ...HG });
  assert.ok(y.uzunluk > 1100 && y.uzunluk < 1600, String(y.uzunluk));
  assert.ok(y.tur > 3 && y.tur < 6, `tur ${y.tur}`);
  const tanA = Math.tan(PIRAMITLER.hufu.egim * Math.PI / 180);
  for (const p of y.nokta) {
    const hs = Math.max(Math.abs(p[0]), Math.abs(p[1]));
    assert.ok(hs >= 230.33 / 2 - p[2] / tanA + 4.9, 'seki yüzün içinde kaldı');
  }
  assert.ok(y.zSon > 135, `z ${y.zSon}`);
});

test('iç rampa: yüzün içinde kalır', () => {
  const y = rampaYolu({ tur: 'ic', n: 10, yon: 0, ...HG });
  const tanA = Math.tan(PIRAMITLER.hufu.egim * Math.PI / 180);
  for (const p of y.nokta) assert.ok(Math.max(Math.abs(p[0]), Math.abs(p[1])) < 230.33 / 2 - p[2] / tanA, 'dışarı çıktı');
});

test('plato uzunluğu ve en dik eğim', () => {
  const yuk = (e: number) => (e < 500 ? 60 : 20); // doğuda 500 m'de uçurum
  yakin(platoUzunlugu(yuk as never, 60, 230, 0, 10, 10), 500 - 115, 10);
  const nk = Array.from({ length: 40 }, (_, i) => ({ x: i * 10, y: 0, z: i < 20 ? 0 : (i - 20) * 2 }));
  yakin(enDikEgim(nk, 100), 0.2, 0.01);
});

import { presesyon, teget, benzerlik, kusakDuzlemi, KUSAK } from '../src/scripts/kadim/giza-orion.ts';
test('presesyon: T=0 kimlik; açısal uzaklık korunur', () => {
  const r0 = presesyon(84.05, -1.2, 0);
  yakin(r0.ra, 84.05, 1e-9); yakin(r0.dec, -1.2, 1e-9);
  const a = presesyon(KUSAK[0].ra, KUSAK[0].dec, -45.59), b = presesyon(KUSAK[2].ra, KUSAK[2].dec, -45.59);
  const aci = (p: { ra: number; dec: number }, q: { ra: number; dec: number }) => Math.acos(Math.sin(p.dec * Math.PI / 180) * Math.sin(q.dec * Math.PI / 180) + Math.cos(p.dec * Math.PI / 180) * Math.cos(q.dec * Math.PI / 180) * Math.cos((p.ra - q.ra) * Math.PI / 180)) * 180 / Math.PI;
  yakin(aci(a, b), aci(KUSAK[0], KUSAK[2]), 1e-6);
});
test('benzerlik: tam benzer üçlü sıfır artık verir; ayna gerekiyorsa aynasız artık büyük', () => {
  const P = [{ x: 0, y: 0 }, { x: 1, y: 0.2 }, { x: 2.5, y: 1.5 }];
  const Q = P.map((v) => ({ x: 100 * (-v.x * 0.8 - v.y * 0.6), y: 100 * (-v.x * 0.6 + v.y * 0.8) })); // x'i ters + döndür + ölçekle
  const aynali = benzerlik(P, Q, true), duz = benzerlik(P, Q, false);
  yakin(aynali.rms, 0, 1e-6);
  assert.ok(duz.rms > 5, String(duz.rms));
  yakin(aynali.olcek, 100, 1e-6);
});
test('kuşak düzlemi: üç yıldız, ayrım ≈ 2,2° (Mintaka–Alnitak) ve eğim sonlu', () => {
  const k = kusakDuzlemi(-2559);
  assert.equal(k.pts.length, 3);
  yakin(k.ayrim, 2.7, 0.5);
  assert.ok(isFinite(k.egimKuzeyden));
  yakin(teget(10, 5, 10, 5).x, 0, 1e-12);
});
