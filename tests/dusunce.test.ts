// Günlük Düşünce (v0.15): soru seçimi, geçmiş, cevap dosyası, Claude mesajı ve soru havuzunun biçimi.
// Saat hep sahte verilir. Çalıştırmak için: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { parse } from 'yaml';
import {
  TURLER,
  istanbulGunu,
  gunOku,
  gunNo,
  gunNodan,
  gununSorusu,
  gecmis,
  gunYaz,
  havuzlar,
  cevapAnahtari,
  cevapOku,
  cevaplarMarkdown,
  indirmeDosyaAdi,
  tartismaMesaji,
  tartismaBaglantisi,
  type Soru,
} from '../src/lib/dusunce.ts';
import { dusunce as ayar, dunyalar, ekSayfalar } from '../src/site.config.ts';

// ---------- Gerçek havuzu dosyalardan oku ----------
const DIZIN = new URL('../src/content/dusunce/', import.meta.url);
function havuzOku(): Soru[] {
  return readdirSync(DIZIN)
    .filter((d) => d.endsWith('.mdx'))
    .map((d) => {
      const ham = readFileSync(new URL(d, DIZIN), 'utf-8');
      const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(ham);
      assert.ok(m, `${d}: frontmatter yok`);
      const f = parse(m![1]);
      return { id: d.replace(/\.mdx$/, ''), tur: f.tur, zorluk: f.zorluk, haftalik: f.haftalik ?? false, ipucu: f.ipucu, metin: m![2].trim(), bak: f.bak, olcek: f.olcek, sira: f.sira } as Soru;
    });
}
const HAVUZ = havuzOku();
const BAS = gunOku(ayar.baslangic);

// Küçük sahte havuz: hesabın kendisini sınamak için
const mk = (id: string, sira: number, haftalik = false): Soru => ({ id, tur: 'neden', zorluk: 1, haftalik, ipucu: 'i', metin: id, sira });
const KUCUK = [mk('a', 1), mk('b', 2), mk('c', 3), mk('h1', 1, true), mk('h2', 2, true)];

// ---------- Gün hesabı ----------
test('İstanbul günü: gece yarısı (UTC+3) günü değiştirir; 23:59 ve 00:01 farklı gün', () => {
  // 2026-12-23 23:59 İstanbul = 20:59 UTC; 00:01 ertesi gün = 21:01 UTC
  const once = istanbulGunu(new Date('2026-12-23T20:59:00Z'));
  const sonra = istanbulGunu(new Date('2026-12-23T21:01:00Z'));
  assert.deepEqual([once.yil, once.ay, once.gun], [2026, 12, 23]);
  assert.deepEqual([sonra.yil, sonra.ay, sonra.gun], [2026, 12, 24]);
  assert.equal(gunNo(sonra) - gunNo(once), 1);
});

test('haftanın günü: 22 Aralık 2026 salı, 26 cumartesi, 27 pazar', () => {
  assert.equal(gunOku('2026-12-22').haftaGunu, 2);
  assert.equal(gunOku('2026-12-26').haftaGunu, 6);
  assert.equal(gunOku('2026-12-27').haftaGunu, 0);
  assert.equal(gunNodan(gunNo(gunOku('2027-03-01'))).gun, 1);
  assert.throws(() => gunOku('23.12.2026'), /2026-12-23/);
});

test('gün yazısı Türkçe', () => {
  assert.match(gunYaz(gunOku('2026-12-22')), /Salı, 22 Aralık 2026/);
});

// ---------- Soru seçimi ----------
test('aynı gün iki açılışta aynı soru; saat gün içinde değişse de değişmez', () => {
  const sabah = istanbulGunu(new Date('2027-01-05T05:00:00Z'));
  const aksam = istanbulGunu(new Date('2027-01-05T18:00:00Z'));
  assert.equal(gununSorusu(HAVUZ, sabah, BAS).id, gununSorusu(HAVUZ, aksam, BAS).id);
});

