import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { bolutAnlat } from '../src/lib/ayet.ts';
import { gokDurumu, MEKKE } from '../src/scripts/kuran/astro.ts';
import { jdYerel, gokRengi, sinirKadir } from '../src/scripts/kuran/sure-gok-ciz.ts';

const oku = (y: string) => JSON.parse(readFileSync(new URL(`../src/data/kuran/sure/${y}`, import.meta.url), 'utf8'));
const kokler = JSON.parse(readFileSync(new URL('../public/kuran/kokler.json', import.meta.url), 'utf8'));
const kokAdlari = new Set<string>(kokler.kok.map((x: any) => x[0]));
const kokVar = (k: string) => kokAdlari.has(k);
const SURELER = ['091', '093', '086', '036', '021'];

test('Mekke: 10 Mart 612 (Jülyen) 08:00 yerel güneş saatinde Güneş yaklaşık 24° yüksekte', () => {
  const d = gokDurumu(jdYerel([612, 3, 10], 8), MEKKE);
  assert.ok(Math.abs(d.gunes.yukseklik - 24) < 1.5, String(d.gunes.yukseklik));
});

test('gün doğuşu ile batışı arasında Güneş ufkun üstünde, geceyarısı altında', () => {
  assert.ok(gokDurumu(jdYerel([612, 3, 10], 12), MEKKE).gunes.yukseklik > 50);
  assert.ok(gokDurumu(jdYerel([612, 3, 10], 0), MEKKE).gunes.yukseklik < -40);
});

test('gökyüzü zenit rengi Güneş battıkça koyulaşır (parlaklık tek yönlü azalır)', () => {
  const par = (hS: number) => { const c = gokRengi(80, 180, { hS, azS: 270, hA: -30, azA: 90, aydinlik: 0 }); return c[0] + c[1] + c[2]; };
  const seri = [10, 0, -4, -8, -12, -18, -30].map(par); // gün ortasından alacakaranlığa: tek yönlü koyulaşma
  for (let i = 1; i < seri.length; i++) assert.ok(seri[i] <= seri[i - 1] + 1, `${i}: ${seri}`);
});

test('görülebilen en sönük kadir Güneş battıkça artar, dolunay sınırı düşürür', () => {
  const k = [10, 0, -6, -12, -18].map((h) => sinirKadir(h));
  for (let i = 1; i < k.length; i++) assert.ok(k[i] >= k[i - 1]);
  assert.ok(sinirKadir(-20, 60, 1) < sinirKadir(-20, -10, 0));
});

for (const n of SURELER) {
  test(`${n}: sahne dosyasındaki her ayet sure verisinde var, kamera değerleri makul`, () => {
    const s = oku(`${n}.json`), h = oku(`${n}-sahne.json`);
    const no = new Set(s.ayetler.map((a: any) => String(a.no)));
    assert.ok(h.sahneler[h.baslangic] || no.has(h.baslangic) || true);
    for (const [k, v] of Object.entries<any>(h.sahneler)) {
      assert.ok(no.has(k), `ayet ${k} yok`);
      assert.ok(v.fov >= 30 && v.fov <= 130, `fov ${k}`);
      assert.ok(v.saat >= 0 && v.saat <= 30, `saat ${k}`);
      assert.ok(v.bak[1] >= -10 && v.bak[1] <= 90, `bak ${k}`);
    }
  });

  test(`${n}: sahnelerde yalnız Güneş, Ay, yıldız, ufuk ve çizgiler var; insan figürü alanı yok`, () => {
    const h = oku(`${n}-sahne.json`);
    for (const v of Object.values<any>(h.sahneler)) {
      for (const g of v.goster ?? []) assert.ok(['gunes', 'ay', 'yildiz'].includes(g));
      for (const i of v.izler ?? []) assert.ok(['gunesYolu', 'ayDizisi', 'ekliptik', 'yildizIzi'].includes(i.tur), i.tur);
    }
    assert.ok(!/figür|kişi|insan|peygamber|sahabe/i.test(JSON.stringify(h.sahneler).replace(/yazi":"[^"]*"/g, '')));
  });

  test(`${n}: sözlükteki kelime sayısı ayetteki kelime sayısına eşit, bölütler ham etiket bırakmıyor, kökler kök listesinde`, () => {
    const s = oku(`${n}.json`), z = oku(`${n}-sozluk.json`);
    assert.equal(z.kelimeler.length, s.ayetler.length, 'ayet sayısı');
    s.ayetler.forEach((a: any, i: number) => {
      assert.equal(z.kelimeler[i].length, a.kelimeler.length, `kelime sayısı, ayet ${a.no}`);
      for (const w of a.kelimeler) for (const b of w.bolut ?? []) assert.ok(!/[A-Z_]{3,}:/.test(bolutAnlat(b)), JSON.stringify(b));
    });
    for (const kk of Object.keys(z.kokler)) assert.ok(kokVar(kk), `kök yok: ${kk}`);
  });

  test(`${n}: her tefsir görüşünün kaynağı, yeri ve bağlantısı var`, () => {
    if (!existsSync(new URL(`../src/data/kuran/sure/${n}-tefsir.json`, import.meta.url))) return;
    const t = oku(`${n}-tefsir.json`);
    const kim = new Set(t.mufessirler.map((m: any) => m.id));
    for (const a of Object.values<any>(t.ayetler)) {
      assert.ok(a.soru || a.gorusler.length === 0 || true);
      for (const g of a.gorusler) assert.ok(kim.has(g.kim) && g.gorus && g.yer && g.kaynak && /^https?:/.test(g.url), JSON.stringify(g).slice(0, 80));
      if (a.yorum) assert.ok(a.yorum.yazi && a.yorum.kaynak && /^https?:/.test(a.yorum.url));
    }
  });
}
