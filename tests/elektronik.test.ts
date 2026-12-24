// Elektronik (v0.17.0): LED fiziği, ışın izleme, bileşen tanımı ve model tutarlılığı. Çalıştırmak için: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CIPLER, cipBul, fotonEnerjisi, ileriGerilim, e12Ust, seriDirenc, akimBul, goreliParlaklik, HC_EV_NM,
} from '../src/scripts/elektronik/led-fizik.ts';
import { demetHesapla } from '../src/scripts/elektronik/led-optik.ts';
import { ledTanim } from '../src/scripts/elektronik/led.tanim.ts';
import { AILELER } from '../src/scripts/elektronik/aileler.ts';
import { bilesenBul } from '../src/scripts/elektronik/bilesenler.ts';

test('E = hc/λ: bilinen değerler', () => {
  assert.ok(Math.abs(fotonEnerjisi(1239.84198) - 1) < 1e-9);
  assert.ok(Math.abs(fotonEnerjisi(630) - 1.968) < 0.002);
  assert.ok(Math.abs(fotonEnerjisi(470) - 2.638) < 0.002);
  assert.ok(HC_EV_NM > 1239 && HC_EV_NM < 1240);
});

test('çip tablosu: her çipte V_f, E/e değerinin altına düşmüyor ve aralığın içinde', () => {
  assert.ok(CIPLER.length >= 8);
  for (const c of CIPLER) {
    const E = fotonEnerjisi(c.dalga);
    assert.ok(c.vf >= E - 0.05, `${c.id}: V_f=${c.vf} < E=${E.toFixed(2)}`);
    assert.ok(c.vf >= c.vfAralik[0] && c.vf <= c.vfAralik[1], `${c.id}: V_f aralık dışında`);
    assert.equal(cipBul(c.id).id, c.id);
  }
});

test('ileri gerilim: 20 mA\'de V20; akım arttıkça artar', () => {
  assert.ok(Math.abs(ileriGerilim(2.0, 0.02) - 2.0) < 1e-12);
  assert.ok(ileriGerilim(2.0, 0.03) > ileriGerilim(2.0, 0.02));
  assert.ok(ileriGerilim(2.0, 0.005) < ileriGerilim(2.0, 0.02));
});

test('E12: yukarı yuvarlama', () => {
  assert.equal(e12Ust(180), 180);
  assert.equal(e12Ust(181), 220);
  assert.equal(e12Ust(1), 1);
  assert.equal(e12Ust(8.3), 10);
  assert.equal(e12Ust(0.5), 0.56);
  assert.equal(e12Ust(4701), 5600);
});

test('seri direnç: 5 V, kırmızı, 20 mA → ≈150 Ω; akım hedefin altında, tutarlı', () => {
  const s = seriDirenc(5, 2.0, 0.02);
  assert.ok(s.gecerli);
  assert.ok(Math.abs(s.r - 150) < 1e-6);
  assert.equal(s.rE12, 150);
  assert.ok(Math.abs(s.iGercek - 0.02) < 1e-4);
  const s2 = seriDirenc(5, 2.0, 0.015);
  assert.ok(s2.rE12 >= s2.r && s2.iGercek <= 0.015 + 1e-6);
  // akım hesabı devre denklemini sağlıyor
  const i = akimBul(5, 220, 2.0);
  assert.ok(Math.abs(ileriGerilim(2.0, i) + i * 220 - 5) < 1e-6);
});

test('seri direnç: kaynak V_f\'yi aşmıyorsa geçersiz', () => {
  const s = seriDirenc(1.5, 2.0, 0.02);
  assert.equal(s.gecerli, false);
  assert.equal(s.iGercek, 0);
  assert.equal(akimBul(1.5, 100, 2.0), 0);
});

test('parlaklık 20 mA\'de 1', () => {
  assert.equal(goreliParlaklik(0.02), 1);
});

test('ışın izleme: yuvarlak uç dar, düz uç geniş', () => {
  const y = demetHesapla('yuvarlak');
  const d = demetHesapla('duz');
  assert.ok(y.yariAci * 2 > 15 && y.yariAci * 2 < 45, `yuvarlak ${y.yariAci * 2}`);
  assert.ok(d.yariAci * 2 > 60 && d.yariAci * 2 < 120, `düz ${d.yariAci * 2}`);
  assert.ok(y.yariAci < d.yariAci);
  for (const x of [y, d]) {
    assert.ok(x.verim > 0.5 && x.verim <= 1);
    assert.ok(x.yanaSizan >= 0 && x.yanaSizan < 0.3);
  }
});

test('bileşen tanımı: parça kimlikleri tekil, seçeneklerin ilk değeri geçerli', () => {
  const idler = ledTanim.parcalar.map((p) => p.id);
  assert.equal(new Set(idler).size, idler.length);
  for (const p of ledTanim.parcalar) {
    assert.ok(p.ad && p.cumle, p.id);
  }
  for (const s of ledTanim.secenekler ?? []) {
    assert.ok(s.secenekler.some((d) => d.id === s.varsayilan), s.id);
  }
  assert.equal(bilesenBul('led').id, 'led');
});

test('aile kartları: kimlikler tekil, led kartı var', () => {
  const idler = AILELER.map((a) => a.id);
  assert.equal(new Set(idler).size, idler.length);
  assert.ok(idler.includes('led'));
  assert.ok(idler.includes('diyot'));
});
