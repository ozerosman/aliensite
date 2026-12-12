// Karmaşık düzlem ve seriler araçlarının hesap testleri. Çalıştırmak için: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  kFonksiyonDerle,
  goruntu,
  sekilYollari,
  sifirlarKutuplar,
  tekilNoktalar,
  tekilTuru,
  dalKesikleri,
  alanRengi,
  alanBoya,
  KORNEKLER,
} from '../src/scripts/tezgah/karmasikDuzlem.ts';
import { terimDerle, seriIncele, kuvvetSerisi, katsayidanYaricap, SORNEKLER } from '../src/scripts/tezgah/seriler.ts';
import { k, mutlak, cikar, kTaylorKatsayilari, type K } from '../src/scripts/mat/karmasik.ts';
import { ayristir } from '../src/scripts/mat/agac.ts';

const BOLGE = { x0: -4, x1: 4, y0: -4, y1: 4 };
const yakinK = (a: K, b: K, tol = 1e-8) => assert.ok(mutlak(cikar(a, b)) < tol, `${a.re}+${a.im}i ≠ ${b.re}+${b.im}i`);
const sirala = (zs: K[]) => [...zs].sort((a, b) => a.re - b.re || a.im - b.im);

test('derleme: parametre, i sabit, hata', () => {
  const d = kFonksiyonDerle('z^2 + c');
  assert.deepEqual(d.parametreler, ['c']);
  yakinK(d.bagla({ c: -0.5 })(k(0, 1)), k(-1.5));
  assert.throws(() => kFonksiyonDerle('zc + 1'), /tanınmayan/);
  assert.throws(() => kFonksiyonDerle(''), /boş/);
  assert.equal(kFonksiyonDerle('conj(z)').analitik, false);
  for (const o of KORNEKLER) if (o.f) assert.doesNotThrow(() => kFonksiyonDerle(o.f!), o.id);
});

test('görüntü: birim çember z² altında yine birim çember, 1/z kutupta kopuyor', () => {
  const f = kFonksiyonDerle('z^2').bagla({});
  const p = goruntu(f, (t) => ({ re: Math.cos(t), im: Math.sin(t) }), -Math.PI, Math.PI, 100);
  for (const c of p) for (let i = 0; i < c.length; i += 2) assert.ok(Math.abs(Math.hypot(c[i], c[i + 1]) - 1) < 1e-12);
  // 1/z altında gerçek eksen: 0'da kopma (iki parça)
  const g = kFonksiyonDerle('1/z').bagla({});
  const q = goruntu(g, (t) => ({ re: t, im: 0 }), -2, 2, 60);
  assert.equal(q.length, 2);
  // Yatay ve dikey ızgara çizgileri
  const y = sekilYollari({ izgara: 'kartezyen', birim: true, kare: false, kucuk: true }, { x0: -2, x1: 2, y0: -2, y1: 2 });
  assert.ok(y.some((s) => s.aile === 'yatay') && y.some((s) => s.aile === 'dikey') && y.filter((s) => s.aile === 'kucuk').length === 49);
});

test('sıfırlar ve kutuplar mertebeleriyle', () => {
  // (z² − 1)(z − 2 − i)² / (z² + 2 + 2i): sıfırlar ±1 (1.) ve 2 + i (2.), kutuplar ±√(−2 − 2i)
  const f = kFonksiyonDerle('(z^2 - 1)*(z - 2 - i)^2/(z^2 + 2 + 2i)').bagla({});
  const { sifirlar, kutuplar } = sifirlarKutuplar(f, BOLGE);
  assert.equal(sifirlar.length, 3);
  const s = sirala(sifirlar.map((x) => x.z));
  yakinK(s[0], k(-1));
  yakinK(s[1], k(1));
  yakinK(s[2], k(2, 1), 1e-6);
  assert.equal(sifirlar.find((x) => Math.abs(x.z.re - 2) < 1e-3)!.mertebe, 2);
  assert.equal(kutuplar.length, 2);
  for (const p of kutuplar) {
    const z2 = { re: p.z.re * p.z.re - p.z.im * p.z.im, im: 2 * p.z.re * p.z.im };
    yakinK(z2, k(-2, -2), 1e-7);
    assert.equal(p.mertebe, 1);
  }
  // z³ − 1: üç kök birim çemberde
  const g = kFonksiyonDerle('z^3 - 1').bagla({});
  const r = sifirlarKutuplar(g, BOLGE);
  assert.equal(r.sifirlar.length, 3);
  for (const x of r.sifirlar) assert.ok(Math.abs(mutlak(x.z) - 1) < 1e-10);
  assert.equal(r.kutuplar.length, 0);
});

