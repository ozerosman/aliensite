// Masanın aletleri (v0.85.0): OTO ayarı, ikinci tahtada multimetre, kayıtta alet ayarları.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HAZIRLAR, hazirKur } from '../src/scripts/elektronik/lab/hazir.ts';
import { osiloskopCoz, bosMasa } from '../src/scripts/elektronik/lab/devre.ts';
import { metindenMasa, metne } from '../src/scripts/elektronik/lab/kayit.ts';
import { multimetreOlc } from '../src/scripts/elektronik/lab/multimetre.ts';
import { otoAyar } from '../src/scripts/elektronik/lab/oto-ayar.ts';

test('OTO: üreteçli her hazır devrede eğriler ekrana sığar ve en az iki periyot görünür', () => {
  for (const h of HAZIRLAR) {
    const m = hazirKur(h.id); if (!m.uretec.acik) continue;
    m.osk.ch1.vdiv = 0.01; m.osk.ch2.vdiv = 10; m.osk.tdiv = 1e-6; m.osk = otoAyar(m);
    const iz = osiloskopCoz(m), o = m.osk;
    assert.ok(10 * o.tdiv >= 1.99 / m.uretec.f, `${h.id}: periyot`);
    for (const k of ['ch1', 'ch2'] as const) if (o[k].acik) for (const v of iz[k]) { const y = o[k].konum + v / o[k].vdiv; assert.ok(y > -0.3 && y < 8.3, `${h.id} ${k}: ${y}`); }
    assert.notEqual(iz.tetikSure, null, `${h.id}: tetik`);
  }
});
test('OTO devreyi değiştirmez', () => { const m = hazirKur('rc-33k-4n7'), a = metne(m); otoAyar(m); assert.equal(metne(m), a); });
test('multimetre ikinci tahtada da okur', () => {
  const m = bosMasa(); m.boy = 'cift'; m.uretec.acik = false; m.kaynak = { acik: true, v: 5, ilim: 0.2 };
  m.teller = [{ id: 'w1', a: { j: 'ps+' }, b: { d: '102a' }, renk: 'kirmizi' }, { id: 'w2', a: { j: 'ps-' }, b: { d: '140a' }, renk: 'siyah' }]; m.parcalar = [{ id: 'R1', tur: 'R', deger: 1000, bacak: ['102c', '140c'] }];
  m.mm = { kip: 'V', kirmizi: '102e', siyah: '140e', sigortaAtik: false }; const s = multimetreOlc(m); assert.ok(s.bagli); assert.ok(Math.abs(s.deger! - 5) < 0.02, String(s.deger));
});
test('kayıt: alet ayarları ve multimetrenin uçları geri gelir', () => {
  const m = hazirKur('yukselt'); m.osk = otoAyar(m); m.osk.mod = 'xy'; m.mm = { kip: 'A', kirmizi: '3a', siyah: '4a', sigortaAtik: true }; m.uretec.sekil = 'ucgen';
  assert.deepEqual(metindenMasa(metne(m)), JSON.parse(metne(m)));
});
