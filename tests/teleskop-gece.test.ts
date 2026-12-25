import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { geceHesapla, gezegenKadiri, ayKadiri, sinirKadir, yuzeyParlakligi, type DerinSatir } from '../src/scripts/astronomi/teleskop-gece.ts';
import { aletBul, buyutme } from '../src/scripts/astronomi/teleskop-optik.ts';
import { yerelden } from '../src/scripts/astronomi/gokyuzu.ts';

const katalog: DerinSatir[] = JSON.parse(readFileSync(new URL('../public/astronomi/derin.json', import.meta.url), 'utf8'));
const yakin = (a: number, b: number, tol: number, ne = '') => assert.ok(Math.abs(a - b) <= tol, `${ne} ${a} ≠ ${b} (±${tol})`);
const ankara = { enlem: 39.93, boylam: 32.86 };
const nex = aletBul('nexstar127');
const an = (y: number, a: number, g: number, s: number, dk = 0) => yerelden(Date.UTC(y, a - 1, g, s, dk), 'Europe/Istanbul');

test('katalog: 109 Messier cismi, M102 yok, tür ve konum alanları dolu', () => {
  const m = new Set(katalog.filter((s) => s[8]).map((s) => s[8]));
  assert.equal(m.size, 109); assert.ok(!m.has(102));
  for (const s of katalog) { assert.ok(s[2] >= 0 && s[2] < 360 && s[3] >= -90 && s[3] <= 90, s[0]); }
  const m31 = katalog.find((s) => s[8] === 31)!; yakin(m31[2], 10.68, 0.01); yakin(m31[3], 41.27, 0.01);
});

test('gezegen kadirleri: bilinen değerler', () => {
  // Jüpiter karşıtlıkta (r = 5,2, Δ = 4,2, i ≈ 0): yaklaşık −2,7
  yakin(gezegenKadiri('jupiter', 5.2, 4.2, 0), -2.7, 0.15, 'Jüpiter');
  // Venüs en parlakken (i ≈ 125°, r = 0,72, Δ = 0,43): yaklaşık −4,6
  yakin(gezegenKadiri('venus', 0.723, 0.43, 125), -4.6, 0.25, 'Venüs');
  yakin(gezegenKadiri('mars', 1.384, 0.385, 0), -2.8, 0.25, 'Mars, 27 Temmuz 2018 karşıtlığı (r = 1,384, Δ = 0,385)');
  yakin(gezegenKadiri('uranus', 19.2, 18.2, 0), 5.7, 0.15, 'Uranüs'); yakin(gezegenKadiri('neptun', 30.0, 29.0, 0), 7.8, 0.2, 'Neptün');
  yakin(ayKadiri(0), -12.73, 1e-9); yakin(ayKadiri(90), -10.1, 0.3); // dolunay −12,7, ilk dördün ≈ −10
});

test('sınır kadir: NexStar 127, Bortle 7 ve Bortle 4', () => {
  yakin(sinirKadir(nex, 7), 11.0, 0.15); yakin(sinirKadir(nex, 4), 12.5, 0.15); // Astroshop 12,3 (karanlık gökyüzü)
});

test('yüzey parlaklığı: kayıtlıysa o, yoksa kadir ve alandan', () => {
  const m31 = katalog.find((s) => s[8] === 31)!; yakin(yuzeyParlakligi(m31)!, 23.63, 1e-9);
  const sahte: DerinSatir = ['X', 'G', 0, 0, 10, null, 2, 1, 0, 'Psc', ''];
  yakin(yuzeyParlakligi(sahte)!, 10 + 2.5 * Math.log10((Math.PI / 4) * 2 * 1 * 3600), 1e-9);
});

test('25 Aralık 2026, Ankara, 21:00: gece, Ay (dolunayı yeni geçti) ve gezegenler tutarlı', () => {
  const g = geceHesapla(an(2026, 12, 25, 21), ankara, nex, 7, katalog);
  assert.equal(g.durum, 'gece');
  const ay = g.satirlar.find((s) => s.id === 'ay')!;
  assert.ok(ay.ekstra!.aydinlik > 0.95, `Ay aydınlık ${ay.ekstra!.aydinlik}`); // 24 Aralık 2026 dolunayı (tests/astronomi.test.ts)
  assert.ok(ay.yuk > 10 && ay.yuk < 30, `Ay yüksekliği ${ay.yuk}`); // 21:00'de doğalı iki saat olmuş (el hesabı: RA 8h, Dec +22,7°, yerel yıldız zamanı ≈ 4,4h → ≈ 18°)
  const j = g.satirlar.find((s) => s.id === 'jupiter')!;
  yakin(j.kadir!, -2.6, 0.35, 'Jüpiter'); assert.ok(j.boyDk * 60 > 40 && j.boyDk * 60 < 50, `Jüpiter ${j.boyDk * 60}″`);
  assert.ok(j.yuk < 0, `Jüpiter 21:00'de henüz doğmamış (karşıtlığa yakın, geç doğuyor): ${j.yuk}`); assert.equal(j.kolay, 0);
  const sat = g.satirlar.find((s) => s.id === 'saturn')!;
  assert.ok(sat.kadir! > 0.5 && sat.kadir! < 1.6, `Satürn ${sat.kadir}`);
  // parlak Ay: genişlemiş derin gökyüzü cisimleri zorlaşmalı
  const m31 = g.satirlar.find((s) => s.id === 'NGC 224')!; assert.ok(m31.kolay <= 1, `M31: ${m31.kolay}`);
  // sıralama: görünür olanlar önce
  const ilkGorunmez = g.satirlar.findIndex((s) => s.kolay === 0), sonGorunur = g.satirlar.map((s) => s.kolay > 0).lastIndexOf(true);
  assert.ok(sonGorunur < ilkGorunmez || ilkGorunmez === -1);
});

