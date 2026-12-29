// Parçaya dokununca çıkan bacak değerleri ve sınırlar (v0.87.0).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { osiloskopCoz, type Masa } from '../src/scripts/elektronik/lab/devre.ts';
import { HAZIRLAR, hazirKur } from '../src/scripts/elektronik/lab/hazir.ts';
import { saglik } from '../src/scripts/elektronik/lab/saglik.ts';
const bak = (m: Masa, id: string) => { const z = osiloskopCoz(m); return saglik(m.parcalar.find((p) => p.id === id)!, z.kurulum, z.kareler); };
test('her parçada bacak akımları toplamı sıfır', () => { for (const h of HAZIRLAR) { const m = hazirKur(h.id), z = osiloskopCoz(m); for (const p of m.parcalar) { const s = saglik(p, z.kurulum, z.kareler); assert.equal(s.bacaklar.length, p.bacak.length); if (p.tur !== 'NE') assert.ok(Math.abs(s.bacaklar.reduce((t, b) => t + b.i, 0)) < 1e-9, `${h.id} ${p.id}`); assert.ok(Number.isFinite(s.guc)); } } });
test('transistörlü LED: basılıyken bütün bacaklar güvende, C akımı LED ile aynı', () => { const m = hazirKur('npn-led'); m.parcalar.find((p) => p.tur === 'BTN')!.basili = true; const q = bak(m, 'Q1'), l = bak(m, 'D1'); assert.equal(q.hal, 'iyi'); assert.ok(Math.abs(q.bacaklar[2].i - l.bacaklar[0].i) < 1e-6); assert.ok(q.bacaklar[2].v![0] < 0.2 && l.bacaklar[0].i > 0.01); });
test('sınır aşılınca söyler: direnç gücü, LED akımı, motor gerilimi', () => {
  const m = hazirKur('zener'); assert.equal(bak(m, 'R1').hal, 'iyi'); m.kaynak.v = 14; const r = bak(m, 'R1'); assert.equal(r.hal, 'asti'); assert.ok(Math.abs(r.guc - (14 - 4.95) ** 2 / 220) < 0.02, String(r.guc));
  const y = hazirKur('npn-led'); y.parcalar.find((p) => p.tur === 'BTN')!.basili = true; y.parcalar.find((p) => p.id === 'R1')!.deger = 180; assert.equal(bak(y, 'D1').hal, 'asti'); y.parcalar.find((p) => p.id === 'R1')!.deger = 270; assert.equal(bak(y, 'D1').hal, 'sinirda');
  const o = hazirKur('motor'); o.parcalar.find((p) => p.tur === 'BTN')!.basili = true; o.kaynak.v = 5; assert.equal(bak(o, 'MOT1').hal, 'asti');
});
test('bağlı olmayan parça: gerilim yok, akım sıfır', () => { const m = hazirKur('npn-led'); m.teller = []; m.parcalar = [{ id: 'R9', tur: 'R', deger: 100, bacak: ['3c', '7c'] }]; const s = bak(m, 'R9'); assert.equal(s.bacaklar[0].i, 0); assert.equal(s.hal, 'iyi'); });
