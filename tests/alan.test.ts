// Alan tezgâhı hesap testleri: bilinen alanlarda kesin sonuçla karşılaştırma. Çalıştırmak için: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  alanDerle,
  noktada,
  sistemdeYaz,
  ucSistemde,
  kutuAkisi,
  kutuSiniri,
  halkaDolasimi,
  vektorOrnekle,
  izgaraKur,
  izgaradanF,
  ORNEKLER,
  sistemDegistir,
  type AlanTanim,
} from '../src/scripts/tezgah/alan.ts';
import { konturlar, esDegerYuzey } from '../src/scripts/tezgah/yuruyus.ts';
import { kartezyenBilesen, sistemde, type V3 } from '../src/scripts/tezgah/koordinat.ts';

const yakin = (a: number, b: number, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} ≉ ${b}`);
const yakinV = (a: number[], b: number[], tol = 1e-6) => a.forEach((x, i) => yakin(x, b[i], tol));
const al = (t: AlanTanim) => {
  const { alan, hatalar } = alanDerle(t);
  assert.equal(hatalar.length, 0, hatalar.map((h) => h.hata.goster()).join('\n'));
  return alan!;
};
const P: V3 = [0.9, -1.3, 0.7];

test('derleme: φ ve phi aynı açı, hatalar kutusuyla ve yeriyle', () => {
  const a = al({ mod: 'skaler', sistem: 'silindirik', ifadeler: ['s cos(phi)'] });
  const b = al({ mod: 'skaler', sistem: 'silindirik', ifadeler: ['s cos(φ)'] });
  yakin(a.f!(P), P[0], 1e-12);
  yakin(b.f!(P), P[0], 1e-12);
  const c = al({ mod: 'skaler', sistem: 'kuresel', ifadeler: ['r cos(theta)'] });
  yakin(c.f!(P), P[2], 1e-12);

  const { hatalar } = alanDerle({ mod: 'vektor', sistem: 'kartezyen', ifadeler: ['x', 'y +', 'z'] });
  assert.equal(hatalar.length, 1);
  assert.equal(hatalar[0].kutu, 1);
  const { hatalar: h2 } = alanDerle({ mod: 'skaler', sistem: 'kartezyen', ifadeler: ['x + w'] });
  assert.equal(h2[0].hata.bas, 4);
  assert.match(h2[0].hata.message, /Bilinmeyen değişken/);
});

test('vektör tek satırda da yazılabiliyor', () => {
  const a = al({ mod: 'vektor', sistem: 'kartezyen', ifadeler: ['[-y, x, 0]', '', ''] });
  assert.ok(a.tekSatir);
  yakinV(a.F!(P), [-P[1], P[0], 0], 1e-12);
  const { hatalar } = alanDerle({ mod: 'vektor', sistem: 'kartezyen', ifadeler: ['[x, y, z]', '1', ''] });
  assert.match(hatalar[0].hata.message, /sayı vermeli/);
});

test('sistemde yazılan alan kartezyene doğru çevriliyor', () => {
  // r̂ küreselde (1, 0, 0) = konum / r
  const a = al({ mod: 'vektor', sistem: 'kuresel', ifadeler: ['1', '0', '0'] });
  const r = Math.hypot(...P);
  yakinV(a.F!(P), P.map((x) => x / r), 1e-12);
  // φ̂ silindirikte (0, 1, 0) = (−y, x, 0)/s
  const b = al({ mod: 'vektor', sistem: 'silindirik', ifadeler: ['0', '1', '0'] });
  const s = Math.hypot(P[0], P[1]);
  yakinV(b.F!(P), [-P[1] / s, P[0] / s, 0], 1e-12);
});

test('nokta yük r̂/r²: div 0, curl 0; merkezde tekil', () => {
  const a = al(ORNEKLER.find((o) => o.id === 'nokta-yuk')!.tanim);
  const n = noktada(a, P);
  assert.equal(n.tekil, false);
  yakin(n.div!, 0, 1e-7);
  yakinV(n.curl!, [0, 0, 0], 1e-7);
  assert.equal(noktada(a, [0, 0, 0]).tekil, true);
});

test('dönen alan (−y, x, 0): curl 2ẑ, div 0; konum vektörü div 3', () => {
  const d = noktada(al({ mod: 'vektor', sistem: 'kartezyen', ifadeler: ['-y', 'x', '0'] }), P);
  yakinV(d.curl!, [0, 0, 2], 1e-8);
  yakin(d.div!, 0, 1e-8);
  // Silindirikte yazılınca da aynı: s φ̂
  const e = noktada(al({ mod: 'vektor', sistem: 'silindirik', ifadeler: ['0', 's', '0'] }), P);
  yakinV(e.curl!, [0, 0, 2], 1e-8);
  yakin(noktada(al({ mod: 'vektor', sistem: 'kuresel', ifadeler: ['r', '0', '0'] }), P).div!, 3, 1e-8);
});

test('düz tel φ̂/s: eksen dışında curl 0, eksende tekil', () => {
  const a = al(ORNEKLER.find((o) => o.id === 'duz-tel')!.tanim);
  yakinV(noktada(a, P).curl!, [0, 0, 0], 1e-7);
  assert.equal(noktada(a, [0, 0, 0.5]).tekil, true);
});

test('skaler: grad ve Laplasyen', () => {
  const a = al({ mod: 'skaler', sistem: 'kartezyen', ifadeler: ['x^2 + y^2 - z^2'] });
  const n = noktada(a, P);
  yakinV(n.grad!, [2 * P[0], 2 * P[1], -2 * P[2]], 1e-8);
  yakin(n.lap!, 2, 1e-5);
  // 1/r harmonik: ∇²(1/r) = 0 merkez dışında; grad = −r̂/r²
  const b = noktada(al({ mod: 'skaler', sistem: 'kuresel', ifadeler: ['1/r'] }), P);
  const r = Math.hypot(...P);
  yakin(b.lap!, 0, 1e-4);
  yakinV(b.grad!, P.map((x) => -x / r ** 3), 1e-7);
  yakinV(sistemdeYaz('kuresel', P, b.grad!), [-1 / r ** 2, 0, 0], 1e-7);
});

test('üç sistemde: her sistemin kendi formülü aynı div, curl, grad, Laplasyen veriyor', () => {
  for (const o of ORNEKLER) {
    const a = al(o.tanim);
    const n = noktada(a, P);
    const u = ucSistemde(a, P);
    for (const S of ['kartezyen', 'silindirik', 'kuresel'] as const) {
      const q = sistemde(S, P);
      if (a.F) {
        yakin(u[S].div!, n.div!, 1e-5);
        yakinV(kartezyenBilesen(S, q, u[S].curl!), n.curl!, 1e-5);
        yakinV(kartezyenBilesen(S, q, u[S].bilesen), n.vektor!, 1e-12);
      } else {
        yakinV(kartezyenBilesen(S, q, u[S].bilesen), n.grad!, 1e-6);
        yakin(u[S].lap!, n.lap!, 1e-3);
      }
    }
  }
});

test('kutu akısı / hacim, kutu küçüldükçe div F(P)\'ye yaklaşıyor (üç sistemde)', () => {
  // div ≠ 0 olan, noktaya bağlı bir alan: F = (x² , xy, z sin x), div = 2x + x + sin x
  const a = al({ mod: 'vektor', sistem: 'kartezyen', ifadeler: ['x^2', 'x y', 'z sin(x)'] });
  const div = noktada(a, P).div!;
  yakin(div, 3 * P[0] + Math.sin(P[0]), 1e-7);
  for (const S of ['kartezyen', 'silindirik', 'kuresel'] as const) {
    const dmax = kutuSiniri(S, P, 0.8);
    const buyuk = Math.abs(kutuAkisi(a, S, P, dmax).oran - div);
    const kucuk = Math.abs(kutuAkisi(a, S, P, dmax / 20).oran - div);
    assert.ok(kucuk < buyuk / 50 || kucuk < 1e-9, `${S}: ${buyuk} → ${kucuk}`);
    assert.ok(kucuk < 1e-3, `${S}: ${kucuk}`);
  }
  // Nokta yükte akı/hacim her kutuda 0 (kutu merkezi içine almıyor)
  const e = al(ORNEKLER[0].tanim);
  yakin(kutuAkisi(e, 'kuresel', P, 0.5).oran, 0, 1e-9);
});

test('kutunun hacmi doğru: küreselde r² sinθ dr dθ dφ', () => {
  const a = al({ mod: 'vektor', sistem: 'kartezyen', ifadeler: ['0', '0', '0'] });
  const k = kutuAkisi(a, 'kuresel', P, 0.4);
  const [r1, t1, f1] = k.alt;
  const [r2, t2, f2] = k.ust;
  yakin(k.hacim, ((r2 ** 3 - r1 ** 3) / 3) * (Math.cos(t1) - Math.cos(t2)) * (f2 - f1), 1e-10);
});

test('halka dolaşımı / alan → curl · n', () => {
  const a = al({ mod: 'vektor', sistem: 'kartezyen', ifadeler: ['-y z', 'x', 'x y'] });
  const c = noktada(a, P).curl!;
  for (const n of [[0, 0, 1], [1, 0, 0], [0.3, -0.5, 0.8]] as V3[]) {
    const nn = n.map((x) => x / Math.hypot(...n)) as V3;
    const beklenen = c[0] * nn[0] + c[1] * nn[1] + c[2] * nn[2];
    yakin(halkaDolasimi(a, P, n, 1e-3).oran, beklenen, 1e-5);
  }
  // Dönen alanda herhangi bir halka: 2 (curl 2ẑ)
  yakin(halkaDolasimi(al(ORNEKLER[2].tanim), P, [0, 0, 1], 0.7).oran, 2, 1e-9);
});

test('ızgara ve ara değer: doğrusal alanda tam', () => {
  const a = al({ mod: 'vektor', sistem: 'kartezyen', ifadeler: ['2x - y', 'z + 1', 'x'] });
  const iz = vektorOrnekle(a.F!, izgaraKur(3, 13));
  const p: V3 = [0.33, -1.21, 2.07];
  yakinV(izgaradanF(iz, p)!, a.F!(p), 1e-6);
  assert.equal(izgaradanF(iz, [3.5, 0, 0]), null);
});

test('kontur ve eş-değer yüzey: daire ve küre', () => {
  // x² + y² = 1 konturu: bütün parçaların uçları birim çember üstünde
  const n = 41;
  const L = 2;
  const d = new Float32Array(n * n);
  const xy = (i: number) => -L + (2 * L * i) / (n - 1);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) d[i + n * j] = xy(i) ** 2 + xy(j) ** 2;
  const seg = konturlar(d, n, n, 1);
  assert.ok(seg.length > 40);
  for (let m = 0; m < seg.length; m += 2) yakin(Math.hypot(xy(seg[m]), xy(seg[m + 1])), 1, 0.01);

  const m3 = 21;
  const e = new Float32Array(m3 ** 3);
  const k3 = (i: number) => -L + (2 * L * i) / (m3 - 1);
  for (let k = 0; k < m3; k++) for (let j = 0; j < m3; j++) for (let i = 0; i < m3; i++) e[i + m3 * (j + m3 * k)] = k3(i) ** 2 + k3(j) ** 2 + k3(k) ** 2;
  const uc = esDegerYuzey(e, m3, 1.44);
  assert.ok(uc.length > 300);
  for (let m = 0; m < uc.length; m += 3) yakin(Math.hypot(k3(uc[m]), k3(uc[m + 1]), k3(uc[m + 2])), 1.2, 0.03);
});

test('sistem değiştirme: alan aynı kalır, bileşenler sadeleşir', () => {
  const donen: AlanTanim = { mod: 'vektor', sistem: 'kartezyen', ifadeler: ['-y', 'x', '0'] };
  const sil = sistemDegistir(donen, 'silindirik')!;
  assert.deepEqual(sil.ifadeler, ['0', 's', '0']);
  const kur = sistemDegistir(donen, 'kuresel')!;
  assert.deepEqual(kur.ifadeler, ['0', '0', 's']);
  // Geri dönünce baştaki ifadeler
  assert.deepEqual(sistemDegistir(sil, 'kartezyen')!.ifadeler, ['-y', 'x', '0']);
  // Tek satır vektör de çevrilir
  assert.deepEqual(sistemDegistir({ mod: 'vektor', sistem: 'kartezyen', ifadeler: ['[-y, x, 0]', '', ''] }, 'silindirik')!.ifadeler, ['0', 's', '0']);
  // Skalerde sadece sistem adı değişir
  assert.deepEqual(sistemDegistir({ mod: 'skaler', sistem: 'kartezyen', ifadeler: ['x^2'] }, 'kuresel')!.ifadeler, ['x^2']);
  // Yazım hatası: çevrilemez
  assert.equal(sistemDegistir({ mod: 'vektor', sistem: 'kartezyen', ifadeler: ['x +', '0', '0'] }, 'kuresel'), null);
});

test('sistem değiştirme: her örnekte, her sistem çiftinde alan noktasal olarak aynı', () => {
  const sistemler = ['kartezyen', 'silindirik', 'kuresel'] as const;
  for (const o of ORNEKLER.filter((o) => o.tanim.mod === 'vektor')) {
    const F0 = al(o.tanim).F!;
    for (const S of sistemler) {
      const t = sistemDegistir(o.tanim, S)!;
      assert.equal(t.sistem, S);
      const F1 = al(t).F!;
      for (const Q of [P, [-0.6, 0.8, -1.1] as V3]) yakinV(F1(Q), F0(Q), 1e-9);
      // Bir tur daha: S'den başka bir sisteme
      for (const S2 of sistemler) yakinV(al(sistemDegistir(t, S2)!).F!(P), F0(P), 1e-9);
    }
  }
});
