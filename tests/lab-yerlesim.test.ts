import test from 'node:test';
import assert from 'node:assert/strict';
import { hazirKur } from '../src/scripts/elektronik/lab/hazir.ts';
import { devreLedIleCoz } from '../src/scripts/elektronik/lab/led-durum.ts';
import { bacakAkimlari, telAkimlari } from '../src/scripts/elektronik/lab/tel-akimi.ts';
import { RAF, VARSAYILAN, dondur, kaydir, rafBacak, yeniId, yerGecerli } from '../src/scripts/elektronik/lab/yerlesim.ts';
import { bosMasa } from '../src/scripts/elektronik/lab/devre.ts';
import { seritId } from '../src/scripts/elektronik/lab/kart.ts';

const kur = (id: string, bas = false) => { const m = hazirKur(id); if (bas) m.parcalar.find((p) => p.tur === 'BTN')!.basili = true; const { iz } = devreLedIleCoz(m), a = iz.kareler.at(-1)!.akim; return { m, K: iz.kurulum, a, t: telAkimlari(m, iz.kurulum, a) }; };
const yak = (a: number, b: number, t = 1e-6) => assert.ok(Math.abs(a - b) < t, `${a} ≠ ${b}`);

test('tel akımı: kaynaktan çıkan, LED kolu ile taban kolunun toplamı', () => {
  const { t } = kur('npn-led', true);
  assert.ok(t.get('w1')! > 0.014, `${t.get('w1')}`); yak(t.get('w1')!, t.get('w4')! * -1 + t.get('w8')! * -1); // w4, w8 raydan alıyor: a ucu tahtada
  yak(t.get('w2')!, -t.get('w1')!); yak(t.get('w6')!, t.get('w1')!); // yayıcıdan eksi raya, oradan kaynağa
  assert.ok(Math.abs(t.get('w3') ?? 0) < 1e-9);
});
test('tel akımı: düğme bırakılınca hiçbir telde akım yok', () => { for (const [, i] of kur('npn-led').t) assert.ok(Math.abs(i) < 5e-6); }); // açık düğmenin 1 GΩ kaçağı transistörde 2 µA oluyor
test('tel akımı: her şeritte giren çıkan eşit; paralel tel akımı bölüşür', () => {
  const { m, K, a } = kur('ldr-led'); m.teller.push({ id: 'w99', a: { d: '17g' }, b: { d: '19B-' }, renk: 'siyah' });
  const t = telAkimlari(m, K, a), top = new Map<string, number>(), ek = (s: string, i: number) => top.set(s, (top.get(s) ?? 0) + i);
  for (const p of m.parcalar) bacakAkimlari(p, K.parcaEl.get(p.id), a).forEach((i, k) => ek(seritId(p.bacak[k]), i));
  for (const w of m.teller) { if ('d' in w.a) ek(seritId(w.a.d), t.get(w.id)!); if ('d' in w.b) ek(seritId(w.b.d), -t.get(w.id)!); }
  for (const [s, i] of top) assert.ok(Math.abs(i) < 1e-7, `${s}: ${i}`); yak(t.get('w99')!, t.get('w6')!);
});
test('yerleşim: her raf parçası boş tahtaya sığar, dolu deliğe girmez, kayar ve döner', () => {
  for (const tur of RAF) {
    const m = bosMasa(), b = rafBacak(m, tur, '15c')!; assert.ok(b, tur); assert.ok(yerGecerli(m, b));
    const p = { id: yeniId(m, tur), tur, ...VARSAYILAN[tur], bacak: b }; m.parcalar.push(p); assert.equal(rafBacak(m, tur, '15c'), null, tur); assert.notEqual(yeniId(m, tur), p.id);
    if (tur !== 'BTN') assert.ok(kaydir(m, p, b, 2, 0)); assert.equal(kaydir(m, p, b, 40, 0), null);
  }
  const m = bosMasa(), p = { id: 'R1', tur: 'R' as const, deger: 1, bacak: ['10a', '14a'] }; m.parcalar.push(p); assert.equal(rafBacak(m, 'R', '15T+'), null);
  const d = dondur(m, p)!; assert.ok(d && d[0] === '10a' && yerGecerli(m, d, 'R1'));
});
