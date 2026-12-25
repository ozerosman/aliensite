// Ambiyans sesi (v0.12, v0.13): ruh tablosu, hava listesi, dünya ayarları ve çalma listesi motoru. Çalıştırmak için: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RUHLAR } from '../src/scripts/ses/ruhlar.ts';
import { HAVALAR } from '../src/scripts/ses/havalar.ts';
import { HAVA_ADLARI } from '../src/scripts/ses/adlar.ts';
import { listeKur, VARSAYILAN_LISTE } from '../src/scripts/ses/liste.ts';
import { dunyalar } from '../src/site.config.ts';

test('dünyaların ses listesindeki her hava var olan bir havaya gidiyor', () => {
  const sesliler = dunyalar.filter((d) => d.ses);
  assert.ok(sesliler.some((d) => d.id === 'uzay'), 'Uzay dünyasında ses var');
  assert.ok(sesliler.some((d) => d.id === 'tezgah'), 'Matematik Tezgâhı dünyasında ses var');
  for (const d of sesliler) {
    assert.ok(d.ses!.havalar.length > 0, `${d.id} listesi boş`);
    for (const h of d.ses!.havalar) {
      assert.ok(HAVALAR[h.id], `${d.id} → ${h.id}`);
      assert.ok((h.agirlik ?? 1) > 0, `${d.id} → ${h.id} ağırlığı`);
    }
    const [a, b] = d.ses!.havaSn ?? VARSAYILAN_LISTE.havaSn;
    assert.ok(a > 0 && b >= a, `${d.id} havaSn`);
  }
});

test('havalar: kimlik, ad ve gürlük çarpanı tutarlı; Ayar paneli adı var', () => {
  for (const [id, h] of Object.entries(HAVALAR)) {
    assert.equal(h.id, id);
    assert.ok(h.ad.length > 0, id);
    assert.ok(h.seviye > 0 && h.seviye <= 1, `${id} seviye`);
    assert.equal(HAVA_ADLARI[id], h.ad, `${id} adı`);
  }
});

test('ruhlar: pentatonik (5 nota), artan aralık, makul gürlük, alçak temel', () => {
  for (const [ad, r] of Object.entries(RUHLAR)) {
    assert.equal(r.notalar.length, 5, ad);
    assert.ok(r.notalar.every((n, i) => i === 0 || n > r.notalar[i - 1]), ad);
    assert.ok(r.aralik[0] > 0 && r.aralik[1] > r.aralik[0], ad);
    assert.ok(r.notaSes > 0 && r.notaSes <= 0.1, ad);
    assert.ok(r.temel >= 40 && r.temel <= 100, ad);
    assert.ok(r.oranlar.length >= 2 && r.oranlar[0] === 1, ad);
  }
});

// --- Çalma listesi motoru: sahte bir ses bağlamı ile (tarayıcı gerekmez) ---
function sahteParam() {
  return { value: 0, setValueAtTime() { return this; }, setValueCurveAtTime() { return this; }, cancelScheduledValues() { return this; } };
}
function sahteBaglam() {
  const dugum = () => ({ gain: sahteParam(), connect() {}, disconnect() {} });
  return { currentTime: 0, createGain: dugum } as unknown as BaseAudioContext;
}
function sahteHavalar(kayit: string[]) {
  const h: Record<string, any> = {};
  for (const id of ['a', 'b', 'c']) {
    h[id] = {
      id, ad: id, seviye: 0.5,
      kur: () => {
        kayit.push(`kur:${id}`);
        return { planla() {}, isaret() {}, durdur() { kayit.push(`dur:${id}`); } };
      },
    };
  }
  return h;
}

test('liste: aynı hava arka arkaya gelmez, bütün havalar sırayla çalınır', () => {
  const kayit: string[] = [];
  const ctx = sahteBaglam();
  const l = listeKur(ctx, {} as AudioNode, sahteHavalar(kayit), [{ id: 'a', agirlik: 1 }, { id: 'b', agirlik: 1 }, { id: 'c', agirlik: 1 }], { havaSn: [10, 10], gecisSn: [2, 2] }, 0);
  let t = 0;
  const calan = [l.anlik()];
  for (let i = 0; i < 400; i++) {
    t += 1;
    (ctx as any).currentTime = t;
    l.planla(t);
    if (calan[calan.length - 1] !== l.anlik()) calan.push(l.anlik());
  }
  assert.ok(calan.length >= 10, 'çok sayıda geçiş oldu');
  for (let i = 1; i < calan.length; i++) assert.notEqual(calan[i], calan[i - 1]);
  assert.equal(new Set(calan).size, 3, 'üç hava da çaldı');
});

test('liste: tek havalı listede geçiş olmaz; yeni listede çalan hava varsa kesilmez', () => {
  const kayit: string[] = [];
  const ctx = sahteBaglam();
  const l = listeKur(ctx, {} as AudioNode, sahteHavalar(kayit), [{ id: 'a', agirlik: 1 }], { havaSn: [5, 5], gecisSn: [1, 1] }, 0);
  for (let t = 1; t < 100; t++) l.planla(t);
  assert.deepEqual(kayit, ['kur:a']);
  l.yeniListe([{ id: 'a', agirlik: 1 }, { id: 'b', agirlik: 1 }], 4, 100);
  assert.equal(l.anlik(), 'a');
  l.yeniListe([{ id: 'b', agirlik: 1 }], 4, 101);
  l.planla(102);
  assert.equal(l.anlik(), 'b', 'listede olmayan hava yumuşak geçişle yenisine akar');
});

test('liste: boş liste hata verir', () => {
  assert.throws(() => listeKur(sahteBaglam(), {} as AudioNode, sahteHavalar([]), [{ id: 'yok', agirlik: 1 }]));
});

test('makamlar: Uşşak ve Hicaz sekizlisi 53 koma, artan; cümle karara ya da güçlüye iner, adımlar küçük', async () => {
  const { MAKAMLAR, cumleKur, perde } = await import('../src/scripts/ses/kuran.ts');
  for (const m of ['ussak', 'hicaz']) assert.equal(MAKAMLAR[m].koma.at(-1), 53);
  for (const [ad, m] of Object.entries(MAKAMLAR)) {
    assert.ok(m.koma.every((k, i) => i === 0 || k > m.koma[i - 1]), ad);
    for (let i = 0; i < 300; i++) { const kar = i % 2 === 0, c = cumleKur(ad, kar); assert.equal(c.at(-1), kar ? 0 : m.guclu); assert.ok(c.length >= 2 && c.length < 20); assert.ok(c.every((x, j) => x >= 0 && x < m.koma.length && (j === 0 || (x !== c[j - 1] && Math.abs(x - c[j - 1]) <= 2))), c.join()); }
  }
  assert.equal(perde(53), 2 * perde(0));
});
test('ses varsayılanı yalnız Kuran dünyasında açık; vakitli havalar her iki vakitte de çalacak bir şey bırakıyor', () => {
  assert.deepEqual(dunyalar.filter((d) => d.ses?.varsayilan === 'acik').map((d) => d.id), ['kuran']);
  for (const d of dunyalar.filter((x) => x.ses)) for (const v of ['gunduz', 'gece']) assert.ok(d.ses!.havalar.some((h) => !h.vakit || h.vakit === v), d.id);
});
