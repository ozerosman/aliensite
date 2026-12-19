// İntegral tezgâhı · fizik modu, yuvarlanma yarışı, Monte Carlo (v0.12). Çalıştırmak için: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { integralDerle, IORNEKLER } from '../src/scripts/tezgah/integral.ts';
import {
  fizikHesapla, paralelEksen, YARIS_SEKILLERI, YARIS_TANIMLARI, yarisSirasi, yuvarlanmaIvmesi, yuvarlanmaSuresi, yuvarlanmaKatsayisi,
  mcBaslat, mcAt, mcTahmin, mcStdHata, mcHataSerisi, rastgele,
} from '../src/scripts/tezgah/integralFizik.ts';

const kur = (t: Parameters<typeof integralDerle>[0]) => {
  const r = integralDerle(t);
  assert.ok(r.kurulum, JSON.stringify(r.hatalar));
  return r.kurulum!;
};
const yakin = (a: number, b: number, tol: number, ad = '') => assert.ok(Math.abs(a - b) <= tol, `${ad} ${a} ≠ ${b} (±${tol})`);
const ornek = (id: string) => kur(IORNEKLER.find((o) => o.id === id)!.tanim);

test('yarım kürenin kütle merkezi 3R/8; kütle 2πR³/3', () => {
  const s = fizikHesapla(ornek('yarim-kure-km'), [0, 0, 1], true);
  // Örnekte f = z; yoğunluğu 1 yapıp yarım küreyi kuruyoruz.
  const t = structuredClone(IORNEKLER.find((o) => o.id === 'yarim-kure-km')!.tanim);
  t.f = '1';
  const y = fizikHesapla(kur(t), [0, 0, 1], true);
  yakin(y.kutle, (2 * Math.PI) / 3, 1e-7, 'kütle');
  yakin(y.km[2], 3 / 8, 1e-7, 'z̄');
  yakin(y.km[0], 0, 1e-7);
  yakin(y.km[1], 0, 1e-7);
  assert.ok(s.kutle > 0);
});

test('disk: I = ½ M R² (z ekseni); dolu küre: I = 2/5 M R²', () => {
  const d = fizikHesapla(kur(YARIS_TANIMLARI.disk.tanim), [0, 0, 1], false);
  yakin(d.kutle, Math.PI, 1e-8);
  yakin(d.I / d.kutle, 0.5, 1e-7, 'disk');
  const k = fizikHesapla(kur(YARIS_TANIMLARI.kure.tanim), [1, 0, 0], false);
  yakin(k.I / k.kutle, 0.4, 1e-7, 'küre');
  // Katsayıyı doğrudan da sor
  yakin(yuvarlanmaKatsayisi(kur(YARIS_TANIMLARI.disk.tanim), 1), 0.5, 1e-7);
  yakin(yuvarlanmaKatsayisi(kur(YARIS_TANIMLARI.kure.tanim), 1), 0.4, 1e-7);
});

test('paralel eksen: orijin etrafı = merkez etrafı + M d²', () => {
  // Birim disk, merkezi (1, 0) civarına kaydırılmış: x ∈ [0,2] kare değil, kutupsal yerine kartezyen şerit.
  const t = { katlilik: 2 as const, sistem: 'kartezyen' as const, f: '1', sira: ['y', 'x'], sinirlar: { x: ['1', '3'] as [string, string], y: ['-1', '1'] as [string, string] } };
  const k = kur(t);
  const orijin = fizikHesapla(k, [0, 0, 1], false);
  const merkez = fizikHesapla(k, [0, 0, 1], true);
  yakin(merkez.km[0], 2, 1e-9);
  yakin(paralelEksen(merkez.I, merkez.kutle, 2), orijin.I, 1e-8);
});

test('yuvarlanma yarışı: küre < disk < içi boş küre < halka; kütle ve yarıçap düşmez', () => {
  const sira = yarisSirasi(YARIS_SEKILLERI, (20 * Math.PI) / 180, 2).map((s) => s.id);
  assert.deepEqual(sira, ['kure', 'disk', 'kabuk', 'halka']);
  const k = Object.fromEntries(YARIS_SEKILLERI.map((s) => [s.id, s.k]));
  assert.deepEqual([k.disk, k.halka, k.kure, k.kabuk], [1 / 2, 1, 2 / 5, 2 / 3]);
  // a = g sinθ / (1 + k): halka kaymasız ivmenin yarısı kadar, g sinθ / 2
  yakin(yuvarlanmaIvmesi(1, Math.PI / 6), (9.81 * 0.5) / 2, 1e-12);
  // süre oranı √((1+k1)/(1+k2)) açıdan ve uzunluktan bağımsız
  const oran = yuvarlanmaSuresi(1, 0.3, 1) / yuvarlanmaSuresi(2 / 5, 0.3, 1);
  yakin(oran, Math.sqrt(2 / 1.4), 1e-12);
  yakin(yuvarlanmaSuresi(1, 0.7, 5) / yuvarlanmaSuresi(0.4, 0.7, 5), oran, 1e-12);
});

test('ince halka ve içi boş küre, integralden de 1 ve 2/3 civarı çıkar', () => {
  const a = 0.9995;
  const halka = kur({ katlilik: 2, sistem: 'kutupsal', f: '1', sira: ['r', 'θ'], sinirlar: { θ: ['0', '2*pi'], r: [String(a), '1'] } });
  yakin(yuvarlanmaKatsayisi(halka, 1), 1, 2e-3, 'halka');
  const kabuk = kur({ katlilik: 3, sistem: 'kuresel', f: '1', sira: ['r', 'θ', 'φ'], sinirlar: { φ: ['0', '2*pi'], θ: ['0', 'pi'], r: [String(a), '1'] } });
  yakin(yuvarlanmaKatsayisi(kabuk, 1), 2 / 3, 2e-3, 'kabuk');
});

test('Monte Carlo: çeyrek daire alanı π/4, 4 katı π; hata ~ 1/√N', () => {
  const k = ornek('ceyrek-daire');
  const d = mcBaslat(k, 42);
  mcAt(k, d, 400000);
  yakin(mcTahmin(d), Math.PI / 4, 4 * mcStdHata(d), 'alan');
  yakin(4 * mcTahmin(d), Math.PI, 0.02, 'π');
  // Standart hata N ile 1/√N gider: N 100 kat artınca 10 kat küçülür
  const a = mcBaslat(k, 5);
  mcAt(k, a, 1000);
  const s1 = mcStdHata(a);
  mcAt(k, a, 99000);
  const s2 = mcStdHata(a);
  yakin(s1 / s2, 10, 1.2, 'std oranı');
  // Gerçek hatalar da ortalamada bu hızla küçülür (50 tohum)
  const kesin = Math.PI / 4;
  const ort = (N: number) => {
    let t = 0;
    for (let s = 1; s <= 50; s++) t += mcHataSerisi(k, kesin, [N], s)[0].hata;
    return t / 50;
  };
  const oran = ort(400) / ort(40000);
  assert.ok(oran > 6 && oran < 16, `hata oranı ${oran}`);
});

test('Monte Carlo: Jakobiyenli kutupsal bölge de doğru (f·J ağırlığı)', () => {
  const k = ornek('disk-moment');
  const d = mcBaslat(k, 9);
  mcAt(k, d, 300000);
  yakin(mcTahmin(d), Math.PI / 2, 4 * mcStdHata(d) + 1e-9);
});

test('tohum aynıysa aynı dartlar, farklıysa farklı', () => {
  const a = rastgele(3);
  const b = rastgele(3);
  const c = rastgele(4);
  assert.equal(a(), b());
  assert.notEqual(a(), c());
});
