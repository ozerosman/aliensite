import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bahceleriDagit, agaclariDagit, zerpDurumu, ZERP, havuzAdimi, sezonBul, yerelDunya } from '../src/scripts/kuran/sehir/bahce-plan.ts';
import { evleriDagit, MAHALLE_YARICAP, BOSLUK_KABE } from '../src/scripts/kuran/sehir/yerlesim.ts';
import type { Zemin } from '../src/scripts/kuran/sehir/zemin.ts';

const medine = JSON.parse(readFileSync(new URL('../src/data/kuran/medine/yapilar.json', import.meta.url), 'utf8'));
const profil = medine.profil;

/** Düz ve hafif eğimli sahte zemin: yalnız yükseklik işlevleri kullanılır. */
const zemin = {
  yukseklik: () => 0,
  govde: (x: number) => x * 0.01,
  mutlak: () => 600,
  ref: 600,
  icinde: () => true,
  sinir: [-6000, -6000, 6000, 6000],
  normal: () => [0, 0, 1],
} as unknown as Zemin;

test('Bahçe dağılımı tohumludur: aynı girdi aynı bahçeleri verir, yasak daireye girmez', () => {
  const yasak: [number, number, number][] = [[0, 0, 200]];
  const a = bahceleriDagit({ zemin, profil: profil.bahce, yasak });
  const b = bahceleriDagit({ zemin, profil: profil.bahce, yasak });
  assert.ok(a.length > 0 && a.length <= profil.bahce.adet);
  assert.deepEqual(a, b);
  for (const g of a) assert.ok(Math.hypot(g.x, g.y) >= 200, `yasak daireye girdi: ${g.x},${g.y}`);
});

test('Hurma ağaçları bahçenin duvarı içinde kalır', () => {
  const g = bahceleriDagit({ zemin, profil: profil.bahce, yasak: [] })[0];
  const agaclar = agaclariDagit(g, 7);
  assert.ok(agaclar.length > 10);
  for (const p of agaclar) {
    assert.ok(Math.abs(p.u) <= g.a && Math.abs(p.v) <= g.b, `ağaç dışarıda: ${p.u},${p.v}`);
  }
});

test('Zerp: ip uzunluğu her an sabit; kova en çok zemin hizasına çıkar, kuyuya derinlik kadar iner', () => {
  const g = bahceleriDagit({ zemin, profil: profil.bahce, yasak: [] })[0];
  const L = g.makaraY + g.derinlik + Math.hypot(ZERP.d0, g.makaraY - ZERP.yuk);
  let enAz = Infinity;
  let enCok = -Infinity;
  for (let t = 0; t < 200; t += 0.05) {
    const s = zerpDurumu(g, t);
    // makaradan kovaya inen ip + makaradan deveye giden ip = L
    const ip = g.makaraY - s.kovaY + Math.hypot(s.d, g.makaraY - ZERP.yuk);
    assert.ok(Math.abs(ip - L) < 1e-9, `ip uzunluğu değişti: ${ip} ≠ ${L} (t=${t})`);
    enAz = Math.min(enAz, s.kovaY);
    enCok = Math.max(enCok, s.kovaY);
    assert.equal(s.debi > 0, s.evre === 1);
  }
  assert.ok(enCok <= 0.41 && enCok >= 0.3, `kova ağzı ${enCok}`);
  assert.ok(enAz < -1, `kova inmedi: ${enAz}`);
});

test('Havuz: girdi yokken boşalır, hiç negatif olmaz; sabit girdide dengeye oturur', () => {
  let h = 50;
  for (let i = 0; i < 4000; i++) h = havuzAdimi(h, 0, 0.05).hacim;
  assert.ok(h >= 0 && h < 1);
  let denge = 0;
  let cikis = 0;
  for (let i = 0; i < 20000; i++) {
    const r = havuzAdimi(denge, 5, 0.05);
    denge = r.hacim;
    cikis = r.cikis;
  }
  assert.ok(Math.abs(cikis - 5) < 0.05, `çıkış ${cikis} girişe (5) oturmadı`);
});

test('Sezon bulma: ay listesindeki sezonu verir, listede olmayan ay null', () => {
  const sz = [{ id: 'a', aylar: [1, 2] }, { id: 'b', aylar: [3] }];
  assert.equal(sezonBul(sz, 2)?.id, 'a');
  assert.equal(sezonBul(sz, 3)?.id, 'b');
  assert.equal(sezonBul(sz, 9), null);
});

test('Yerel→dünya dönüşümü: v ekseni kuzeyden doğuya aci kadar döner', () => {
  const g = { x: 10, y: 20, aci: Math.PI / 2 } as Parameters<typeof yerelDunya>[0];
  const [x, y] = yerelDunya(g, 0, 5);
  assert.ok(Math.abs(x - 15) < 1e-9 && Math.abs(y - 20) < 1e-9);
});

test('Ev dağılımı: küme verilmezse Mekke çekirdeği ile verilen tek küme aynı sonucu verir', () => {
  const tek = { merkez: [0, 0] as [number, number], yaricap: MAHALLE_YARICAP, bosluk: BOSLUK_KABE, aci: 23, bos: 0.16 };
  const a = evleriDagit({ zemin, tohum: 5, adet: 500 });
  const b = evleriDagit({ zemin, tohum: 5, adet: 500, kumeler: [tek] });
  assert.ok(a.length > 100);
  assert.deepEqual(a, b);
});

test('Ev dağılımı: çok kümede evler kümelerin çevresinde toplanır ve yasak daireye girmez', () => {
  const kumeler = profil.kumeler;
  assert.ok(kumeler.length > 1);
  const yasak: [number, number, number][] = [[0, 0, 60]];
  const e = evleriDagit({ zemin, tohum: 3, adet: 800, kumeler, yasak });
  assert.ok(e.length > 100);
  for (const ev of e) assert.ok(Math.hypot(ev.x, ev.y) >= 60);
  const yakin = e.filter((ev) => kumeler.some((k: { merkez: [number, number]; yaricap: number }) => Math.hypot(ev.x - k.merkez[0], ev.y - k.merkez[1]) <= k.yaricap * 1.5)).length;
  assert.ok(yakin / e.length > 0.6, `evlerin ${yakin}/${e.length} kadarı kümelerde`);
});