test('gece yarısını geçince (İstanbul) başka soru gelir', () => {
  const once = istanbulGunu(new Date('2027-01-05T20:59:00Z')); // 5 Ocak 23:59
  const sonra = istanbulGunu(new Date('2027-01-05T21:01:00Z')); // 6 Ocak 00:01
  assert.notEqual(gununSorusu(HAVUZ, once, BAS).id, gununSorusu(HAVUZ, sonra, BAS).id);
});

test('hafta içi normal havuzdan, cumartesi ve pazar haftalık havuzdan; cumartesi = pazar', () => {
  for (let n = gunNo(BAS); n < gunNo(BAS) + 60; n++) {
    const g = gunNodan(n);
    const s = gununSorusu(HAVUZ, g, BAS);
    const haftaSonu = g.haftaGunu === 0 || g.haftaGunu === 6;
    assert.equal(s.haftalik, haftaSonu, `${g.yil}-${g.ay}-${g.gun} (hg ${g.haftaGunu})`);
    if (g.haftaGunu === 0) assert.equal(s.id, gununSorusu(HAVUZ, gunNodan(n - 1), BAS).id, 'pazar, cumartesiyle aynı soru');
  }
});

test('sıra ardışık: hafta içi sorular havuzu sırayla gezer, havuz bitince baştan döner', () => {
  const { haftaIci, haftalik } = havuzlar(KUCUK);
  // Başlangıç pazartesi: 2026-12-21
  const bas = gunOku('2026-12-21');
  const gunler = ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25'].map((x) => gununSorusu(KUCUK, gunOku(x), bas).id);
  assert.deepEqual(gunler, ['a', 'b', 'c', 'a', 'b']); // 3 soru, 5 hafta içi günü
  // Hafta sonu: bu hafta h1, gelecek hafta h2, sonraki yine h1
  assert.equal(gununSorusu(KUCUK, gunOku('2026-12-26'), bas).id, 'h1');
  assert.equal(gununSorusu(KUCUK, gunOku('2026-12-27'), bas).id, 'h1');
  assert.equal(gununSorusu(KUCUK, gunOku('2027-01-02'), bas).id, 'h2');
  assert.equal(gununSorusu(KUCUK, gunOku('2027-01-09'), bas).id, 'h1');
  // Hafta içi: cuma'dan sonra pazartesi kesintisiz devam eder (hafta sonu hafta içi sırasını yemez)
  assert.equal(gununSorusu(KUCUK, gunOku('2026-12-28'), bas).id, 'c'); // 6. hafta içi günü → indeks 5 % 3 = 2
  assert.equal(haftaIci.length + haftalik.length, 5);
});

test('başlangıç hafta ortasında ya da pazar olsa da hafta sonu sırası doğru ilerler', () => {
  const carsamba = gunOku('2026-12-23');
  assert.equal(gununSorusu(KUCUK, gunOku('2026-12-26'), carsamba).id, 'h1'); // ilk cumartesi
  assert.equal(gununSorusu(KUCUK, gunOku('2027-01-03'), carsamba).id, 'h2'); // sonraki pazar
  const pazar = gunOku('2026-12-27');
  assert.equal(gununSorusu(KUCUK, pazar, pazar).id, 'h1'); // başlangıç pazarsa o hafta sonunun sorusu h1
  assert.equal(gununSorusu(KUCUK, gunOku('2027-01-02'), pazar).id, 'h2');
});

test('yeni soru sona eklenince geçmiş günlerin sorusu değişmez', () => {
  const eski = KUCUK;
  const yeni = [...KUCUK, mk('d', 4), mk('h3', 3, true)];
  const bas = gunOku('2026-12-21');
  // d eklenmeden önceki ilk 3 hafta içi gün ve ilk iki hafta sonu aynı kalır
  for (const g of ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-26', '2026-12-27', '2027-01-02']) {
    assert.equal(gununSorusu(yeni, gunOku(g), bas).id, gununSorusu(eski, gunOku(g), bas).id, g);
  }
});

