// Motor, röle, buzzer, Zener, 555 masadaki devrede (v0.86.0): hazır devreler beklenen işi yapıyor, gerçek zamanlı akış doğru.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Canli, canliMi } from '../src/scripts/elektronik/lab/canli.ts';
import { kur, osiloskopCoz, type Masa } from '../src/scripts/elektronik/lab/devre.ts';
import { HAZIRLAR, hazirKur } from '../src/scripts/elektronik/lab/hazir.ts';
import { metindenMasa, metne } from '../src/scripts/elektronik/lab/kayit.ts';
import { multimetreOlc } from '../src/scripts/elektronik/lab/multimetre.ts';
import { rafDurumlari, rafTanilari } from '../src/scripts/elektronik/lab/raf-durum.ts';
import { kalip, rafBacak, yerGecerli } from '../src/scripts/elektronik/lab/yerlesim.ts';
import { telAkimlari } from '../src/scripts/elektronik/lab/tel-akimi.ts';
import { bosMasa } from '../src/scripts/elektronik/lab/devre.ts';

const yakin = (a: number, b: number, e: number, m = '') => assert.ok(Math.abs(a - b) <= Math.abs(b) * e, `${m}: ${a}, beklenen ${b}`);
const bas = (m: Masa, v: boolean) => { m.parcalar.find((p) => p.tur === 'BTN')!.basili = v; };
const led = (c: Canli, id: string) => c.akim[c.K.parcaEl.get(id)![0]];
const kos = (c: Canli, s: number) => { for (let t = 0; t < s - 1e-9; t += 1 / 60) c.ilerle(1 / 60); return c; };

