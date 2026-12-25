// Newton'da eksendeki ışının diyagonalin arkasından yansıyıp tüpün altından çıkması hatasının testi (v0.32.0 inceleme düzeltmesi).
import test from 'node:test';
import assert from 'node:assert/strict';
import { aletBul, demet, izle, leke, yuzeyler } from '../src/scripts/astronomi/teleskop-optik.ts';

const nw = aletBul('newton150');

test('Newton: eksendeki ışın diyagonalin arkasında yutulur, tüpün altından çıkmaz', () => {
  for (const duzlem of ['xy', 'xz'] as const) {
    const iz = demet(nw, 0, 546, 25, 'yelpaze', 21, duzlem);
    for (const z of iz) for (const p of z.parcalar) for (const q of [p.a, p.b]) {
      assert.ok(q[2] > -nw.g.tup && Math.abs(q[1]) < nw.g.tup, `${duzlem}: ışın tüp dışına çıktı: ${q.map((v) => v.toFixed(0))}`);
    }
  }
  const eksen = demet(nw, 0, 546, 25, 'yelpaze', 9, 'xz')[4]; // ortadaki ışın
  assert.equal(eksen.parcalar.length, 1, 'eksen ışını diyagonalde bitmeli');
  const b = eksen.parcalar[0].b; assert.ok(Math.abs(b[0] - 65) < 1e-6 && Math.abs(b[2]) < 1e-6, 'diyagonalin merkezinde durmalı');
});

test('Newton: diyagonalin ışına bakan gölgesi 38 mm’lik bir daire (engel oranı %25)', () => {
  const yz = yuzeyler(nw, null);
  for (let k = 0; k < 12; k++) {
    const t = (k / 12) * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t);
    const icte = izle([-140, 18.5 * c, 18.5 * s], [1, 0, 0], 546, yz, 0), distan = izle([-140, 19.5 * c, 19.5 * s], [1, 0, 0], 546, yz, 0);
    assert.equal(icte.parcalar.length, 1, `r = 18,5 mm gölgede kalmalı (açı ${k * 30}°)`);
    assert.ok(distan.parcalar.length > 1, `r = 19,5 mm gölgenin dışında, birincile ulaşmalı (açı ${k * 30}°)`);
  }
});

test('Newton: odağa ulaşan ışık payı = 1 − (engel/açıklık)²', () => {
  const beklenen = 1 - (nw.engel / nw.D) ** 2, pay = leke(nw, 0, 546, 0).pay;
  assert.ok(Math.abs(pay - beklenen) < 0.01, `pay ${pay} ≠ ${beklenen}`);
});

test('Üç aletin diyagonalinde arkadan gelen ışık yutulur', () => {
  for (const id of ['newton150', 'nexstar127', 'mercekli80']) {
    const a = aletBul(id), d = yuzeyler(a, null).find((y) => y.ad === 'Diyagonal' || y.ad === 'Düz ayna')!;
    assert.ok(d.yutan, `${id}: arka yüz yutmuyor`);
    const g = d.geo as { p: [number, number, number] };
    // yüzün ön yanından (ışığın geldiği yönden) gelen ışın yansır, arkadan gelen yutulur
    const gelen: [number, number, number] = id === 'newton150' ? [-1, 0, 0] : [1, 0, 0]; // Newton'da ışık birincilden −x'e, ötekilerde +x'e gider
    const ters: [number, number, number] = [-gelen[0], 0, 0];
    const basla = (d0: [number, number, number]): [number, number, number] => [g.p[0] - d0[0] * 30, 0, 0];
    const arka = izle(basla(ters), ters, 546, [d], 0), ön = izle(basla(gelen), gelen, 546, [d], 0);
    assert.equal(arka.parcalar.length, 1, `${id}: arkadan gelen ışın yansımadı, yutuldu`);
    assert.ok(ön.parcalar.length >= 1 && ön.son[2] !== 0, `${id}: önden gelen ışın yansımalı`);
  }
});