test('başlangıçtan önceki günler ilk günün sorusunu gösterir', () => {
  const once = gunOku('2026-12-01');
  assert.equal(gununSorusu(HAVUZ, once, BAS).id, gununSorusu(HAVUZ, BAS, BAS).id);
});

test('havuzun biri boşsa öbürüne düşer; ikisi de boşsa anlaşılır hata', () => {
  const sadeceNormal = [mk('a', 1), mk('b', 2)];
  assert.ok(['a', 'b'].includes(gununSorusu(sadeceNormal, gunOku('2026-12-26'), gunOku('2026-12-21')).id));
  assert.throws(() => gununSorusu([], BAS, BAS), /havuzu boş/);
});

// ---------- Geçmiş ----------
test('geçmişte geleceğin sorusu yok; en yeni üstte; her soru bir kez', () => {
  const bugun = gunOku('2027-01-12');
  const liste = gecmis(HAVUZ, bugun, BAS);
  const gunler = liste.map((s) => gunNo(s.gun));
  assert.ok(gunler.every((g) => g <= gunNo(bugun)), 'gelecek günlerden soru var');
  assert.deepEqual(gunler, [...gunler].sort((a, b) => b - a), 'sıra en yeniden eskiye değil');
  assert.equal(new Set(liste.map((s) => s.soru.id)).size, liste.length, 'tekrar eden soru');
  assert.equal(liste[0].soru.id, gununSorusu(HAVUZ, bugun, BAS).id, 'en üstteki bugünün sorusu olmalı');
  // Liste tam olarak başlangıçtan bugüne çıkan soruların kümesi: ne fazlası (gelecek) ne eksiği
  const beklenen = new Set<string>();
  for (let n = gunNo(BAS); n <= gunNo(bugun); n++) beklenen.add(gununSorusu(HAVUZ, gunNodan(n), BAS).id);
  assert.deepEqual(new Set(liste.map((s) => s.soru.id)), beklenen);
  // Havuzdaki ama bugüne kadar hiç çıkmamış sorular listede görünmemeli
  const cikmayan = HAVUZ.filter((s) => !beklenen.has(s.id));
  assert.ok(cikmayan.length > 0, 'bu tarihte henüz çıkmamış soru kalmalı (testin anlamı için)');
  for (const s of cikmayan) assert.ok(!liste.some((l) => l.soru.id === s.id), `${s.id} henüz çıkmadı ama listede`);
});

test('geçmiş: ilk gün tek soru; başlangıçtan önce boş', () => {
  assert.equal(gecmis(HAVUZ, BAS, BAS).length, 1);
  assert.equal(gecmis(HAVUZ, gunOku('2026-12-01'), BAS).length, 0);
});

test('geçmiş: bir soru döngüde tekrar çıkınca en son çıktığı günle görünür', () => {
  const bas = gunOku('2026-12-21'); // pazartesi
  const liste = gecmis(KUCUK, gunOku('2026-12-25'), bas); // a b c a b
  const a = liste.find((s) => s.soru.id === 'a')!;
  assert.equal(a.gun.gun, 24);
});

// ---------- Cevap saklama ve indirme ----------
test('cevap anahtarı soru kimliğiyle; bozuk ya da boş kayıt yok sayılır', () => {
  assert.equal(cevapAnahtari('mantik-uc-kutu'), 'uzayli-dusunce-cevap-mantik-uc-kutu');
  assert.equal(cevapOku(null), null);
  assert.equal(cevapOku('{bozuk'), null);
  assert.equal(cevapOku(JSON.stringify({ metin: '   ', guncelleme: '2026-12-24T10:00:00Z' })), null);
  assert.deepEqual(cevapOku(JSON.stringify({ metin: 'x', guncelleme: '2026-12-24T10:00:00Z' })), { metin: 'x', guncelleme: '2026-12-24T10:00:00Z' });
});

