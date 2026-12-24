// Kuran · Vahyin 23 yılı (v0.19) testleri. Çalıştırmak için: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import {
  julyenGun, gundenTarih, deltaT, gunesBoylami, ayKonumu, greenwichYildizZamani, egiklik, gokDurumu, MEKKE, evreAdi,
} from '../src/scripts/kuran/astro.ts';
import {
  olayJD, ondalikYil, tarihYaz, cumleCoz, donemBul, sureZamani, sureSirala, cubukUzunlugu, olaySirala, tarihAyir,
  type Olay, type Sure, type Donem,
} from '../src/scripts/kuran/veri.ts';
import { Oynatici } from '../src/scripts/kuran/oynat.ts';
import { geceSeridi, saatYaz } from '../src/scripts/kuran/gece.ts';
import { kuran } from '../src/site.config.ts';

const yakin = (a: number, b: number, tol: number, ad = '') => assert.ok(Math.abs(a - b) <= tol, `${ad} ${a} ≠ ${b} (±${tol})`);
const oku = (y: string) => readFileSync(new URL(`../${y}`, import.meta.url), 'utf8');

test('Julian günü: Meeus örnekleri', () => {
  yakin(julyenGun(1957, 10, 4.81), 2436116.31, 1e-6);
  yakin(julyenGun(333, 1, 27.5, 'jul'), 1842713.0, 1e-9);
  yakin(julyenGun(2000, 1, 1.5), 2451545.0, 1e-9);
  const t = gundenTarih(2436116.31);
  assert.equal(t.yil, 1957);
  assert.equal(t.ay, 10);
  assert.equal(t.gun, 4);
});

test('Güneş, Ay, GMST, ekliptik eğikliği: Meeus çalışılmış örnekleri', () => {
  yakin(gunesBoylami(2448908.5), 199.90895, 2e-4, 'Güneş (örnek 25.a)');
  const ay = ayKonumu(2448724.5);
  yakin(ay.boylam, 133.162655, 3e-3, 'Ay boylamı (örnek 47.a)');
  yakin(ay.enlem, -3.229126, 3e-3, 'Ay enlemi (örnek 47.a)');
  yakin(greenwichYildizZamani(2446895.5), 197.693195, 1e-5, 'GMST (örnek 12.a)');
  yakin(egiklik(0), 23.4392911, 1e-5, 'eğiklik J2000');
});

test('ΔT: 622 yılı birkaç saat mertebesinde (≈ 4500 s), 2026 yaklaşık 70–80 s', () => {
  const d = deltaT(622);
  assert.ok(d > 4000 && d < 5000, `ΔT(622)=${d}`);
  const g = deltaT(2026);
  assert.ok(g > 65 && g < 85, `ΔT(2026)=${g}`);
});

test('Gökyüzü: Mekke, bilinen durumlar', () => {
  // Güneş, 21 Haziran 2000 yerel öğle (UT 09:15) Mekke'de zirveye yakın: yükseklik ≈ 90 − |21,42 − 23,44| ≈ 88°
  const g = gokDurumu(julyenGun(2000, 6, 21.385), MEKKE);
  yakin(g.gunes.yukseklik, 88, 1.2, 'öğle Güneşi');
  // Yeni ay (6 Ocak 2000 ≈ 18:14 UT): aydınlık oran ≈ 0
  assert.ok(gokDurumu(julyenGun(2000, 1, 6.76), MEKKE).aydinlik < 0.005);
  // Dolunay (21 Ocak 2000 ≈ 04:40 UT): ≈ 1
  assert.ok(gokDurumu(julyenGun(2000, 1, 21.195), MEKKE).aydinlik > 0.995);
  assert.equal(evreAdi(180), 'Dolunay');
});

test('Ay: 27 Ocak 632 (Jülyen) güneş tutulması günü yeni ay: UT 06 civarı Güneş–Ay boylam farkı sıfır', () => {
  // Tarihsel olarak bilinen tutulma (Mekke–Medine'den sabah görülür); 14 yüzyıl öncesine ΔT ve Ay kuramının sınaması
  const e = gokDurumu(julyenGun(632, 1, 27.25, 'jul'), MEKKE).elongasyon;
  const f = e > 180 ? e - 360 : e;
  yakin(f, 0, 1.2, 'elongasyon');
  assert.ok(gokDurumu(julyenGun(632, 1, 27.25, 'jul'), MEKKE).aydinlik < 0.001);
});

const SURELER = JSON.parse(oku('src/data/kuran/sureler.json')) as Sure[];
const YERLER = JSON.parse(oku('src/data/kuran/yerler.json')) as { id: string; enlem: number; boylam: number; olcek: string }[];
const YOLLAR = JSON.parse(oku('src/data/kuran/yollar.json')) as { id: string; noktalar: string[] }[];