test('tekil noktalar: kutup, dal, esaslı, kaldırılabilir', () => {
  const tur = (s: string, z: K) => tekilTuru(kFonksiyonDerle(s).bagla({}), z);
  assert.equal(tur('1/(1 + z^2)', k(0, 1))?.tur, 'kutup');
  assert.equal(tur('1/z^3', k(0))?.mertebe, 3);
  assert.equal(tur('sqrt(z)', k(0))?.tur, 'dal');
  assert.equal(tur('log(z)', k(0))?.tur, 'dal');
  assert.equal(tur('z^(3/2)', k(0))?.tur, 'dal');
  assert.equal(tur('exp(1/z)', k(0))?.tur, 'esasli');
  assert.equal(tur('sin(z)/z', k(0)), null);
  assert.equal(tur('sqrt(z)^2', k(0)), null);
  const t = tekilNoktalar(ayristir('z/(exp(z) - 1)'), {}, { x0: -9, x1: 9, y0: -8, y1: 8 });
  // 0 kaldırılabilir; ±2πi kutup
  assert.equal(t.length, 2);
  for (const x of t) {
    assert.equal(x.tur, 'kutup');
    yakinK({ re: 0, im: Math.abs(x.z.im) }, k(0, 2 * Math.PI), 1e-8);
  }
  const tan = tekilNoktalar(ayristir('tan(z)'), {}, { x0: -3, x1: 3, y0: -2, y1: 2 });
  assert.deepEqual(sirala(tan.map((x) => x.z)).map((z) => +z.re.toFixed(9)), [-Math.PI / 2, Math.PI / 2].map((v) => +v.toFixed(9)));
});

test('dal kesikleri: log ve √ negatif gerçek eksende, asin ±1 ötesinde', () => {
  const kes = dalKesikleri(ayristir('log(z)'), {}, BOLGE);
  assert.ok(kes.length > 20);
  for (let i = 0; i < kes.length; i += 2) {
    assert.ok(kes[i] <= 1e-9, 'x ≤ 0');
    assert.ok(Math.abs(kes[i + 1]) < 1e-9, 'y = 0');
  }
  const as = dalKesikleri(ayristir('asin(z)'), {}, BOLGE);
  for (let i = 0; i < as.length; i += 2) assert.ok(Math.abs(as[i]) >= 1 - 0.07 && Math.abs(as[i + 1]) < 1e-9);
  assert.equal(dalKesikleri(ayristir('z^2 + 1/z'), {}, BOLGE).length, 0);
});

test('renkli alan: sıfır karanlık, kutup aydınlık, açı renk', () => {
  const l = (w: K) => alanRengi(w, false).reduce((x, y) => x + y, 0);
  assert.ok(l(k(1e-6)) < 60 && l(k(1e6)) > 600);
  const [r, g, b] = alanRengi(k(1), false);
  assert.ok(r > g && r > b, 'gerçek pozitif kırmızı');
  const [r2, g2, b2] = alanRengi(k(-1), false);
  assert.ok(g2 > r2 && b2 > r2, 'gerçek negatif camgöbeği');
  const veri = new Uint8ClampedArray(4 * 6 * 4);
  alanBoya((z) => z, BOLGE, 6, 4, veri, 1);
  assert.ok(veri.every((v, i) => i % 4 !== 3 || v === 255));
});