test('cevap dosyası: soru, tür, yazıldığı gün ve cevap; yazılış sırasıyla', () => {
  const [a, b] = [HAVUZ[0], HAVUZ[1]];
  const md = cevaplarMarkdown(
    [
      { soru: b, cevap: { metin: 'ikinci cevap', guncelleme: '2026-12-25T12:00:00Z' } },
      { soru: a, cevap: { metin: 'ilk cevap\nüç satır\nolsun', guncelleme: '2026-12-24T09:00:00Z' } },
    ],
    new Date('2026-12-26T10:00:00Z'),
  );
  assert.match(md, /^# Günlük Düşünce · cevaplarım/);
  assert.match(md, /2 cevap/);
  assert.ok(md.indexOf('ilk cevap') < md.indexOf('ikinci cevap'), 'yazılış sırası');
  assert.ok(md.includes('ilk cevap\nüç satır\nolsun'), 'satırlar korunmalı');
  assert.ok(md.includes(`**Soru:** ${a.metin}`));
  assert.match(md, /24 Aralık 2026/);
  assert.match(cevaplarMarkdown([], new Date('2026-12-26T10:00:00Z')), /Henüz cevap yazılmamış/);
});

test('indirilen dosyanın adı İstanbul gününe göre', () => {
  assert.equal(indirmeDosyaAdi(new Date('2026-12-26T21:30:00Z')), 'gunluk-dusunce-cevaplar-2026-12-27.md');
});

// ---------- Claude'da tartış ----------
test('tartışma mesajı soru, düşünme yolu ve cevabı içerir; cevap yoksa bunu söyler', () => {
  const s = HAVUZ.find((x) => x.id === 'mantik-uc-kutu')!;
  const dolu = tartismaMesaji(s, '  Önce karışık kutuya bakarım.  ');
  assert.ok(dolu.includes(s.metin));
  assert.ok(dolu.includes(s.ipucu));
  assert.ok(dolu.includes('Benim cevabım:\nÖnce karışık kutuya bakarım.'));
  assert.ok(!dolu.includes('  Önce'), 'cevap kırpılmalı');
  const bos = tartismaMesaji(s, '   ');
  assert.ok(bos.includes('Henüz bir cevap yazmadım'));
  assert.ok(!bos.includes('Benim cevabım'));
});

test('tartışma bağlantısı masaüstü uygulamasını açar ve mesaj kodlanmış taşınır', () => {
  const mesaj = 'Soru? A & B\nİkinci satır #1';
  const b = tartismaBaglantisi(mesaj);
  assert.ok(b.startsWith('claude://claude.ai/new?q='));
  assert.equal(decodeURIComponent(b.slice('claude://claude.ai/new?q='.length)), mesaj);
  assert.ok(!b.slice('claude://claude.ai/new?q='.length).includes('&'), '& kodlanmalı');
});

// ---------- Havuz biçimi ----------
test('havuz: 60 soru, kimlikler tekrar etmiyor, 8 haftalık', () => {
  assert.equal(HAVUZ.length, 60);
  assert.equal(new Set(HAVUZ.map((s) => s.id)).size, 60);
  assert.equal(HAVUZ.filter((s) => s.haftalik).length, 8);
});

test('havuz: her soruda tür, zorluk (1–3), ipucu ve metin var; sıra numaraları havuz içinde benzersiz', () => {
  for (const s of HAVUZ) {
    assert.ok((TURLER as readonly string[]).includes(s.tur), `${s.id}: tür`);
    assert.ok([1, 2, 3].includes(s.zorluk), `${s.id}: zorluk`);
    assert.ok(typeof s.ipucu === 'string' && s.ipucu.trim().length > 20, `${s.id}: ipucu`);
    assert.ok(s.metin.length > 10, `${s.id}: metin`);
    assert.ok(Number.isFinite(s.sira), `${s.id}: sira`);
  }
  for (const grup of [HAVUZ.filter((s) => s.haftalik), HAVUZ.filter((s) => !s.haftalik)]) {
    assert.equal(new Set(grup.map((s) => s.sira)).size, grup.length, 'sıra numarası tekrar ediyor');
  }
});

test('havuz: tür dağılımı 14/12/8/10/8/8; her türden en az bir haftalık soru', () => {
  const say = (t: string, h?: boolean) => HAVUZ.filter((s) => s.tur === t && (h === undefined || s.haftalik === h)).length;
  assert.deepEqual(
    Object.fromEntries(TURLER.map((t) => [t, say(t)])),
    { neden: 14, fermi: 12, gozlem: 8, mantik: 10, tarih: 8, etik: 8 },
  );
  for (const t of TURLER) assert.ok(say(t, true) >= 1, `${t}: haftalık soru yok`);
});

test('havuz: soru metni en fazla üç cümle; Fermi sorularında ölçek var; haftalık sorular normalden zor', () => {
  for (const s of HAVUZ) {
    const cumleler = s.metin.split(/(?<=[.?!])\s+/).filter(Boolean);
    assert.ok(cumleler.length <= 3, `${s.id}: ${cumleler.length} cümle`);
    if (s.tur === 'fermi') assert.ok(s.olcek && s.olcek.length > 3, `${s.id}: olcek`);
  }
  const ort = (l: Soru[]) => l.reduce((t, s) => t + s.zorluk, 0) / l.length;
  assert.ok(ort(HAVUZ.filter((s) => s.haftalik)) > ort(HAVUZ.filter((s) => !s.haftalik)), 'haftalık sorular daha zor olmalı');
});

test('havuz: "bak" bağlantıları sitede var olan bir sayfaya gidiyor', () => {
  const kok = new URL('../src/content/', import.meta.url);
  const var_mi = (yol: string) => {
    const p = yol.replace(/^\/+|\/+$/g, '').split('/');
    if (p[0] === 'tezgah' && p.length === 2) return existsSync(new URL(`araclar/${p[1]}.mdx`, kok));
    if (p[0] === 'integraller' && p.length === 2) return existsSync(new URL(`integraller/${p[1]}.mdx`, kok));
    return existsSync(new URL(`${p.join('/')}.mdx`, kok));
  };
  const bakanlar = HAVUZ.filter((s) => s.bak);
  assert.ok(bakanlar.length >= 4, 'sitedeki sayfalara bağlanan soru az');
  for (const s of bakanlar) {
    assert.ok(s.bak!.ad.length > 2, `${s.id}: bak.ad`);
    assert.ok(var_mi(s.bak!.yol), `${s.id}: ${s.bak!.yol} sayfası yok`);
  }
});

// ---------- Site ayarı ----------
test('config: Gözlem dünyası aurora sahnesi, gozlem paleti ve Sarkaç + Zaman organı sesiyle açık; menüde Günlük Düşünce var', () => {
  const g = dunyalar.find((d) => d.id === 'gozlem')!;
  assert.equal(g.sahne, 'aurora');
  assert.equal(g.palet, 'gozlem');
  assert.deepEqual(g.ses!.havalar.map((h) => h.id).sort(), ['sarkac', 'zaman']);
  assert.ok(existsSync(new URL('../src/sahneler/aurora/Sahne.astro', import.meta.url)));
  assert.ok(existsSync(new URL('../src/styles/paletler/gozlem.css', import.meta.url)));
  const e = ekSayfalar.find((s) => s.yol === 'dusunce')!;
  assert.equal(e.baslik, 'Günlük Düşünce');
  assert.notEqual(e.menude, false);
  assert.doesNotThrow(() => gunOku(ayar.baslangic));
});