test('Sure verisi: 114 sure, 6236 ayet, nüzul sırası 1–114 bir permütasyon, Medenîler son 28 konumda', () => {
  assert.equal(SURELER.length, 114);
  assert.deepEqual(SURELER.map((s) => s.no), Array.from({ length: 114 }, (_, i) => i + 1));
  assert.equal(SURELER.reduce((t, s) => t + s.ayet, 0), 6236);
  assert.deepEqual([...SURELER.map((s) => s.nuzul)].sort((a, b) => a - b), Array.from({ length: 114 }, (_, i) => i + 1));
  const medeni = SURELER.filter((s) => s.tur === 'medeni');
  assert.equal(medeni.length, 28);
  assert.ok(medeni.every((s) => s.nuzul >= 87));
});

test('Dönemler 1–114 konumunu boşluksuz ve çakışmasız kapsar; sure zamanı kendi döneminde ve nüzul sırasıyla artar', () => {
  const D = kuran.donemler as Donem[];
  for (let k = 1; k <= 114; k++) assert.equal(D.filter((d) => k >= d.konum[0] && k <= d.konum[1]).length, 1, `konum ${k}`);
  for (let i = 1; i < D.length; i++) assert.equal(D[i].konum[0], D[i - 1].konum[1] + 1);
  const sirali = sureSirala(SURELER, 'nuzul');
  let onceki = -Infinity;
  for (const s of sirali) {
    const t = sureZamani(s, D);
    const d = donemBul(s.nuzul, D)!;
    assert.ok(t > d.yil[0] && t < d.yil[1], `${s.ad} ${t}`);
    assert.ok(t > onceki);
    onceki = t;
  }
  assert.equal(D[0].yil[0], kuran.yillar[0]);
  assert.equal(D[D.length - 1].yil[1], kuran.yillar[1]);
  assert.equal(sureSirala(SURELER, 'mushaf')[0].no, 1);
  yakin(cubukUzunlugu(286) / cubukUzunlugu(3), Math.sqrt(286 / 3), 1e-12);
});

test('Saygı ifadeleri: açıkken yazılır, kapalıyken yok, "yok" türü hiç almaz, bilinmeyen anahtar hata', () => {
  const c = '{muhammed} ve {ebu-bekir}; {ebu-talib}; {hatice}';
  const a = cumleCoz(c, kuran.kisiler, kuran.saygi, true);
  assert.equal(a, `Hz. Muhammed (${kuran.saygi.peygamber}) ve Hz. Ebû Bekir (${kuran.saygi.sahabe}); Ebû Tâlib; Hz. Hatice (${kuran.saygi.sahabiye})`);
  assert.equal(cumleCoz(c, kuran.kisiler, kuran.saygi, false), 'Hz. Muhammed ve Hz. Ebû Bekir; Ebû Tâlib; Hz. Hatice');
  assert.throws(() => cumleCoz('{yok-boyle-biri}', kuran.kisiler, kuran.saygi, true));
});

// siyer MDX dosyalarının başlık bloğu (yalnız bu testin ihtiyacı kadar: düz anahtarlar ve katlı cümle)
function onVeri(dosya: string) {
  const m = /^---\n([\s\S]*?)\n---/.exec(oku(`src/content/siyer/${dosya}`));
  assert.ok(m, dosya);
  const f = m![1];
  const al = (k: string) => new RegExp(`^${k}: ?'?([^'\\n]*)'?$`, 'm').exec(f)?.[1];
  const cumle = /^cumle: >-\n((?:  .*\n?)+)/m.exec(f)?.[1].replace(/\n?  /g, ' ').trim() ?? '';
  const kaynak = [...f.matchAll(/^  - (.*)$/gm)].map((x) => x[1]);
  return { id: dosya.replace(/\.mdx$/, ''), baslik: al('baslik')!, sira: Number(al('sira')), yil: Number(al('yil')), tarih: al('tarih'), kesinlik: al('kesinlik') as Olay['kesinlik'], yer: al('yer')!, yol: al('yol'), saat: al('saat') ? Number(al('saat')) : undefined, cumle, kaynak };
}
const OLAYLAR = readdirSync(new URL('../src/content/siyer/', import.meta.url)).filter((f) => f.endsWith('.mdx')).map(onVeri);

test('Olay verisi: 19 olay, sıra 1..19, yıllar 610–632 içinde, tarih biçimi geçerli, tarihli olaylar yılla uyumlu', () => {
  assert.equal(OLAYLAR.length, 19);
  assert.deepEqual(olaySirala(OLAYLAR as Olay[]).map((o) => o.sira), Array.from({ length: 19 }, (_, i) => i + 1));
  let onceki = 0;
  for (const o of olaySirala(OLAYLAR as Olay[])) {
    assert.ok(o.yil >= kuran.yillar[0] && o.yil <= kuran.yillar[1], o.id);
    assert.ok(ondalikYil(o) >= onceki - 1e-9, `${o.id} sıra dışı`);
    onceki = ondalikYil(o);
    if (o.tarih) assert.equal(tarihAyir(o.tarih)[0], o.yil, o.id);
    assert.ok(o.kaynak.length >= 1, `${o.id} kaynaksız`);
    assert.ok(o.cumle.length > 20, `${o.id} cümlesiz`);
  }
});

