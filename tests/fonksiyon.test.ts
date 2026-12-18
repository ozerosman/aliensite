// Fonksiyon çizicinin hesap testleri. Çalıştırmak için: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  fonksiyonlariDerle,
  ornekle,
  isaretler,
  kesisimler,
  limitBul,
  deltaBul,
  taylor,
  riemannToplam,
  kesinIntegral,
  birikim,
  sayiliMetin,
  FORNEKLER,
  type Gorunum,
} from '../src/scripts/tezgah/fonksiyon.ts';
import { taylorDeger, fonksiyon } from '../src/scripts/mat/index.ts';

const yakin = (a: number, b: number, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} ≉ ${b}`);
const tek = (s: string, p = {}) => {
  const d = fonksiyonlariDerle({ f: s });
  assert.ok(d.fonksiyonlar.f, d.hatalar.f?.goster());
  return { fd: d.fonksiyonlar.f!, f: d.fonksiyonlar.f!.bagla(p) };
};
const GOR: Gorunum = { x0: -5, x1: 5, y0: -5, y1: 5, w: 800, h: 500 };

test('derleme: referanslar, parametreler ve hatalar', () => {
  const d = fonksiyonlariDerle({ f: 'sin(x)', g: 'f(x)^2', h: 'f(g(x)) + a*x', k: '' });
  assert.deepEqual(Object.keys(d.fonksiyonlar), ['f', 'g', 'h']);
  assert.deepEqual(d.parametreler, ['a']);
  const h = d.fonksiyonlar.h!.bagla({ a: 2 });
  yakin(h(0.7), Math.sin(Math.sin(0.7) ** 2) + 1.4);
  // Bileşkenin sembolik türevi
  const dh = d.fonksiyonlar.h!.turev.bagla({ a: 2 });
  const x = 0.7;
  yakin(dh(x), Math.cos(Math.sin(x) ** 2) * 2 * Math.sin(x) * Math.cos(x) + 2);
  // Ekranda kullanıcının yazdığı hal duruyor
  assert.equal(d.fonksiyonlar.g!.latex, '\\left(f\\left(x\\right)\\right)^{2}');
  // Parametreler: tek harf, Yunan harfi, altlı ad
  assert.deepEqual(fonksiyonlariDerle({ f: 'a*sin(ω*x + c) + v0 + omega' }).parametreler, ['a', 'ω', 'c', 'v0', 'omega']);
  // Hatalar
  const e = fonksiyonlariDerle({ f: 'ax^2', g: 'g(x) + 1', h: 'f*2', k: 'sin(x' });
  assert.match(e.hatalar.f!.message, /'ax' tanınmayan bir ad/);
  assert.match(e.hatalar.g!.message, /kendini kullanamaz/);
  assert.match(e.hatalar.h!.message, /f'de hata var|kutusunda hata var|bir fonksiyon/);
  assert.match(e.hatalar.k!.message, /Kapanmamış/);
  const dongu = fonksiyonlariDerle({ f: 'g(x)', g: 'f(x)' });
  assert.ok(dongu.hatalar.f && dongu.hatalar.g);
  // k tanımlı değilse k(x+1) çarpmadır ve k parametre olur
  assert.deepEqual(fonksiyonlariDerle({ f: 'k(x+1)' }).parametreler, ['k']);
  // Γ'nın formülle türevi yok: sayısala düşüyor ve nedenini söylüyor
  const g = tek('gamma(x)');
  assert.match(g.fd.turev.neden!, /gama/);
  yakin(g.fd.turev.bagla({})(3), 2 * (1.5 - 0.5772156649015329), 1e-6); // Γ'(3) = 2(1 − γ + ½)
});

test('sin x / x: 0\'da limit 1, delik; sağdan ve soldan aynı', () => {
  const L = limitBul(tek('sin(x)/x').f, 0);
  assert.equal(L.durum, 'var');
  assert.equal(L.sureklilik, 'delik');
  assert.equal(L.sonuc.tur, 'sayi');
  yakin((L.sonuc as { L: number }).L, 1, 1e-9);
  // Sonsuzda 0
  const Li = limitBul(tek('sin(x)/x').f, Infinity);
  yakin((Li.sonuc as { L: number }).L, 0, 1e-9);
  // x sin(1/x) 0'da 0; sin(1/x) 0'da yok; (1 − cos x)/x² 0'da 1/2
  yakin((limitBul(tek('x*sin(1/x)').f, 0).sonuc as { L: number }).L, 0, 1e-9);
  assert.equal(limitBul(tek('sin(1/x)').f, 0).durum, 'yok');
  yakin((limitBul(tek('(1 - cos(x))/x^2').f, 0).sonuc as { L: number }).L, 0.5, 1e-6);
  // Sürekli nokta
  assert.equal(limitBul(tek('x^2').f, 2).sureklilik, 'surekli');
});

test('soldan ve sağdan farklı limit: işaret fonksiyonu; sonsuz limitler', () => {
  const L = limitBul(tek('sign(x)').f, 0);
  assert.equal(L.durum, 'farkli');
  assert.equal(L.sureklilik, 'sicrama');
  assert.deepEqual(L.sol!.sonuc, { tur: 'sayi', L: -1 });
  assert.deepEqual(L.sag!.sonuc, { tur: 'sayi', L: 1 });
  const ters = limitBul(tek('1/x').f, 0);
  assert.equal(ters.durum, 'farkli');
  assert.equal(ters.sol!.sonuc.tur, 'eksi-sonsuz');
  assert.equal(ters.sag!.sonuc.tur, 'arti-sonsuz');
  assert.equal(limitBul(tek('1/x^2').f, 0).sonuc.tur, 'arti-sonsuz');
  assert.equal(limitBul(tek('e^x').f, Infinity).sonuc.tur, 'arti-sonsuz');
});

test('ε–δ: bulunan δ gerçekten çalışıyor ve ε küçülünce küçülüyor', () => {
  for (const [s, a, L] of [
    ['sin(x)/x', 0, 1],
    ['x^2', 2, 4],
    ['sqrt(x + 1)', 3, 2],
  ] as const) {
    const { f } = tek(s);
    let onceki = Infinity;
    for (const eps of [0.5, 0.1, 0.01]) {
      const { delta } = deltaBul(f, a, L, eps, 5);
      assert.ok(delta > 0 && delta <= onceki, `${s}: δ(${eps}) = ${delta}`);
      onceki = delta;
      // δ içindeki (sık) noktalarda |f − L| < ε
      for (let i = 1; i <= 4000; i++) {
        const d = (delta * i) / 4001;
        for (const x of [a - d, a + d]) {
          const y = f(x);
          if (Number.isFinite(y)) assert.ok(Math.abs(y - L) < eps, `${s}: x = ${x}, |f − L| = ${Math.abs(y - L)} ≥ ${eps}`);
        }
      }
      // δ'nın biraz dışında bant ihlal ediliyor (yani δ en büyüğü), bant baştan sona sağlanmıyorsa
      const { sinirda } = deltaBul(f, a, L, eps, 5);
      if (!sinirda) {
        const disarida = [a - delta * 1.02, a + delta * 1.02].some((x) => Math.abs(f(x) - L) >= eps * 0.98);
        assert.ok(disarida, `${s}: δ en büyük değil`);
      }
    }
  }
  // x·sin(1/x): bant |x| ≥ ε'dan önce bozulamaz (|x sin(1/x)| ≤ |x|); ihlaller çok dar aralıklarda,
  // örnekleme biraz geç yakalayabiliyor. δ yine de ε'a yakın.
  for (const eps of [0.1, 0.01]) {
    const { delta } = deltaBul(tek('x*sin(1/x)').f, 0, 0, eps, 5);
    assert.ok(delta >= eps * 0.999 && delta < eps * 1.2, `x sin(1/x): δ(${eps}) = ${delta}`);
  }
  // Sonsuzda M: x > M için |sin(x)/x| < 0.1 → M ≈ 10'a yakın (|sin x| ≤ 1)
  const { delta: M } = deltaBul(tek('sin(x)/x').f, Infinity, 0, 0.1, 20);
  assert.ok(M > 8 && M <= 10, `M = ${M}`);
});

test('Taylor: eˣ katsayıları 1/n!; 1/(1 + x²) |x| > 1\'de ıraksıyor', () => {
  const { fd } = tek('e^x');
  const c = taylor(fd, {}, 0, 15).katsayilar;
  let fakt = 1;
  c.forEach((ck, k) => {
    if (k) fakt *= k;
    yakin(ck, 1 / fakt, 1e-12);
  });
  // 1/(1 + x²) = 1 − x² + x⁴ − …: yakınsaklık yarıçapı 1 (karmaşık düzlemde ±i'deki kutuplar)
  const L = tek('1/(1 + x^2)');
  const hata = (n: number, x: number) => Math.abs(L.f(x) - taylorDeger(taylor(L.fd, {}, 0, n).katsayilar, 0, x));
  assert.ok(hata(20, 0.5) < 1e-6 && hata(20, 0.5) < hata(10, 0.5), 'içeride yaklaşıyor');
  assert.ok(hata(20, 1.3) > hata(10, 1.3) && hata(20, 1.3) > 10, 'dışarıda ıraksıyor');
  // Seri hesabı olmayan fonksiyonda (Γ) sayısal türev, en fazla 4. derece
  const g = taylor(tek('gamma(x)').fd, {}, 3, 6);
  assert.ok(g.sayisal);
  yakin(g.katsayilar[0], 2, 1e-9);
  assert.ok(Number.isNaN(g.katsayilar[5]));
});

test('kökler, ekstremumlar, büküm noktaları ve kesişimler', () => {
  const { fd } = tek('x^3 - 3x');
  const i = isaretler(fd.bagla({}), fd.turev.bagla({}), fd.ikinci.bagla({}), GOR, { kok: true, ekstremum: true, bukum: true });
  const bul = (tur: string) => i.filter((x) => x.tur === tur).map((x) => x.x);
  const s3 = Math.sqrt(3);
  assert.deepEqual(bul('kok').map((x) => +x.toFixed(9)), [-s3, 0, s3].map((x) => +x.toFixed(9)));
  assert.deepEqual(bul('max').map((x) => +x.toFixed(9)), [-1]);
  assert.deepEqual(bul('min').map((x) => +x.toFixed(9)), [1]);
  assert.deepEqual(bul('bukum'), [0]);
  yakin(i.find((x) => x.tur === 'max')!.y, 2);
  // Değmeli kök (x² 0'da): işaret değişmiyor ama kök
  const k = tek('x^2');
  const ik = isaretler(k.f, k.fd.turev.bagla({}), k.fd.ikinci.bagla({}), GOR, { kok: true });
  assert.deepEqual(ik.map((x) => x.x), [0]);
  // 1/x'in 0'daki işaret değişimi kök değil; tan'ın asimptotları büküm değil
  const t = tek('1/x');
  assert.equal(isaretler(t.f, t.fd.turev.bagla({}), t.fd.ikinci.bagla({}), GOR, { kok: true, bukum: true }).length, 0);
  const tn = tek('tan(x)');
  const bt = isaretler(tn.f, tn.fd.turev.bagla({}), tn.fd.ikinci.bagla({}), GOR, { kok: true, bukum: true });
  assert.ok(bt.every((x) => Math.abs(Math.cos(x.x)) > 0.1), 'asimptotta işaret yok');
  assert.equal(bt.filter((x) => x.tur === 'bukum').length, 3); // −π, 0, π
  // |x|'in köşesi: en küçük
  const m = tek('abs(x)');
  assert.deepEqual(isaretler(m.f, m.fd.turev.bagla({}), m.fd.ikinci.bagla({}), GOR, { ekstremum: true }).map((x) => [x.tur, x.x]), [['min', 0]]);
  // sin ve cos'un kesişimleri π/4 + kπ
  const ks = kesisimler(Math.sin, Math.cos, { ...GOR, x0: -4, x1: 4 });
  assert.deepEqual(ks.map((x) => +x.x.toFixed(9)), [-3 * Math.PI / 4, Math.PI / 4, 5 * Math.PI / 4].map((x) => +x.toFixed(9)));
});

test('süreksizlikte çizgi kopuyor, dikey çizgiyle birleşmiyor', () => {
  for (const [s, parca] of [
    ['sign(x)', 2],
    ['1/x', 2],
    ['floor(x)', 10],
    ['tan(x)', 4],
  ] as const) {
    const p = ornekle(fonksiyon(s), GOR);
    assert.equal(p.length, parca, `${s}: ${p.length} parça`);
    // Her parçanın içinde ardışık iki nokta arasında ekranda büyük sıçrama yok (asimptota yakın dik kısım hariç)
    for (const c of p)
      for (let i = 2; i < c.length; i += 2) {
        const dy = Math.abs(c[i + 1] - c[i - 1]) * (GOR.h / (GOR.y1 - GOR.y0));
        const dx = Math.abs(c[i] - c[i - 2]) * (GOR.w / (GOR.x1 - GOR.x0));
        if (s !== 'tan(x)' && s !== '1/x') assert.ok(dy < 3, `${s}: parça içinde ${dy} piksellik sıçrama`);
        assert.ok(dx < 5, `${s}: noktalar seyrek`);
      }
  }
  // Sürekli eğri tek parça; hızlı değişen yerde noktalar sıklaşıyor
  const g = ornekle(fonksiyon('sin(20x)'), GOR);
  assert.equal(g.length, 1);
  const n = ornekle(fonksiyon('x'), GOR)[0].length / 2;
  assert.ok(g[0].length / 2 > n, 'eğri yerde daha çok nokta');
});

test('Riemann ve birikim: yöntemlerin hata mertebesi, F′ = f', () => {
  const f = Math.sin;
  const I = kesinIntegral(f, 0, Math.PI);
  assert.ok(I.guvenilir);
  yakin(I.deger, 2, 1e-10);
  const h = (n: number, y: 'sol' | 'orta' | 'simpson') => Math.abs(riemannToplam(f, 0, Math.PI, n, y).toplam - 2);
  // Sağ ve sol uç sin'de simetri yüzünden tam 2'ye gidiyor; [0, 2] üstünde bakalım
  const g = (x: number) => Math.exp(x);
  const J = Math.exp(2) - 1;
  const hs = (n: number) => Math.abs(riemannToplam(g, 0, 2, n, 'sol').toplam - J);
  assert.ok(hs(10) / hs(20) > 1.8 && hs(10) / hs(20) < 2.2, 'sol uç ~1/n');
  assert.ok(h(10, 'orta') / h(20, 'orta') > 3.8, 'orta nokta ~1/n²');
  assert.ok(h(10, 'simpson') / h(20, 'simpson') > 14, 'Simpson ~1/n⁴');
  assert.equal(riemannToplam(f, 0, 1, 7, 'simpson').n, 8); // Simpson'da n çift
  // Tanımsız noktadan geçen integral güvenilir değil
  assert.equal(kesinIntegral((x) => 1 / x, -1, 1).guvenilir, false);
  // Birikim: F(x) = ∫₀ˣ cos = sin x; F′ = f
  const xs = Array.from({ length: 201 }, (_, i) => -5 + i * 0.05);
  const F = birikim(Math.cos, 0, xs);
  xs.forEach((x, i) => yakin(F[i], Math.sin(x), 1e-10));
  for (let i = 1; i < xs.length - 1; i++) yakin((F[i + 1] - F[i - 1]) / 0.1, Math.cos(xs[i]), 1e-3);
});

test('örnekler derleniyor; integral tezgâhına giden metin', () => {
  for (const o of FORNEKLER) {
    const d = fonksiyonlariDerle(o.fonksiyonlar);
    assert.equal(Object.keys(d.hatalar).length, 0, `${o.id}: ${Object.values(d.hatalar).map((h) => h!.message)}`);
  }
  const d = fonksiyonlariDerle({ f: 'a*e^(-b*x)' });
  const m = sayiliMetin(d.fonksiyonlar.f!.agac, { a: 2, b: -0.3 });
  yakin(fonksiyon(m)(1.7), 2 * Math.exp(0.3 * 1.7));
});

test('parametrik ve kutupsal eğriler: hız vektörü, aralık, hatalar', async () => {
  const { egriDerle, egriOrnekle } = await import('../src/scripts/tezgah/fonksiyon.ts');
  // Parametrik çember: hız yarıçapa dik, boyu R·ω
  const c = egriDerle('f', { tur: 'param', x: 'R*cos(w*t)', y: 'R*sin(w*t)', t0: '0', t1: '2*pi' });
  assert.deepEqual(c.parametreler.sort(), ['R', 'w']);
  assert.ok(c.turevLatex.every((l) => l !== null), 'türev sembolik');
  assert.ok(Math.abs(c.t1 - 2 * Math.PI) < 1e-15);
  const n = c.bagla({ R: 2, w: 3 });
  for (const t of [0, 0.4, 1.3, 2.9, 5]) {
    const q = n(t);
    assert.ok(Math.abs(q.x * q.vx + q.y * q.vy) < 1e-12, 'r · v = 0');
    assert.ok(Math.abs(Math.hypot(q.vx, q.vy) - 6) < 1e-12, '|v| = Rω');
  }
  // Kutupsal kardiyoit: x = r cos θ, hız formülü sayısal türevle tutuyor
  const k = egriDerle('g', { tur: 'kutup', x: '1 + cos(theta)', t0: '0', t1: '2*pi' });
  const m = k.bagla({});
  for (const t of [0.3, 1.7, 4]) {
    const q = m(t);
    assert.ok(Math.abs(q.x - (1 + Math.cos(t)) * Math.cos(t)) < 1e-14);
    const h = 1e-6;
    assert.ok(Math.abs(q.vx - (m(t + h).x - m(t - h).x) / (2 * h)) < 1e-7);
    assert.ok(Math.abs(q.vy - (m(t + h).y - m(t - h).y) / (2 * h)) < 1e-7);
  }
  // Örnekleme: çember kapalı ve noktaları çemberde
  const g = { x0: -3, x1: 3, y0: -3, y1: 3, w: 600, h: 600 };
  const p = egriOrnekle((t) => n(t), c.t0, c.t1, g);
  assert.equal(p.length, 1);
  for (let i = 0; i < p[0].length; i += 2) assert.ok(Math.abs(Math.hypot(p[0][i], p[0][i + 1]) - 2) < 1e-12);
  // Hatalar
  assert.throws(() => egriDerle('f', { tur: 'param', x: 'cos(t)', y: 'x', t0: '0', t1: '1' }), /değişken t/);
  assert.throws(() => egriDerle('f', { tur: 'param', x: 'cos(t)', y: 'sin(t)', t0: '2', t1: '1' }), /büyük olmalı/);
  assert.throws(() => egriDerle('f', { tur: 'kutup', x: '', t0: '0', t1: '1' }), /boş/);
  for (const o of FORNEKLER) for (const e of Object.values(o.egriler ?? {})) assert.doesNotThrow(() => egriDerle('f', e!), o.id);
});