test('hazır devrelerin bacakları boş deliklerde, kayıt bozmuyor', () => {
  for (const h of HAZIRLAR) { const m = hazirKur(h.id), g = new Set<string>(); for (const d of [...m.parcalar.flatMap((p) => p.bacak), ...m.teller.flatMap((t) => [t.a, t.b].flatMap((u) => ('d' in u ? [u.d] : [])))]) { assert.ok(!g.has(d), `${h.id}: ${d} iki kez`); g.add(d); } for (const p of m.parcalar) assert.ok(yerGecerli(m, p.bacak, p.id), `${h.id}: ${p.id}`); assert.deepEqual(metindenMasa(metne(m)), JSON.parse(metne(m)), h.id); }
});
test('motor: hızlanır, düğme bırakılınca yavaşlayarak durur; yük akımı artırır', () => {
  const m = hazirKur('motor'); bas(m, true); let c = kos(new Canli(m, kur(m)), 0.4); assert.ok(canliMi(c.K, null));
  const w = () => rafDurumlari(m, osiloskopCoz(m), c.v, c.akim, (e) => c.hal(e)).get('MOT1')!.w!; const w1 = w(); yakin(w1 * 60 / 2 / Math.PI, 18200, 0.05, 'devir');
  bas(m, false); c = kos(new Canli(m, kur(m), c), 0.1); const w2 = w(); assert.ok(w2 < 0.9 * w1 && w2 > 0.5 * w1, `yavaşlıyor ${w2 / w1}`); kos(c, 3); assert.ok(w() < 0.01 * w1);
  bas(m, true); const i = (y: number) => { m.parcalar.find((p) => p.tur === 'MOT')!.poz = y; const d = kos(new Canli(m, kur(m)), 0.5); return led(d, 'MOT1'); }; assert.ok(i(0.3) > 1.5 * i(0)); yakin(i(1), 3, 0.05, 'mil tutulu (kaynak 3 A sınırında)');
});
test('röle: düğmeyle LED değişir, transistör ve diyotla; diyot çıkınca uyarı gelir', () => {
  const m = hazirKur('role'); let c = kos(new Canli(m, kur(m)), 0.2); assert.ok(led(c, 'D3') > 5e-3 && led(c, 'D2') < 1e-5, 'kırmızı');
  bas(m, true); c = kos(new Canli(m, kur(m), c), 0.1); assert.ok(led(c, 'D2') > 3e-3 && led(c, 'D3') < 1e-5, `yeşil ${led(c, 'D2')}`); yakin(led(c, 'K1'), 5 / 70, 0.08, 'bobin');
  bas(m, false); c = kos(new Canli(m, kur(m), c), 0.1); assert.ok(led(c, 'D3') > 5e-3, 'geri');
  const iz = osiloskopCoz(m); assert.ok(iz.yakinsadi); assert.equal(rafTanilari(m, iz, () => true).length, 0); m.parcalar = m.parcalar.filter((p) => p.id !== 'D1'); bas(m, true); assert.ok(osiloskopCoz(m).yakinsadi); assert.ok(rafTanilari(m, osiloskopCoz(m), () => true).some((t) => /ters bir diyot/.test(t.metin)));
});
test('zener: 7 V ile 12 V arasında gerilim az değişir', () => {
  const m = hazirKur('zener'), o = (v: number) => { m.kaynak.v = v; return multimetreOlc(m).deger!; }; const a = o(7), b = o(12); assert.ok(a > 4.4 && b < 5.1 && b - a < 0.45, `${a} ${b}`); yakin(o(9), 4.8, 0.01);
});
test('555: LED yaklaşık saniyede bir yanıp söner; osiloskop ve gerçek zaman aynı periyodu verir', () => {
  const m = hazirKur('555-led'), iz = osiloskopCoz(m); yakin(iz.periyot!, 1 / 0.988, 0.01, 'periyot'); assert.ok(canliMi(iz.kurulum, iz.periyot)); yakin(iz.olc.f1!, 0.988, 0.02, 'osiloskop');
  const c = new Canli(m, kur(m)); let onceki = false, t = 0; const yanis: number[] = []; for (; t < 7; t += 1 / 60) { c.ilerle(1 / 60); const y = led(c, 'D1') > 1e-3; if (y && !onceki) yanis.push(t); onceki = y; } assert.ok(yanis.length >= 5, String(yanis.length)); yakin((yanis.at(-1)! - yanis[1]) / (yanis.length - 2), iz.periyot!, 0.03, 'gerçek zaman');
});
test('555: ses 988 Hz, gözle izlenmez; multimetre ortalamayı okur', () => {
  const m = hazirKur('555-ses'), iz = osiloskopCoz(m); yakin(1 / iz.periyot!, 988, 0.01); assert.equal(canliMi(iz.kurulum, iz.periyot), false); m.mm = { kip: 'V', kirmizi: '16h', siyah: '14h', sigortaAtik: false }; yakin(multimetreOlc(m).deger!, 0.534 * 7.6, 0.03, 'ortalama');
});
test('555: tek atım; dokununca yanar, 1,1 s sonra söner', () => {
  const m = hazirKur('555-bekle'); let c = kos(new Canli(m, kur(m)), 1.5); assert.ok(led(c, 'D1') < 1e-5, 'başta sönük'); bas(m, true); c = kos(new Canli(m, kur(m), c), 0.1); bas(m, false); c = kos(new Canli(m, kur(m), c), 0.8); assert.ok(led(c, 'D1') > 3e-3, 'yanıyor'); kos(c, 0.4); assert.ok(led(c, 'D1') < 1e-5, 'söndü');
});
test('555 ve röle oluğa oturur; tel akımları kaynağınkini tutar', () => {
  const m = bosMasa(); assert.deepEqual(kalip('NE', 15), ['14f', '15f', '16f', '17f', '17e', '16e', '15e', '14e']); assert.equal(rafBacak(m, 'NE', '1a'), null); assert.ok(rafBacak(m, 'ROL', '20c')); assert.equal(rafBacak(m, 'ROL', '30c'), null);
  for (const id of ['role', '555-led']) { const y = hazirKur(id), c = kos(new Canli(y, kur(y)), 0.3), w = telAkimlari(y, c.K, c.akim); yakin(w.get('w1')!, -c.akim[c.K.kaynakEl], 0.001, id); yakin(Math.abs(w.get('w2')!), -c.akim[c.K.kaynakEl], 0.02, id + ' eksi'); }
});
