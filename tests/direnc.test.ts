import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../src/scripts/elektronik/direnc-fizik.ts';
import { DIRENC_AILESI } from '../src/scripts/elektronik/direnc.tanim.ts';
import { AILE_MODELLERI } from '../src/scripts/elektronik/direnc.model.ts';

const yakin = (a: number, b: number, e: number, m?: string) => assert.ok(Math.abs(a - b) <= e, `${m ?? ''} ${a} ≠ ${b}`);

test('renk kodu: bilinen örnekler', () => {
  assert.deepEqual(F.koddanDeger(['sari', 'mor', 'kirmizi', 'altin']), { r: 4700, tolerans: 5 });
  assert.deepEqual(F.koddanDeger(['kahverengi', 'siyah', 'siyah', 'kirmizi', 'kahverengi']), { r: 10000, tolerans: 1 });
  assert.deepEqual(F.degerdenKod(220, 4, 5), ['kirmizi', 'kirmizi', 'kahverengi', 'altin']);
  assert.deepEqual(F.degerdenKod(4.7, 4, 5), ['sari', 'mor', 'altin', 'altin']);
  assert.equal(F.degerdenKod(0.01, 4, 5), null);
});
test('renk kodu: değer → bant → değer bütün E24 ve E96 için aynı', () => {
  for (let k = 0; k < 6; k++) {
    for (const d of F.E24) yakin(F.koddanDeger(F.degerdenKod(d * 10 ** k, 4, 5)!).r / (d * 10 ** k), 1, 1e-9);
    for (const d of F.E96) yakin(F.koddanDeger(F.degerdenKod(d * 10 ** k, 5, 1)!).r / (d * 10 ** k), 1, 1e-9);
  }
});
test('E96 ilk değerler ve en yakın standart', () => {
  assert.deepEqual(F.E96.slice(0, 4), [1, 1.02, 1.05, 1.07]);
  assert.equal(F.enYakin(4600, F.E24), 4700);
  assert.equal(F.enYakin(980, F.E24), 1000);
});
test('SMD kodu iki yönlü', () => {
  assert.equal(F.smdKod('472'), 4700);
  assert.equal(F.smdKod('1002'), 10000);
  assert.equal(F.smdKod('4R7'), 4.7);
  assert.equal(F.smdKod('R22'), 0.22);
  assert.equal(F.smdKod('abc'), null);
  for (const [r, k] of [[4700, '472'], [100, '101'], [4.7, '4R7'], [0.22, 'R22'], [10200, '1022']] as const) assert.equal(F.smdYaz(r), k);
});
test('sarmal kesik: kesiksizken Rs·l/(2πr); kesik uzadıkça hep artar; metalde sarmal daha sık', () => {
  const c = 2 * Math.PI * F.KARBON.r;
  yakin(F.filmDirenc(F.KARBON, 0).R, (F.KARBON.Rs * F.KARBON.boy) / c, 1e-9);
  let o = 0;
  for (let k = 0; k <= 1.0001; k += 0.05) { const R = F.filmDirenc(F.KARBON, k).R; assert.ok(R > o); o = R; }
  assert.ok(F.filmDirenc(F.METAL, 1).tur > F.filmDirenc(F.KARBON, 1).tur);
});
test('termistör, LDR, varistör: referans noktaları', () => {
  yakin(F.ntcDirenc(25), 10000, 1e-6);
  yakin(F.ntcDirenc(50) / 3588, 1, 0.01, 'B=3950 için 50 °C');
  assert.ok(F.ptcDirenc(170) / F.ptcDirenc(25) > 1000);
  yakin(F.ldrDirenc(10), 15000, 300);
  yakin(F.movAkim(430), 1e-3, 1e-12);
  yakin(F.movAkim(710), 50, 1e-6);
});
test('bölücü: yük bağlanınca orta gerilim düşer; log iz yarı yolda %10', () => {
  yakin(F.bolucu(5, 1000, 1000), 2.5, 1e-12);
  yakin(F.bolucu(5, 1000, 1000, 1000), 5 / 3, 1e-12);
  yakin(F.potOran(0.5, 'log'), 0.1, 1e-12);
  yakin(F.potOran(1, 'log'), 1, 1e-12);
});
test('telli direnç: 40 tur, 2 mm, 16 mm → ≈1,6 µH; 1 MHz’te bobin direnç kadar', () => {
  const L = F.bobinL(40, 2, 16);
  yakin(L * 1e6, 1.58, 0.02);
  yakin(F.empedans(10, L, 1e6), 14.1, 0.2);
});
test('lazer kesiği: kesik yokken artış yok, derinleştikçe büyür', () => {
  assert.equal(F.lazerArtisi(0, 1.2), 0);
  assert.ok(F.lazerArtisi(0.6, 1.2) > F.lazerArtisi(0.3, 1.2));
});
test('aile: her tanımın modeli kuruluyor, bütün parçaları var, kaydırıcı uçlarında sayı bozulmuyor', () => {
  for (const t of DIRENC_AILESI) {
    const sec: Record<string, string> = {};
    for (const s of t.secenekler ?? []) sec[s.id] = s.varsayilan;
    for (const k of t.kaydiricilar ?? []) sec[k.id] = String(k.varsayilan);
    const m = AILE_MODELLERI[t.id](t, { secenekler: sec, aki: '#7dd3fc', renkler: {} as never });
    for (const p of t.parcalar) assert.ok(m.parcalar.has(p.id), `${t.id}: ${p.id}`);
    m.calistir(true);
    const dene = () => { m.adim(0.05); for (const s of t.calistir.hud.satirlar) assert.ok(m.hud()[s.id] && !/NaN|undefined/.test(m.hud()[s.id]), `${t.id}.${s.id}: ${m.hud()[s.id]}`); };
    dene();
    for (const s of t.secenekler ?? []) for (const o of s.secenekler) { m.secenek(s.id, o.id); dene(); }
    for (const k of t.kaydiricilar ?? []) for (const v of [k.min, k.max, k.varsayilan]) { m.secenek(k.id, String(v)); dene(); }
    m.kok.traverse((o: any) => { const p = o.geometry?.attributes?.position?.array; if (p) for (let i = 0; i < p.length; i++) if (!Number.isFinite(p[i])) assert.fail(`${t.id}: bozuk geometri ${o.parent?.name}`); });
    m.yokEt();
  }
});
