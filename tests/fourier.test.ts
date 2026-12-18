// Fourier aracının hesap testleri: katsayılar, Gibbs, Parseval, çarklar. Çalıştırmak için: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  fourierDerle, katsayilar, kismiToplam, parseval, sicramalar, gibbs, hata, genlik,
  kapaliYenidenOrnekle, sekilSerisi, carkZinciri, carklaCiz, sekilHatasi, sekilNoktalari, FORNEKLER, fOrnekBul, type FF,
} from '../src/scripts/tezgah/fourier.ts';

const yakin = (a: number, b: number, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} ≉ ${b}`);
const dalga = (id: string, p: Record<string, number> = {}) => {
  const o = fOrnekBul(id)!;
  const L = Math.PI;
  const f = fourierDerle(o.f).bagla({ ...(o.parametreler ?? {}), ...p }, L);
  return { f, L, c: katsayilar(f, L) };
};

test('derleme: parametre, hata, periyodik sarma', () => {
  const d = fourierDerle('a*sin(x)');
  assert.deepEqual(d.parametreler, ['a']);
  const f = d.bagla({ a: 2 }, Math.PI);
  yakin(f(1), 2 * Math.sin(1));
  yakin(f(1 + 2 * Math.PI), 2 * Math.sin(1)); // 2L periyot
  assert.throws(() => fourierDerle('sin(xy)'), /tanınmayan/);
  assert.throws(() => fourierDerle(''), /boş/);
});

test('kare dalga: bₙ = 4/(nπ) tek n, çift n ve aₙ sıfır', () => {
  const { c } = dalga('kare');
  for (let n = 1; n <= 15; n++) {
    yakin(c.b[n], n % 2 ? 4 / (n * Math.PI) : 0, 2e-4);
    yakin(c.a[n], 0, 1e-9);
  }
  yakin(c.a[0], 0, 1e-9);
  // S_N(π/2) → 1 (Leibniz: 4/π · (1 − 1/3 + 1/5 − …))
  yakin(kismiToplam(c, 99, Math.PI / 2), 1, 1e-2); // 50 terimlik Leibniz toplamının hatası ≈ %0,6
});

test('katsayılar bilinen değerlerle: testere, üçgen, x²', () => {
  const t = dalga('testere').c;
  for (let n = 1; n <= 8; n++) yakin(t.b[n], (2 * (-1) ** (n + 1)) / n, 2e-4);
  const u = dalga('ucgen').c;
  yakin(u.a[0], Math.PI, 1e-6);
  for (let n = 1; n <= 8; n++) yakin(u.a[n], n % 2 ? -4 / (Math.PI * n * n) : 0, 1e-6);
  const x2 = dalga('x2').c;
  yakin(x2.a[0], (2 * Math.PI ** 2) / 3, 1e-6);
  for (let n = 1; n <= 8; n++) yakin(x2.a[n], (4 * (-1) ** n) / (n * n), 1e-6);
  assert.ok(genlik(x2, 1) > genlik(x2, 2));
});

test('sıçrama bulma ve Gibbs: taşma sıçramanın ≈ %8,95\'i, N büyüdükçe daralmıyor', () => {
  const { f, L, c } = dalga('kare');
  const s = sicramalar(f, L);
  // x = 0 ve periyodik birleşme x = ±π; ikisi de boy 2
  assert.equal(s.length, 2);
  assert.ok(s.some((j) => Math.abs(j.x) < 1e-6));
  s.forEach((j) => yakin(Math.abs(j.boy), 2, 1e-6));
  const oranlar = [19, 49, 99, 199].map((N) => gibbs(c, N, s)[0].oran);
  for (const o of oranlar) assert.ok(Math.abs(o - 0.0895) < 0.01, `oran ${o}`);
  yakin(oranlar.at(-1)!, 0.0895, 0.02);
  // tepe sıçramaya yaklaşıyor ama yüksekliği değişmiyor
  const g1 = gibbs(c, 19, s)[0];
  const g2 = gibbs(c, 199, s)[0];
  assert.ok(Math.abs(g2.tepeX) < Math.abs(g1.tepeX));
  yakin(g2.tepeDeger, g1.tepeDeger, 0.03);
  // sürekli fonksiyonlarda sıçrama yok
  assert.equal(sicramalar(dalga('ucgen').f, Math.PI).length, 0);
  assert.equal(sicramalar(dalga('x2').f, Math.PI).length, 0);
  // testere dişinde sıçrama x = ±π'de, boy 2π
  const ts = sicramalar(dalga('testere').f, Math.PI);
  assert.equal(ts.length, 1);
  yakin(Math.abs(ts[0].boy), 2 * Math.PI, 1e-3);
});

test('hata: düzgün fonksiyonda hızlı, sıçramalıda yavaş azalıyor', () => {
  const k = dalga('kare');
  const u = dalga('ucgen');
  const hk = [5, 20, 80].map((N) => hata(k.f, k.c, N).kok);
  const hu = [5, 20, 80].map((N) => hata(u.f, u.c, N).kok);
  assert.ok(hk[0] > hk[1] && hk[1] > hk[2]);
  assert.ok(hu[2] < hu[0] / 30);
  assert.ok(hk[2] > hu[2] * 10);
});

test('Parseval: testere → ζ(2) = π²/6, x² → ζ(4) = π⁴/90; x = π noktasında x² → ζ(2)', () => {
  // f = x: (1/π)∫x² = 2π²/3 = Σ bₙ² = Σ 4/n²
  const t = dalga('testere').c;
  const pt = parseval(t, 100);
  yakin(pt.sol, (2 * Math.PI ** 2) / 3, 1e-6);
  assert.ok(pt.fark > 0 && pt.fark < 0.1);
  let toplam = 0;
  for (let n = 1; n <= 100; n++) toplam += t.b[n] * t.b[n] / 4;
  yakin(toplam, Math.PI ** 2 / 6, 1.2e-2); // 100 terimlik 1/n² toplamı
  // f = x²: (1/π)∫x⁴ = 2π⁴/5 = a₀²/2 + Σ aₙ²  →  Σ 1/n⁴ = π⁴/90
  const x2 = dalga('x2').c;
  yakin(x2.enerji, (2 * Math.PI ** 4) / 5, 1e-6);
  let z4 = 0;
  for (let n = 1; n <= 100; n++) z4 += x2.a[n] * x2.a[n] / 16;
  yakin(z4, Math.PI ** 4 / 90, 1e-6);
  // x² serisini x = π'de değerlendirince π² = π²/3 + 4 Σ 1/n²  →  Σ 1/n² = π²/6
  let z2 = 0;
  for (let n = 1; n <= 100; n++) z2 += x2.a[n] * (-1) ** n / 4; // aₙ cos(nπ) = 4/n²
  yakin(z2, Math.PI ** 2 / 6, 1.2e-2);
  yakin(kismiToplam(x2, 100, Math.PI), Math.PI ** 2, 1e-2); // kuyruk Σ4/n² (n > 100) ≈ 0.04
});

test('kapalı şekli yeniden örnekleme ve karmaşık Fourier: çember tek çark', () => {
  const yaricap = 2;
  const cember = Array.from({ length: 400 }, (_, i) => ({ x: 1 + yaricap * Math.cos((2 * Math.PI * i) / 400), y: -0.5 + yaricap * Math.sin((2 * Math.PI * i) / 400) }));
  const p = kapaliYenidenOrnekle(cember, 128);
  assert.equal(p.length, 128);
  const cark = sekilSerisi(p);
  // en büyük terim yarıçap 2 (n = 1), sonra merkez (n = 0)
  assert.equal(cark[0].n, 1);
  yakin(cark[0].r, yaricap, 2e-3);
  const merkez = cark.find((c) => c.n === 0)!;
  yakin(merkez.re, 1, 1e-2);
  yakin(merkez.im, -0.5, 1e-2);
  // iki çarkla (merkez + n=1) çember çiziliyor
  assert.ok(sekilHatasi(p, cark, 2) < 0.02);
  // çark zinciri: son nokta = çizilen eğrinin noktası
  const z = carkZinciri(cark, 2, 0.7);
  assert.equal(z.length, 3);
  const e = carklaCiz(cark, 2, 50);
  assert.equal(e.length, 50);
  // çember ters yönde çizilince n = −1
  const ters = sekilSerisi(kapaliYenidenOrnekle([...cember].reverse(), 128));
  assert.equal(ters[0].n, -1);
});

test('hazır şekiller: çark sayısı arttıkça hata azalıyor', () => {
  for (const id of ['kalp', 'yildiz', 'sekiz', 'kare']) {
    const p = kapaliYenidenOrnekle(sekilNoktalari(id, 800), 256);
    const c = sekilSerisi(p);
    const h = [2, 8, 32, 128].map((W) => sekilHatasi(p, c, W));
    assert.ok(h[0] > h[1] && h[1] > h[2] && h[2] >= h[3] - 1e-9, `${id}: ${h}`);
    assert.ok(h[3] < 0.01, `${id}: ${h[3]}`);
  }
});

test('hazır dalgaların hepsi derleniyor ve katsayıları sonlu', () => {
  for (const o of FORNEKLER) {
    const f: FF = fourierDerle(o.f).bagla(o.parametreler ?? {}, Math.PI);
    const c = katsayilar(f, Math.PI, 20);
    assert.ok(c.a.every(Number.isFinite) && c.b.every(Number.isFinite), o.id);
  }
});
