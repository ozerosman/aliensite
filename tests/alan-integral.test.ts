// Alan integrali tezgâhı hesap testleri: bilinen kapalı sonuçlarla karşılaştırma. Çalıştırmak için: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { alanDerle, ORNEKLER, type AlanTanim } from '../src/scripts/tezgah/alan.ts';
import {
  cizgiIntegrali,
  aki,
  rotasyonelAkisi,
  hacimIntegrali,
  hacim,
  yuzeyAlani,
  birikim,
  birikimde,
  cizgiParcalari,
  yamalar,
  halkalar,
  hucreler,
  egriSekli,
  yuzeySekli,
  yuzeySiniri,
  tersEgri,
  tersYuzey,
  cember,
  dogru,
  bukukYol,
  kendiEgriDerle,
  kendiYuzeyDerle,
  govdeTekil,
  yuzeyTekil,
  duzlemEksenleri,
  normalYonu,
  capraz,
  varsayilanParamlar,
  KENDI_EGRI,
  KENDI_YUZEY,
  EGRILER,
  YUZEYLER,
  MOD_SEKILLERI,
  MOD_BASLANGIC,
  POTANSIYEL,
  type Degerler3,
} from '../src/scripts/tezgah/alanIntegral.ts';
import { derle } from '../src/scripts/mat/index.ts';
import { koordinatDegerleri } from '../src/scripts/tezgah/alan.ts';
import type { V3 } from '../src/scripts/tezgah/koordinat.ts';

