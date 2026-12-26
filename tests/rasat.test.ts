import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/scripts/astronomi/gokyuzu.ts';
import { anSec, bakisBul, cisimler, galaktik, hedefSec, havaKutlesi, KARANLIK, sonum, type Cisim } from '../src/scripts/astronomi/rasat-an.ts';

const ANK = { enlem: 39.93, boylam: 32.86 };

test('an: gece şimdiyi, gündüz akşamı seçer', () => {
  const gece = Date.UTC(2026, 11, 26, 20), gunduz = Date.UTC(2026, 11, 26, 9);
  assert.deepEqual(anSec(gece, ANK), { ms: gece, simdi: true });
  const a = anSec(gunduz, ANK);
  assert.equal(a.simdi, false);
  assert.ok(a.ms > gunduz && a.ms < gunduz + 12 * 36e5);
  assert.ok(Math.abs(G.gunesYuk(a.ms, ANK) - KARANLIK) < 0.05);
  // sabah tanında (Güneş yükselirken) o sabahı değil, akşamı seçer
  const tan = anSec(Date.UTC(2026, 11, 26, 4, 30), ANK);
  assert.ok(tan.ms > Date.UTC(2026, 11, 26, 12));
});

test('hava kütlesi: tepede 1, ufukta yaklaşık 40', () => {
  assert.ok(Math.abs(havaKutlesi(90) - 1) < 0.001);
  assert.ok(Math.abs(havaKutlesi(30) - 2) < 0.02);
  assert.ok(havaKutlesi(0) > 38 && havaKutlesi(0) < 41);
  assert.ok(sonum(5) > sonum(40));
});

test('hedef: görünür aralıktaki en parlak; kamera onu istenen yere koyar', () => {
  const yap = (id: string, az: number, h: number, kadir: number): Cisim => ({ id, ad: id, kadir, renk: '#fff', v: [Math.sin((az * Math.PI) / 180) * Math.cos((h * Math.PI) / 180), Math.cos((az * Math.PI) / 180) * Math.cos((h * Math.PI) / 180), Math.sin((h * Math.PI) / 180)] });
  const l = [yap('ay', 100, -5, -12), yap('jupiter', 120, 40, -2.5), yap('venus', 200, 4, -4)];
  assert.equal(hedefSec(l, [])!.id, 'jupiter');
  assert.equal(hedefSec([l[0]], [yap('sirius', 150, 20, -1.4)])!.id, 'sirius');
  for (const h of [12, 40, 60]) {
    const c = yap('x', 120, h, 0), az = bakisBul(c.v, 31, 0.5), p = G.stereo(G.carp(G.kamera(az, 31), c.v))!;
    assert.ok(Math.abs(p[0] - 0.5) < 0.01, `${h}° → ${p[0]}`);
  }
});

test('galaksi koordinatları: merkez, kutup ve Betelgeuse', () => {
  const m = galaktik(G.yon(266.405, -28.936));
  assert.ok(Math.abs(m[0]) < 0.05 && Math.abs(m[1]) < 0.05);
  assert.ok(galaktik(G.yon(192.859, 27.128))[1] > 89.9);
  const b = galaktik(G.yon(88.793, 7.407)); // l = 199,79°, b = −8,96°
  assert.ok(Math.abs(b[0] + 160.21) < 0.1 && Math.abs(b[1] + 8.96) < 0.1);
});

test('cisimler: 24 Aralık 2026 dolunayına yakın Ay neredeyse tam aydınlık', () => {
  const c = cisimler(Date.UTC(2026, 11, 24, 18), ANK);
  assert.ok(c.ayAydin > 0.98, String(c.ayAydin));
  assert.equal(c.liste.length, 6);
});