test('Olay verisi: her olayın yeri, yolu ve cümle anahtarları tanımlı; her yolun noktaları yerlerde var', () => {
  const yer = new Set(YERLER.map((y) => y.id));
  const yol = new Set(YOLLAR.map((y) => y.id));
  for (const o of OLAYLAR) {
    assert.ok(yer.has(o.yer), `${o.id}: yer ${o.yer}`);
    if (o.yol) assert.ok(yol.has(o.yol), `${o.id}: yol ${o.yol}`);
    assert.doesNotThrow(() => cumleCoz(o.cumle, kuran.kisiler, kuran.saygi, true), o.id);
  }
  for (const y of YOLLAR) for (const n of y.noktalar) assert.ok(yer.has(n), `${y.id}: ${n}`);
  // Harita penceresi: bütün yerler kıyı penceresinin içinde
  const [b0, e0, b1, e1] = kuran.harita.sinir;
  for (const y of YERLER) assert.ok(y.boylam > b0 && y.boylam < b1 && y.enlem > e0 && y.enlem < e1, y.id);
});

test('Olay zamanı: Hicret gecesi hesabı, tarih yazısı kesinliği gizlemiyor', () => {
  const hicret = OLAYLAR.find((o) => o.id === 'hicret')!;
  assert.equal(tarihYaz(hicret as Olay), '10 Eylül 622');
  const ay = OLAYLAR.find((o) => o.id === 'akabe-2')!;
  assert.match(tarihYaz(ay as Olay), /civarı$/);
  assert.equal(tarihYaz({ yil: 615, kesinlik: 'yil' }), '615 civarı');
  // 622-09-10, yerel 23:00 → UT ≈ 20:21 Jülyen
  const jd = olayJD(hicret as Olay, 21);
  const t = gundenTarih(jd);
  assert.equal(t.takvim, 'jul');
  assert.equal(t.yil, 622);
  assert.equal(t.ay, 9);
  yakin(t.gun + t.saat / 24, 10 + (23 - MEKKE.boylam / 15) / 24, 2e-4);
});

test('O gece şeridi: Hicret gecesi Ay ince bir hilal, Güneş batmış ve Ay yükselmiş; saat yazımı', () => {
  const hicret = OLAYLAR.find((o) => o.id === 'hicret')!;
  const jd = olayJD(hicret as Olay, 21);
  const g = geceSeridi(jd);
  assert.equal(g.gunes.length, 145);
  assert.ok(g.aydinlik < 0.2, `aydınlık ${g.aydinlik}`);
  assert.ok(g.gunesBatis !== null && g.gunesBatis > 17 && g.gunesBatis < 19.5, `batış ${g.gunesBatis}`);
  assert.ok(g.gunesDogus !== null && g.gunesDogus > 4.5 && g.gunesDogus < 7, `doğuş ${g.gunesDogus}`);
  assert.ok(g.olayKonumu > 0 && g.olayKonumu < 1);
  assert.equal(saatYaz(7.5), '07:30');
  assert.equal(saatYaz(null), '—');
});

test('Oynat: baştan sona sırayla gider, duraklayıp devam eder, hız değişir, sonda biter', () => {
  const o = new Oynatici(4);
  assert.deepEqual(o.oyna(), [{ tur: 'git', index: 0, gecisSure: o.gecisSuresi }]);
  assert.deepEqual(o.ilerle(o.olayBasinaSure * 0.99), []);
  let k = o.ilerle(o.olayBasinaSure * 0.02);
  assert.equal(k.length, 1);
  assert.deepEqual(k[0], { tur: 'git', index: 1, gecisSure: o.gecisSuresi });
  o.duraklat();
  assert.deepEqual(o.ilerle(100), []);
  assert.equal(o.index, 1);
  assert.deepEqual(o.oyna(), []); // kaldığı yerden
  o.hizAyarla('hizli');
  assert.ok(o.olayBasinaSure < 3);
  let adim = 0;
  const sonuc: string[] = [];
  while (o.oynuyor && adim++ < 1000) for (const c of o.ilerle(0.1)) sonuc.push(c.tur === 'git' ? `git${c.index}` : c.tur);
  assert.deepEqual(sonuc, ['git2', 'git3', 'bitti']);
  assert.equal(o.oynuyor, false);
  assert.deepEqual(o.oyna(), [{ tur: 'git', index: 0, gecisSure: o.gecisSuresi }]); // sonda yeniden: baştan
  assert.equal(o.geri()[0].tur, 'git');
  assert.equal(o.index, 0); // 0'ın altına inmez
  o.sec(3);
  assert.equal((o.ileri()[0] as { index: number }).index, 3); // sonun ötesine geçmez
});