const yakin = (a: number, b: number, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} ≉ ${b}`);
const al = (t: AlanTanim) => {
  const { alan, hatalar } = alanDerle(t);
  assert.equal(hatalar.length, 0, hatalar.map((h) => h.hata.goster()).join('\n'));
  return alan!;
};
const ornek = (id: string) => al(ORNEKLER.find((o) => o.id === id)!.tanim);
const vektor = (ifadeler: string[], sistem: AlanTanim['sistem'] = 'kartezyen') => al({ mod: 'vektor', sistem, ifadeler });
const skaler = (f: string) => al({ mod: 'skaler', sistem: 'kartezyen', ifadeler: [f] });
const P = (ek: Degerler3 = {}) => ({ ...varsayilanParamlar(), ...ek });
const yuzey = (id: string, ek: Degerler3 = {}) => yuzeySekli(id)!.kur(P(ek));
const egri = (id: string, ek: Degerler3 = {}) => egriSekli(id)!.kur(P(ek));

test('düzlem eksenleri sağ elli ve n = ẑ iken x̂, ŷ', () => {
  const [e1, e2] = duzlemEksenleri([0, 0, 1]);
  assert.deepEqual(e1.map((x) => +x.toFixed(12)), [1, 0, 0]);
  assert.deepEqual(e2.map((x) => +x.toFixed(12)), [0, 1, 0]);
  for (const [eg, yo] of [
    [37, 112],
    [90, 0],
    [150, 300],
    [180, 0],
  ]) {
    const n = normalYonu(eg, yo);
    const [a, b] = duzlemEksenleri(n);
    capraz(a, b).forEach((x, i) => yakin(x, n[i], 1e-12));
  }
});

test('dönen alan (−y, x, 0), birim çember: dolaşım 2π; ters yönde −2π', () => {
  const F = ornek('donen');
  const c = cember([0, 0, 0], 1, [0, 0, 1]);
  yakin(cizgiIntegrali(F, c).deger, 2 * Math.PI, 1e-9);
  yakin(cizgiIntegrali(F, tersEgri(c)).deger, -2 * Math.PI, 1e-9);
  // R yarıçapta 2πR², eğik çemberde 2πR² cos(eğim)
  yakin(cizgiIntegrali(F, egri('cember', { R: 1.5, egim: 60, yon: 40, cx: 0.4 }).egri).deger, 2 * Math.PI * 2.25 * 0.5, 1e-8);
  // Kare yol: kenar 2 → alan 4, dolaşım 2·4
  yakin(cizgiIntegrali(F, egri('kare', { kenar: 2 }).egri).deger, 8, 1e-9);
});

test('gradyan alanında iki yol eşit ve f(B) − f(A); dönen alanda farklı', () => {
  const G = ornek('gradyan');
  const pot = derle(POTANSIYEL.gradyan, { degiskenler: ['x', 'y', 'z', 's', 'r', 'θ', 'φ'] });
  const f = (p: V3) => pot.hesapla(koordinatDegerleri(p)) as number;
  const A: V3 = [-1.5, -1, 0.3];
  const B: V3 = [1.2, 0.8, 1.1];
  const { egri: e1, ikinci: e2 } = egriSekli('iki-yol')!.kur(P({ Ax: A[0], Ay: A[1], Az: A[2], Bx: B[0], By: B[1], Bz: B[2], bukum: 1.3 }));
  const i1 = cizgiIntegrali(G, e1).deger;
  const i2 = cizgiIntegrali(G, e2!).deger;
  yakin(i1, f(B) - f(A), 1e-9);
  yakin(i2, f(B) - f(A), 1e-9);
  // Konum vektörünün potansiyeli r²/2
  const K = ornek('konum');
  yakin(cizgiIntegrali(K, bukukYol(A, B, -0.8)).deger, (B[0] ** 2 + B[1] ** 2 + B[2] ** 2 - (A[0] ** 2 + A[1] ** 2 + A[2] ** 2)) / 2, 1e-9);
  const D = ornek('donen');
  const d1 = cizgiIntegrali(D, e1).deger;
  const d2 = cizgiIntegrali(D, e2!).deger;
  assert.ok(Math.abs(d1 - d2) > 0.5, `dönen alanda iki yol farklı olmalı: ${d1}, ${d2}`);
  // Fark kapalı döngünün dolaşımı = ∬ curl · n (curl = 2ẑ)
});

test('skaler ∫ f ds: f = 1 eğrinin boyu; |r′| unutulunca parametre aralığı', () => {
  const bir = skaler('1');
  yakin(cizgiIntegrali(bir, cember([0, 0, 0], 1.5, [0, 0, 1])).deger, 3 * Math.PI, 1e-9);
  // Sarmal: boy = tur · √((2πR)² + adım²)
  const s = egri('sarmal', { R: 1, adimS: 0.6, tur: 3 }).egri;
  yakin(cizgiIntegrali(bir, s).deger, 3 * Math.hypot(2 * Math.PI, 0.6), 1e-9);
  // Unut: ∫ dt = 3 · 2π (parametre t ∈ [0, 6π])
  yakin(cizgiIntegrali(bir, s, { unut: true }).deger, 6 * Math.PI, 1e-9);
  // ∫ z² ds, birim çember eğik değil: 0; x² üstünde π
  yakin(cizgiIntegrali(skaler('x^2'), cember([0, 0, 0], 1, [0, 0, 1])).deger, Math.PI, 1e-9);
});

test('boncuk birikimi ve parça toplamı kesin değere yaklaşıyor', () => {
  const F = ornek('donen');
  const c = cember([0, 0, 0], 1, [0, 0, 1]);
  const b = birikim(F, c, 240);
  yakin(b.toplam[b.toplam.length - 1], 2 * Math.PI, 1e-9);
  yakin(birikimde(b, 0.5), Math.PI, 1e-6);
  // Dönen alan çember boyunca hep teğet: yoğunluk |F| = R = 1
  b.yogunluk.forEach((y) => yakin(y, 1, 1e-6));
  const hata = (n: number) => Math.abs(cizgiParcalari(F, c, n).toplam - 2 * Math.PI);
  assert.ok(hata(64) < hata(8) && hata(8) < hata(3), 'parça arttıkça hata azalmalı');
  // Doğru parçasında tek parça bile kesin (alan doğrusal)
  const d = dogru([0, 0, 0], [1, 2, 0]);
  yakin(cizgiParcalari(F, d, 1).toplam, cizgiIntegrali(F, d).deger, 1e-12);
});

test('nokta yük: her yarıçaptaki kürede akı 4π; orijini içine alan kayık kutuda 4π, dışarıda bırakanda 0', () => {
  const Q = ornek('nokta-yuk');
  for (const R of [0.3, 1, 2.2]) yakin(aki(Q, yuzey('kure', { R })).deger, 4 * Math.PI, 1e-7);
  yakin(aki(Q, yuzey('kutu', { cx: 0.6, cy: -0.3, cz: 0.4, a: 2, b: 1.4, c: 1.6 })).deger, 4 * Math.PI, 1e-6);
  yakin(aki(Q, yuzey('kutu', { cx: 1.8, cy: 0.2, cz: 0, a: 1, b: 1, c: 1 })).deger, 0, 1e-7);
  // Elipsoit ve kapalı silindir de
  yakin(aki(Q, yuzey('elipsoit', { a: 3, b: 1.5, c: 2 })).deger, 4 * Math.PI, 1e-6);
  yakin(aki(Q, yuzey('kapali-silindir', { R: 1, h: 2, cz: 0.3 })).deger, 4 * Math.PI, 1e-6);
  // Hacim integrali tanımsız: orijin tekil
  assert.equal(govdeTekil(Q, yuzey('kure', { R: 1 }).govde!), 'orijinde');
  assert.equal(govdeTekil(Q, yuzey('kutu', { cx: 1.8, a: 1, b: 1, c: 1 }).govde!), null);
});

test('konum vektörü, birim küre: akı 4π = 3 · (4π/3); yüzey elemanını unutunca yanlış', () => {
  const K = ornek('konum');
  const kure = yuzey('kure', { R: 1 });
  yakin(aki(K, kure).deger, 4 * Math.PI, 1e-8);
  yakin(hacimIntegrali(K, kure.govde!).deger, 4 * Math.PI, 1e-6);
  yakin(hacim(kure.govde!), (4 / 3) * Math.PI, 1e-8);
  yakin(yuzeyAlani(kure), 4 * Math.PI, 1e-8);
  // Unut: ∬ F·n̂ dθ dφ = ∫∫ 1 = 2π²
  yakin(aki(K, kure, { unut: true }).deger, 2 * Math.PI * Math.PI, 1e-7);
  // Yama toplamı yaklaşıyor
  const h = (n: number) => Math.abs(yamalar(K, kure, n).toplam - 4 * Math.PI);
  assert.ok(h(16) < h(4) && h(4) < h(2));
});

test('Stokes: aynı sınırla disk, yarım küre ve paraboloit kapakta aynı rotasyonel akı, dolaşıma eşit', () => {
  const alanlar = [ornek('donen'), vektor(['z^2', 'x y', 'sin(x) + y']), vektor(['-y z', 'x z', '0'])];
  const ek = { cx: 0.3, cy: -0.2, cz: 0.4, R: 1.2, h: 1.4, egim: 35, yon: 70 };
  for (const F of alanlar) {
    const disk = yuzey('disk', ek);
    const dolasim = cizgiIntegrali(F, yuzeySiniri(disk)).deger;
    for (const id of MOD_SEKILLERI.stokes) {
      const y = yuzey(id, ek);
      yakin(rotasyonelAkisi(F, y).deger, dolasim, 1e-6);
      yakin(cizgiIntegrali(F, yuzeySiniri(y)).deger, dolasim, 1e-9);
    }
  }
  // Kendi yüzeyin (eyer): sınır parametre kenarları
  const { yuzey: eyer } = kendiYuzeyDerle(KENDI_YUZEY);
  const F = alanlar[1];
  yakin(rotasyonelAkisi(F, eyer!).deger, cizgiIntegrali(F, yuzeySiniri(eyer!)).deger, 1e-6);
  // Halkaların toplamı = dış sınır
  const h = halkalar(F, yuzey('yarim-kure', ek), 4);
  yakin(h.toplam, cizgiIntegrali(F, yuzeySiniri(yuzey('yarim-kure', ek))).deger, 1e-6);
  assert.equal(h.halkalar.length, 16);
});

test('diverjans teoremi: birkaç alan ve kapalı yüzeyde akı = hacim integrali', () => {
  const alanlar = [ornek('konum'), vektor(['x^2', 'y z', 'cos(z) + x']), vektor(['x y', 'sin(y)', 'z^3/3']), ornek('sabit')];
  const ek = { cx: 0.2, cy: -0.3, cz: 0.1, R: 1.1, h: 1.6, a: 1.6, b: 2.2, c: 1.2 };
  for (const F of alanlar)
    for (const id of MOD_SEKILLERI.diverjans) {
      const y = yuzey(id, ek);
      yakin(aki(F, y).deger, hacimIntegrali(F, y.govde!).deger, 1e-5);
    }
  // Küçük kutuların toplamı dış akıya eşit
  const F = alanlar[1];
  const y = yuzey('kapali-silindir', ek);
  const hk = hucreler(F, y.govde!, 3);
  yakin(hk.toplam, aki(F, y).deger, 1e-6);
  assert.equal(hk.hucreler.length, 27);
});

test('yön ters çevrilince işaret değişiyor (eğri, yüzey ve sınır birlikte)', () => {
  const F = vektor(['z^2', 'x y', 'sin(x) + y']);
  const y = yuzey('paraboloit', { R: 1, h: 1 });
  const t = tersYuzey(y);
  yakin(aki(F, t).deger, -aki(F, y).deger, 1e-9);
  yakin(rotasyonelAkisi(F, t).deger, -rotasyonelAkisi(F, y).deger, 1e-6);
  yakin(cizgiIntegrali(F, yuzeySiniri(t)).deger, -cizgiIntegrali(F, yuzeySiniri(y)).deger, 1e-9);
  yakin(rotasyonelAkisi(F, t).deger, cizgiIntegrali(F, yuzeySiniri(t)).deger, 1e-6);
});

test('düz tel: diski z ekseni deliyorsa rotasyonel tekil; delmiyorsa Stokes geçerli ve 0', () => {
  const T = ornek('duz-tel');
  assert.ok(yuzeyTekil(T, yuzey('disk', { R: 1 })));
  // Eksen etrafında dolaşım 2π (Ampère)
  yakin(cizgiIntegrali(T, cember([0, 0, 0.5], 1.3, [0, 0, 1])).deger, 2 * Math.PI, 1e-9);
  const kayik = yuzey('disk', { cx: 1.6, R: 0.8 });
  assert.ok(!yuzeyTekil(T, kayik));
  yakin(cizgiIntegrali(T, yuzeySiniri(kayik)).deger, 0, 1e-9);
});

test('kendi eğri ve yüzey: derleme ve hata mesajları', () => {
  const { egri: e, hatalar } = kendiEgriDerle(KENDI_EGRI);
  assert.equal(hatalar.length, 0);
  assert.ok(e!.kapali, 'cos t, sin t, sin 3t / 3 kapalı');
  yakin(cizgiIntegrali(ornek('donen'), e!).deger, 2 * Math.PI, 1e-8);

  const h1 = kendiEgriDerle({ ...KENDI_EGRI, y: 'sin(t' }).hatalar;
  assert.equal(h1.length, 1);
  assert.equal(h1[0].kutu, 'y');
  const h2 = kendiEgriDerle({ ...KENDI_EGRI, z: 'u + 1' }).hatalar;
  assert.equal(h2[0].kutu, 'z');
  assert.match(h2[0].hata.message, /Bilinmeyen/);
  const h3 = kendiEgriDerle({ ...KENDI_EGRI, b: 't' }).hatalar;
  assert.equal(h3[0].kutu, 'b');
  const h4 = kendiEgriDerle({ ...KENDI_EGRI, a: '1', b: '1' }).hatalar;
  assert.match(h4[0].hata.message, /aynı/);
  const h5 = kendiEgriDerle({ ...KENDI_EGRI, x: '[t, 1]' }).hatalar;
  assert.match(h5[0].hata.message, /sayı vermeli/);

  const { yuzey: y, hatalar: hy } = kendiYuzeyDerle(KENDI_YUZEY);
  assert.equal(hy.length, 0);
  // Düzlem dikdörtgen: z = 0, ẑ akısı = alan
  const { yuzey: duz } = kendiYuzeyDerle({ x: 'u', y: 'v', z: '0', u0: '0', u1: '2', v0: '0', v1: '3' });
  yakin(aki(ornek('sabit'), duz!).deger, 6, 1e-9);
  assert.ok(y);
  const hy2 = kendiYuzeyDerle({ ...KENDI_YUZEY, x: 'u + t' }).hatalar;
  assert.equal(hy2[0].kutu, 'x');
  const hy3 = kendiYuzeyDerle({ ...KENDI_YUZEY, v1: '' }).hatalar;
  assert.equal(hy3[0].kutu, 'v1');
});

test('her hazır şekil kuruluyor ve modların başlangıçları var', () => {
  const p = varsayilanParamlar();
  for (const e of EGRILER) {
    const { egri: g } = e.kur(p);
    assert.ok(g.parcalar.length > 0);
    assert.ok(Math.abs(g.paylar.reduce((a, b) => a + b, 0) - 1) < 1e-9);
  }
  for (const y of YUZEYLER) {
    const s = y.kur(p);
    assert.equal(s.kapali, y.kapali, y.id);
    if (y.kapali) assert.ok(s.govde, `${y.id} kapalı, gövdesi olmalı`);
  }
  // Kapalı yüzeylerde ẑ akısı 0 ve normaller dışa: konum vektörü akısı > 0
  for (const id of MOD_SEKILLERI.diverjans) {
    yakin(aki(ornek('sabit'), yuzey(id)).deger, 0, 1e-8);
    assert.ok(aki(ornek('konum'), yuzey(id)).deger > 0, id);
  }
  for (const m of Object.values(MOD_BASLANGIC)) assert.ok(ORNEKLER.some((o) => o.id === m.ornek));
});
