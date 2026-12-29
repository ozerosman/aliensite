import test from 'node:test';
import assert from 'node:assert/strict';
import { dcCoz, type Devre, type Eleman } from '../src/scripts/elektronik/lab/cozucu.ts';
import { osiloskopCoz } from '../src/scripts/elektronik/lab/devre.ts';
import { HAZIRLAR, hazirKur } from '../src/scripts/elektronik/lab/hazir.ts';
import { devreLedIleCoz } from '../src/scripts/elektronik/lab/led-durum.ts';
import { dogrula } from '../src/scripts/elektronik/lab/kayit.ts';
import { ldrDirenci } from '../src/scripts/elektronik/sensor/isik.ts';
import { isikLx, transistorDurumlari, transistorTanilari, yariIletken } from '../src/scripts/elektronik/lab/yari-iletken.ts';
import { BS250, N3904, N3906, N7000, bjtYuk, mosYuk } from '../src/scripts/elektronik/transistor-fizik.ts';

const parca = (tur: 'Q' | 'M', renk: string) => ({ id: 'Q1', tur, deger: 1, renk, bacak: ['1a', '2a', '3a'] });
const yak = (a: number, b: number, t = 0.005) => assert.ok(Math.abs(a - b) <= Math.abs(b) * t + 1e-9, `${a} ≠ ${b}`);
const kaynak = (a: number, v: number): Eleman => ({ t: 'V', a, b: 0, f: () => v, rs: 1e-3 });

// Bağımsız kıyas: yük doğrusunu ikiye bölmeyle çözen transistor-fizik.ts
test('NPN ve PNP: ortak emiterli devre yük doğrusuyla aynı', () => {
  for (const [ad, q, s] of [['2N3904', N3904, 1], ['2N3906', N3906, -1]] as const) for (const rb of [1e6, 100e3, 10e3]) for (const rc of [100, 470, 4700]) {
    let n = 4; // 1 = besleme, 2 = taban, 3 = kolektör
    const el: Eleman[] = [kaynak(1, 9 * s), { t: 'R', a: 1, b: 2, r: rb }, { t: 'R', a: 1, b: 3, r: rc }, ...yariIletken(parca('Q', ad), [0, 2, 3], () => n++)], d: Devre = { n, el }, r = dcCoz(d);
    assert.ok(r.yakinsadi, `${ad} ${rb} ${rc}`);
    const ib = s * r.akim[4], k = bjtYuk(q, ib, 9, rc); yak(s * r.akim[3], k.ic); assert.ok(Math.abs(s * r.v[3] - k.vce) < 0.02);
    assert.ok(Math.abs(r.akim[2] - r.akim[3]) < 2e-8, 'kolektör akımı direncinkiyle aynı');
  }
});
test('MOSFET N ve P: yük doğrusuyla aynı, kapı akımı yok', () => {
  for (const [ad, q, s] of [['2N7000', N7000, 1], ['BS250P', BS250, -1]] as const) for (const vg of [0, 2, 2.5, 4, 9]) for (const rd of [100, 1000]) {
    let n = 4;
    const r = dcCoz({ n, el: [kaynak(1, 9 * s), kaynak(2, vg * s), { t: 'R', a: 1, b: 3, r: rd }, ...yariIletken(parca('M', ad), [0, 2, 3], () => n++)] });
    assert.ok(r.yakinsadi, `${ad} ${vg} ${rd}`); yak(s * r.akim[3], mosYuk(q, vg, 9, rd).id, 0.01); assert.ok(Math.abs(r.akim[1]) < 1e-6);
  }
});
test('MOSFET gövde diyodu ters gerilimde iletir', () => {
  let n = 3; const r = dcCoz({ n, el: [kaynak(1, -5), { t: 'R', a: 1, b: 2, r: 1000 }, ...yariIletken(parca('M', '2N7000'), [0, 0, 2], () => n++)] });
  assert.ok(r.v[2] < -0.5 && r.v[2] > -0.9, `${r.v[2]}`);
});
const coz = (id: string, yap: (m: ReturnType<typeof hazirKur>) => void = () => {}) => { const m = hazirKur(id); yap(m); const c = devreLedIleCoz(m), d = transistorDurumlari(m, c.iz); return { m, c, d, q: d.get('Q1')!, led: c.durumlar.get('D1') }; };
test('hazır: düğmeye basınca LED yanar, bırakınca söner (NPN ve MOSFET)', () => {
  for (const id of ['npn-led', 'mos-led']) {
    const bos = coz(id), bas = coz(id, (m) => { m.parcalar.find((p) => p.tur === 'BTN')!.basili = true; });
    assert.equal(bos.q.hal, 'kapali', id); assert.equal(bos.led!.durum, 'sonuk'); assert.equal(bas.q.hal, 'acik'); assert.equal(bas.led!.durum, 'yaniyor'); assert.ok(bas.led!.ort > 0.01 && bas.led!.ort < 0.02);
    assert.deepEqual(transistorTanilari(bas.m, bas.d, () => true), []);
  }
});
test('hazır: LED karanlıkta yanar, aydınlıkta söner', () => {
  const lx = (x: number) => coz('ldr-led', (m) => { m.parcalar.find((p) => p.tur === 'LDR')!.poz = x; });
  assert.equal(lx(0.1).led!.durum, 'yaniyor'); assert.equal(lx(0.9).led!.durum, 'sonuk'); yak(ldrDirenci(isikLx(0.4)), 15000, 1e-6);
});
test('hazır: yükselteç küçük sinyali 3–5 kat büyütür ve tersine çevirir', () => {
  const { c, q } = coz('yukselt'); assert.equal(q.hal, 'yari'); const k = c.iz.olc.vpp2 / c.iz.olc.vpp1; assert.ok(k > 3 && k < 5, `kazanç ${k}`); assert.ok(Math.abs(Math.abs(c.iz.olc.faz!) - 180) < 25, `faz ${c.iz.olc.faz}`); assert.ok(c.iz.yakinsadi);
});
test('sınırı aşan transistör ve boşta kapı söylenir; bütün hazır devreler kaydı geçer', () => {
  const m = hazirKur('npn-led'), r = m.parcalar.find((p) => p.id === 'R1')!; m.parcalar = m.parcalar.filter((p) => p.tur !== 'LED'); r.deger = 47; r.bacak = ['7h', '15h']; m.kaynak.ilim = 1; m.kaynak.v = 20; m.parcalar.find((p) => p.tur === 'BTN')!.basili = true; m.parcalar.find((p) => p.id === 'R2')!.deger = 47e3;
  const t = transistorTanilari(m, transistorDurumlari(m, osiloskopCoz(m)), () => true); assert.ok(t[0]?.metin.includes('ısıya'), JSON.stringify(t));
  const f = hazirKur('mos-led'); assert.ok(transistorTanilari(f, new Map(), () => false)[0].metin.includes('boşta'));
  for (const h of HAZIRLAR) { const q = hazirKur(h.id); assert.deepEqual(dogrula(JSON.parse(JSON.stringify(q)))?.parcalar, q.parcalar, h.id); assert.ok(osiloskopCoz(q).yakinsadi, h.id); }
});
