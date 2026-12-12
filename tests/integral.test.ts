// İntegral tezgâhı ve kütüphane testleri: bilinen integrallerde kesin sonuçla karşılaştırma. npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { parse } from 'yaml';
import {
  integralDerle,
  katliIntegral,
  riemannToplam,
  riemannHucreleri,
  hucreToplami,
  bolgeKarsilastir,
  integral1,
  disIntegrand,
  seviyeIntegral,
  IORNEKLER,
  type IntegralTanim,
} from '../src/scripts/tezgah/integral.ts';
import { kontrolDerle } from '../src/scripts/tezgah/kutuphane.ts';

const yakin = (a: number, b: number, tol = 1e-7) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} ≉ ${b}`);
const kur = (t: IntegralTanim) => {
  const { kurulum, hatalar } = integralDerle(t);
  assert.equal(hatalar.length, 0, hatalar.map((h) => `${h.kutu}: ${h.hata.goster()}`).join('\n'));
  return kurulum!;
};

test('çeyrek daire: π/4, iki sırada da', () => {
  const a = kur({ katlilik: 2, sistem: 'kartezyen', f: '', sira: ['y', 'x'], sinirlar: { x: ['0', '1'], y: ['0', 'sqrt(1-x^2)'] } });
  const b = kur({ katlilik: 2, sistem: 'kartezyen', f: '', sira: ['x', 'y'], sinirlar: { y: ['0', '1'], x: ['0', 'sqrt(1-y^2)'] } });
  yakin(katliIntegral(a).deger, Math.PI / 4, 1e-8);
  yakin(katliIntegral(b).deger, Math.PI / 4, 1e-8);
  // Riemann toplamı n büyüdükçe yaklaşıyor
  const h10 = Math.abs(riemannToplam(a, 10) - Math.PI / 4);
  const h80 = Math.abs(riemannToplam(a, 80) - Math.PI / 4);
  assert.ok(h80 < h10 / 5, `${h10} → ${h80}`);
  yakin(hucreToplami(riemannHucreleri(a, 30)), riemannToplam(a, 30), 1e-12);
});

test('küre hacmi 4π/3: kartezyende ve küreselde aynı', () => {
  const kart = kur({
    katlilik: 3,
    sistem: 'kartezyen',
    f: '1',
    sira: ['z', 'y', 'x'],
    sinirlar: { x: ['-1', '1'], y: ['-sqrt(1-x^2)', 'sqrt(1-x^2)'], z: ['-sqrt(1-x^2-y^2)', 'sqrt(max(0, 1-x^2-y^2))'] },
  });
  const kur3 = kur(IORNEKLER.find((o) => o.id === 'kure')!.tanim);
  yakin(katliIntegral(kart).deger, (4 * Math.PI) / 3, 1e-6);
  yakin(katliIntegral(kur3).deger, (4 * Math.PI) / 3, 1e-9);
  // Jakobiyeni unutunca sonuç r²sinθ'sız: ∫dr dθ dφ = 1·π·2π
  yakin(katliIntegral(kur3, { jakobiyen: false }).deger, 2 * Math.PI * Math.PI, 1e-9);
});

test('hazır örnekler kapalı sonuçlarını veriyor', () => {
  for (const o of IORNEKLER) {
    if (!o.kapali) continue;
    const s = katliIntegral(kur(o.tanim));
    yakin(s.deger, o.kapali.deger, 1e-7);
    assert.equal(s.yaklasik, false, o.id);
  }
});

test('sırası değişen integral aynı çıkıyor (silindirik koni)', () => {
  const a = kur({ katlilik: 3, sistem: 'silindirik', f: 'z*s', sira: ['z', 's', 'φ'], sinirlar: { φ: ['0', '2*pi'], s: ['0', '1'], z: ['s', '1'] } });
  const b = kur({ katlilik: 3, sistem: 'silindirik', f: 'z*s', sira: ['s', 'z', 'φ'], sinirlar: { φ: ['0', '2*pi'], z: ['0', '1'], s: ['0', 'z'] } });
  yakin(katliIntegral(a).deger, katliIntegral(b).deger, 1e-8);
  const k = bolgeKarsilastir(a, b, 16);
  assert.ok(k.noktalar.every((p) => p.kod === 1), 'doğru sınırda fark yok');
});

test('yanlış sıra sınırında fark bulunuyor', () => {
  const a = kur({ katlilik: 2, sistem: 'kartezyen', f: 'x*y', sira: ['y', 'x'], sinirlar: { x: ['0', '1'], y: ['0', 'x'] } });
  // Doğrusu x: y → 1; burada yanlışlıkla 0 → y yazılmış (öbür üçgen)
  const yanlis = kur({ katlilik: 2, sistem: 'kartezyen', f: 'x*y', sira: ['x', 'y'], sinirlar: { y: ['0', '1'], x: ['0', 'y'] } });
  const dogru = kur({ katlilik: 2, sistem: 'kartezyen', f: 'x*y', sira: ['x', 'y'], sinirlar: { y: ['0', '1'], x: ['y', '1'] } });
  const kY = bolgeKarsilastir(a, yanlis, 40);
  assert.ok(kY.noktalar.some((p) => p.kod === 2) && kY.noktalar.some((p) => p.kod === 3));
  yakin(kY.farkOlcu, 1, 0.05); // iki üçgen, her biri ½
  const kD = bolgeKarsilastir(a, dogru, 40);
  assert.equal(kD.noktalar.filter((p) => p.kod !== 1).length, 0);
  yakin(katliIntegral(a).deger, 1 / 8, 1e-9);
  yakin(katliIntegral(dogru).deger, 1 / 8, 1e-9);
});

test('sınır hataları: dıştaki sınır içtekine bağlı olamaz, boş kutu', () => {
  const r = integralDerle({ katlilik: 2, sistem: 'kartezyen', f: '1', sira: ['y', 'x'], sinirlar: { x: ['0', 'y'], y: ['0', ''] } });
  assert.equal(r.kurulum, undefined);
  const kutular = r.hatalar.map((h) => h.kutu).sort();
  assert.deepEqual(kutular, ['x1', 'y1']);
  const x1 = r.hatalar.find((h) => h.kutu === 'x1')!.hata;
  assert.match(x1.message, /sayı olmalı/);
  assert.equal(x1.bas, 0);
  const sonsuz = integralDerle({ katlilik: 1, sistem: 'kartezyen', f: '1', sira: ['x'], sinirlar: { x: ['0', 'inf'] } });
  assert.match(sonsuz.hatalar[0].hata.message, /sonlu/);
});

test('Gauss integrali: √π (sonsuz sınırla) ve kutupsal hile', () => {
  yakin(integral1((x) => Math.exp(-x * x), -Infinity, Infinity).deger, Math.sqrt(Math.PI), 1e-10);
  const k = kur(IORNEKLER.find((o) => o.id === 'gauss-kare')!.tanim);
  yakin(Math.sqrt(katliIntegral(k).deger), Math.sqrt(Math.PI), 1e-6);
});

test('süpürme: kısmi integral ve dış integrand', () => {
  const k = kur(IORNEKLER.find((o) => o.id === 'ceyrek-daire')!.tanim);
  const q = [0, 0];
  // x = 0.6'da şeridin değeri √(1 − 0.36) = 0.8
  q[0] = 0.6;
  yakin(seviyeIntegral(k, 0, q).deger, 0.8, 1e-10);
  yakin(seviyeIntegral(k, 0, q, { ustKesir: 0.5 }).deger, 0.4, 1e-10);
  const { v, G } = disIntegrand(k, 11);
  yakin(G[5], Math.sqrt(1 - v[5] ** 2), 1e-9);
  // dış integralin ilk yarısı: ∫₀^½ √(1−x²) dx = (√3/8 + π/12)
  yakin(seviyeIntegral(k, 1, [0, 0], { ustKesir: 0.5 }).deger, Math.sqrt(3) / 8 + Math.PI / 12, 1e-9);
});

// ---- Kütüphane: her kaydın formülü sayısal integralle tutuyor ----
const KLASOR = new URL('../src/content/integraller/', import.meta.url);
const kayitlar = readdirSync(KLASOR)
  .filter((d) => d.endsWith('.mdx'))
  .map((d) => {
    const m = /^---\n([\s\S]*?)\n---/.exec(readFileSync(new URL(d, KLASOR), 'utf8'));
    return { dosya: d, veri: parse(m![1]) };
  });

test('kütüphanede sekiz kayıt var', () => {
  assert.equal(kayitlar.length, 8, kayitlar.map((k) => k.dosya).join(', '));
});

for (const { dosya, veri } of kayitlar) {
  test(`kütüphane: ${dosya} formülü sayısal integralle tutuyor`, () => {
    const varyantlar = veri.varyantlar?.length ? veri.varyantlar.map((_: unknown, i: number) => i) : [0];
    for (const vi of varyantlar) {
      const k = kontrolDerle(veri, vi);
      assert.ok(k.kontrol, k.hatalar.join('\n'));
      // Varsayılan değerlerde ve her parametrenin uçlarında
      const denemeler = [Object.fromEntries(veri.parametreler.map((p: any) => [p.ad, p.deger]))];
      for (const p of veri.parametreler) {
        for (const u of [p.min, p.max]) denemeler.push({ ...denemeler[0], [p.ad]: u });
      }
      for (const d of denemeler) {
        const s = k.kontrol!.hesapla(d);
        assert.ok(Number.isFinite(s.formul) && Number.isFinite(s.sayisal), `${dosya} ${JSON.stringify(d)}: ${s.formul} / ${s.sayisal}`);
        yakin(s.sayisal, s.formul, 1e-6);
      }
    }
  });
}
