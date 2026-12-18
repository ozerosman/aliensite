// Lagrange aracının hesap testleri: kısıt eğrisi, kritik noktalar, λ, gölge fiyat. Çalıştırmak için: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { alanDerle, kisitZincirleri, kritikNoktalar, golgeFiyat, enYakin, yaydaNokta, kisitBoyuncaF, LORNEKLER, lOrnekBul, type Bolge } from '../src/scripts/tezgah/lagrange.ts';

const yakin = (a: number, b: number, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} ≉ ${b}`);

function kur(id: string, p: Record<string, number> = {}, c?: number) {
  const o = lOrnekBul(id)!;
  const prm = { ...(o.parametreler ?? {}), ...p };
  const F = alanDerle(o.f).bagla(prm);
  const G = alanDerle(o.g).bagla(prm);
  const cc = c ?? o.c;
  const b: Bolge = { x0: o.gor[0], x1: o.gor[1], y0: o.gor[2], y1: o.gor[3] };
  const z = kisitZincirleri(G, cc, b);
  return { F, G, c: cc, b, z, k: kritikNoktalar(F, G, cc, z) };
}

test('derleme: parametre, c ayrılmış, hatalar, sembolik gradyan', () => {
  const a = alanDerle('(x - a)^2 + (y - b)^2');
  assert.deepEqual(a.parametreler.sort(), ['a', 'b']);
  const t = a.bagla({ a: 3, b: 1 });
  assert.ok(t.sembolik);
  const [gx, gy] = t.grad(2, 4);
  yakin(gx, -2);
  yakin(gy, 6);
  assert.throws(() => alanDerle('x*c'), /kısıtın sağ tarafı/);
  assert.throws(() => alanDerle('xy'), /tanınmayan/);
  assert.throws(() => alanDerle(''), /boş/);
  // türevi alınamayan ifade: sayısal gradyan
  const s = alanDerle('gamma(x) + y').bagla({});
  assert.ok(!s.sembolik);
  const [sx] = s.grad(2, 1);
  yakin(sx, 0.4227843350984671, 1e-4); // Γ'(2) = 1 − γ
});

test('çember üstünde x + y: en büyük √2, λ = 1/√2', () => {
  const { k, z } = kur('cember');
  assert.equal(z.length, 1);
  assert.ok(z[0].kapali);
  yakin(z[0].uzunluk, 2 * Math.PI, 1e-3);
  assert.equal(k.length, 2);
  const mak = k.find((q) => q.tur === 'maks')!;
  const min = k.find((q) => q.tur === 'min')!;
  yakin(mak.f, Math.SQRT2);
  yakin(mak.lambda, Math.SQRT1_2);
  yakin(mak.x, Math.SQRT1_2);
  yakin(mak.y, Math.SQRT1_2);
  yakin(min.f, -Math.SQRT2);
  yakin(min.lambda, -Math.SQRT1_2);
  // uç noktada gradyanlar paralel
  assert.ok(mak.paralellik < 1e-9);
});

test('elips üstünde xy: dört kritik nokta, f = ±1', () => {
  const { k } = kur('elips');
  assert.equal(k.length, 4);
  assert.equal(k.filter((q) => q.tur === 'maks').length, 2);
  assert.equal(k.filter((q) => q.tur === 'min').length, 2);
  for (const q of k) yakin(Math.abs(q.f), 1);
  for (const q of k.filter((q) => q.tur === 'maks')) yakin(q.x * q.y, 1);
});

test('sabit çevreli dikdörtgen: en büyük alan kare, x = y = c/4, λ = c/8', () => {
  for (const c of [8, 20, 36]) {
    const { k } = kur('dikdortgen', {}, c);
    assert.equal(k.length, 1, `c=${c}`);
    yakin(k[0].x, c / 4);
    yakin(k[0].y, c / 4);
    yakin(k[0].f, (c * c) / 16);
    yakin(k[0].lambda, c / 8);
    assert.equal(k[0].tur, 'maks');
  }
});

test('noktanın doğruya uzaklığı: |ax + by − c|/√(a² + b²)', () => {
  const { k } = kur('dogru'); // (3, 1) noktası, x + 2y = 1
  assert.equal(k.length, 1);
  assert.equal(k[0].tur, 'min');
  yakin(Math.sqrt(k[0].f), Math.abs(3 + 2 * 1 - 1) / Math.sqrt(5));
  // en yakın nokta doğru üstünde
  yakin(k[0].x + 2 * k[0].y, 1);
  // parametre değişince değişiyor: (a, b) = (1, 0) → uzaklık |1 − 1|/√5 = 0
  const s = kur('dogru', { a: 1, b: 0 });
  yakin(s.k[0].f, 0, 1e-9);
});

test('entropi: x + y = 1 üstünde en büyük (1/2, 1/2), değer ln 2', () => {
  const { k } = kur('entropi');
  assert.equal(k.length, 1);
  yakin(k[0].x, 0.5);
  yakin(k[0].y, 0.5);
  yakin(k[0].f, Math.LN2);
  assert.equal(k[0].tur, 'maks');
  yakin(k[0].lambda, Math.LN2 - 1, 1e-6); // ∇f = (−ln x − 1) = ln 2 − 1
});

test('gölge fiyat: en iyi değerin c ile değişim hızı = λ', () => {
  for (const [id, c] of [['cember', 1], ['elips', 1], ['dikdortgen', 20], ['dogru', 1]] as [string, number][]) {
    const { F, G, b } = kur(id, {}, c);
    const g = golgeFiyat(F, G, c, b, 0.02 * Math.max(1, Math.abs(c)));
    const sonuc = g.maks ?? g.min!;
    assert.ok(sonuc, id);
    yakin(sonuc.dfdc, sonuc.lambda, 2e-3);
  }
  // çemberde c arttıkça en büyük değer √c ile artıyor: d√2·√c/dc = λ
});

test('kısıt üstünde nokta bulma ve yay uzunluğu', () => {
  const { F, G, c, z } = kur('cember');
  const e = enYakin(G, c, z, 2, 0.1)!;
  yakin(Math.hypot(e.x, e.y), 1, 1e-9);
  yakin(Math.atan2(e.y, e.x), Math.atan2(0.1, 2), 5e-3);
  const [x, y] = yaydaNokta(G, c, z[0], Math.PI / 2 + z[0].yay[0]);
  yakin(Math.hypot(x, y), 1, 1e-9);
  const { s, f } = kisitBoyuncaF(F, z[0]);
  assert.equal(s.length, f.length);
  yakin(Math.max(...f), Math.SQRT2, 2e-3);
  assert.ok(z[0].yay.every((v, i, a) => i === 0 || v >= a[i - 1]));
});

test('hazır örneklerin hepsi derleniyor, kısıt eğrisi ve en az bir kritik nokta var', () => {
  for (const o of LORNEKLER) {
    const { z, k } = kur(o.id);
    assert.ok(z.length >= 1, o.id);
    assert.ok(k.length >= 1, o.id);
    for (const q of k) assert.ok(q.paralellik < 1e-6, `${o.id}: ${q.paralellik}`);
  }
});