test('sayı serileri: π²/6, ln 2, harmonik ıraksak', () => {
  const s = (a: string, n0 = 1, p = {}) => seriIncele(terimDerle(a).bagla(p), n0, 50);
  const kare = s('1/n^2');
  assert.equal(kare.karar, 'yakinsak');
  assert.ok(Math.abs(kare.toplam! - Math.PI ** 2 / 6) < 1e-8, `${kare.toplam}`);
  const alt = s('(-1)^(n+1)/n');
  assert.equal(alt.karar, 'yakinsak');
  assert.ok(alt.alterne);
  assert.ok(Math.abs(alt.toplam! - Math.LN2) < 1e-8, `${alt.toplam}`);
  const har = s('1/n');
  assert.equal(har.karar, 'iraksak');
  assert.ok(Math.abs(har.p! - 1) < 0.01);
  assert.equal(s('r^n', 0, { r: 1 }).karar, 'iraksak');
  assert.equal(s('r^n', 0, { r: -1 }).karar, 'iraksak');
  assert.equal(s('r^n', 0, { r: 1.3 }).karar, 'iraksak');
  const geo = s('r^n', 0, { r: 0.6 });
  assert.ok(Math.abs(geo.toplam! - 2.5) < 1e-12);
  assert.ok(Math.abs(s('1/n!', 0).toplam! - Math.E) < 1e-12);
  assert.ok(Math.abs(s('(-1)^n/(2n + 1)', 0).toplam! - Math.PI / 4) < 1e-8);
  assert.ok(Math.abs(s('1/(n*(n + 1))').toplam! - 1) < 1e-8);
  assert.ok(Math.abs(s('n/2^n').toplam! - 2) < 1e-12);
  assert.equal(s('1/n^p', 1, { p: 0.8 }).karar, 'iraksak');
  assert.ok(Math.abs(s('1/n^p', 1, { p: 3 }).toplam! - 1.2020569031595942) < 1e-9);
  // oran testi grafiği: 1/n² için oran → 1
  assert.ok(Math.abs(kare.oran[40] - (41 / 42) ** 2) < 1e-12);
  for (const o of SORNEKLER.filter((x) => x.mod === 'sayi')) {
    const r = seriIncele(terimDerle(o.a!).bagla(o.parametreler ?? {}), o.n0 ?? 1, 30);
    if (o.bilinen) assert.ok(Math.abs(r.toplam! - o.bilinen[1]) < 1e-7, o.id);
  }
});

test('kuvvet serileri: yakınsama yarıçapı', () => {
  const R = (s: string, a: K, b = BOLGE) => kuvvetSerisi(ayristir(s), {}, a, 10, b);
  const l0 = R('1/(1 + z^2)', k(0));
  assert.ok(Math.abs(l0.Rtekil - 1) < 1e-9);
  assert.ok(Math.abs(l0.katsayi.R - 1) < 1e-6, `${l0.katsayi.R}`);
  const l1 = R('1/(1 + z^2)', k(1));
  assert.ok(Math.abs(l1.Rtekil - Math.SQRT2) < 1e-9);
  assert.ok(Math.abs(l1.katsayi.R - Math.SQRT2) < 0.02, `${l1.katsayi.R}`);
  for (const a of [-2, 0.5, 3]) assert.ok(Math.abs(R('1/(1 + z^2)', k(a)).Rtekil - Math.hypot(1, a)) < 1e-9);
  const e = R('exp(z)', k(0));
  assert.equal(e.katsayi.R, Infinity);
  assert.equal(e.tekiller.length, 0);
  assert.equal(katsayidanYaricap(kTaylorKatsayilari(ayristir('z^3 - 2z'), k(1), 40)).polinom, true);
  const lg = R('log(1 + z)', k(0));
  assert.ok(Math.abs(lg.Rtekil - 1) < 1e-9 && lg.enYakin?.tur === 'dal');
  assert.ok(Math.abs(lg.katsayi.R - 1) < 0.1);
  const t = R('tan(z)', k(0));
  assert.ok(Math.abs(t.Rtekil - Math.PI / 2) < 1e-9);
  const b = R('z/(exp(z) - 1)', k(0), { x0: -9, x1: 9, y0: -8, y1: 8 });
  assert.ok(Math.abs(b.Rtekil - 2 * Math.PI) < 1e-8);
  assert.ok(Math.abs(b.katsayi.R - 2 * Math.PI) < 0.1, `${b.katsayi.R}`);
});