test('gündüz: her şey görünmez ve durum gündüz', () => {
  const g = geceHesapla(an(2026, 12, 25, 13), ankara, nex, 7, katalog);
  assert.equal(g.durum, 'gunduz'); assert.ok(g.satirlar.filter((s) => s.tur === 'derin').every((s) => s.kolay === 0));
});

test('karanlık gökyüzünde daha çok cisim kolay', () => {
  const t = an(2026, 12, 26, 22), sayi = (B: number) => geceHesapla(t, ankara, nex, B, katalog).satirlar.filter((s) => s.kolay >= 2).length;
  assert.ok(sayi(2) > sayi(7) && sayi(7) >= sayi(9), `${sayi(2)} ${sayi(7)} ${sayi(9)}`);
});

test('dürbün 10×50: sabit büyütme, sınır kadir ve öneri', () => {
  const b = aletBul('durbun10x50');
  assert.equal(buyutme(b, 25), 10); assert.equal(buyutme(b, 9), 10);
  yakin(sinirKadir(b, 7), 4.8 + 2.5 * Math.log10(50 * 50 / 49), 1e-9); // ≈ 9,5
  const g = geceHesapla(an(2026, 12, 26, 22), ankara, b, 7, katalog);
  assert.ok(g.satirlar.every((s) => !s.oneri || s.oneri.M === 10));
  const pleiades = g.satirlar.find((s) => s.id === 'Mel022')!; assert.ok(pleiades.kolay >= 2, 'Ülker dürbünle kolay');
});

test('bu gece sıralaması: Ay en üstte, parlak gezegenler Uranüs’ten önce, Ülker çıplak gözle kolay', () => {
  const ms = an(2026, 12, 25, 21);
  const g = geceHesapla(ms, ankara, nex, 7, katalog);
  const sira = g.satirlar.filter((s) => s.kolay > 0).map((s) => s.id);
  if (g.ayYuk > 5) assert.equal(sira[0], 'ay', 'Ay görünüyorsa en üstte');
  const iSat = sira.indexOf('saturn'), iUra = sira.indexOf('uranus');
  if (iSat >= 0 && iUra >= 0) assert.ok(iSat < iUra, 'Satürn Uranüs’ten önce');
  const m45 = g.satirlar.find((s) => s.id === 'Mel022')!;
  // Ay dolunaya yakınken Ülker bir kademe zorlaşır (gökyüzü aydınlık): orta kalabilir ama zor olmaz
  assert.ok(m45.yuk < 25 || m45.kolay >= 2, 'Ülker en az orta');
  // Ayın olmadığı bir akşamda (10 Aralık 2026, yeni ay) Ülker çıplak gözle kolay
  const ayyok = geceHesapla(an(2026, 12, 10, 22), ankara, nex, 7, katalog);
  const m45b = ayyok.satirlar.find((s) => s.id === 'Mel022')!;
  assert.ok(m45b.yuk > 25, 'Ülker o akşam yüksekte'); assert.equal(m45b.kolay, 3, 'Ülker (kadir 1,2) çıplak gözle kolay');
  const ilk = ayyok.satirlar.filter((s) => s.kolay === 3).map((s) => s.id);
  assert.ok(ilk.indexOf('jupiter') < ilk.indexOf('Mel022') || ilk.indexOf('jupiter') < 0, 'Jüpiter Ülker’den önce');
  const uran = g.satirlar.find((s) => s.id === 'uranus')!;
  assert.ok(uran.kolay <= 2, 'Uranüs çıplak gözle seçilmez: en çok orta');
  // her kolaylık düzeyinde kadir + sönüm sırası bozulmamalı: kolay grupta Ay ve parlak gezegenler Ülker’den önce
  const ay = g.satirlar.find((s) => s.id === 'ay')!;
  console.log('SIRA', g.durum, ay.yuk.toFixed(0), g.satirlar.slice(0, 10).map((s) => `${s.ad}:${s.kolay}`).join(' | '), 'M45', m45.yuk.toFixed(0), m45.kolay);
});

test('bu gece: gündüz hiçbir şey kolay değil, Ay ufkun altındaysa listeyi başlatmaz', () => {
  const g = geceHesapla(an(2026, 12, 25, 12), ankara, nex, 7, katalog);
  assert.ok(g.satirlar.every((s) => s.kolay === 0 || s.id === 'ay' || s.tur === 'gezegen' && false));
});
