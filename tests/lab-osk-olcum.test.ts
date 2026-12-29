// Osiloskobun ölçümleri, tek yakalama ve kayan ekran (v0.86.0).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kur, osiloskopCoz } from '../src/scripts/elektronik/lab/devre.ts';
import { hazirKur } from '../src/scripts/elektronik/lab/hazir.ts';
import { Bellek, olc, pencere } from '../src/scripts/elektronik/lab/osk-olcum.ts';
const yakin = (a: number | null, b: number, e: number, m = '') => assert.ok(a !== null && Math.abs(a - b) <= Math.abs(b) * e, `${m}: ${a}, beklenen ${b}`);
const T = Array.from({ length: 4001 }, (_, i) => i * 1e-6);
test('sinüs: Vpp, RMS, ortalama, frekans, yükselme', () => {
  const v = T.map((t) => 1 + 2 * Math.sin(2 * Math.PI * 1234 * t)); yakin(olc('vpp', T, v), 4, 1e-3); yakin(olc('ort', T, v), 1, 5e-3); yakin(olc('rms', T, v), Math.sqrt(3), 5e-3); yakin(olc('f', T, v), 1234, 2e-3); yakin(olc('dol', T, v), 50, 0.01);
  yakin(olc('yuk', T, v), (2 * Math.asin(0.8)) / (2 * Math.PI * 1234), 0.01, '%10–%90');
});
test('kare %30 ve düz çizgi', () => {
  const v = T.map((t) => ((t * 1000 + 0.35) % 1 < 0.3 ? 5 : 0)); yakin(olc('dol', T, v), 30, 0.01); yakin(olc('ort', T, v), 1.5, 0.01); yakin(olc('per', T, v), 1e-3, 1e-3); const d = T.map(() => 9); assert.equal(olc('f', T, d), null); yakin(olc('ort', T, d), 9, 1e-9);
});
test('hazır devrede ölçüm: zaman ayarı ortalamayı değiştirmez, tetik yeri eğriyi kaydırır', () => {
  const m = hazirKur('555-ses'), al = (td: number) => { m.osk.tdiv = td; const iz = osiloskopCoz(m); return [olc('ort', iz.t, iz.ch1), olc('dol', iz.t, iz.ch1)]; }; const a = al(200e-6), b = al(500e-6); yakin(a[0], b[0]!, 0.01); yakin(a[1], 53.4, 0.02, 'doluluk');
  m.osk.tdiv = 200e-6; m.osk.tp = 5; const iz = osiloskopCoz(m); yakin(iz.tetikSure, 1e-3, 1e-9); let k = 0; while (iz.t[k] < 1e-3 + 2e-6) k++; assert.ok(iz.ch1[k] > 4 && iz.ch1[k - 5] < 4, 'kenar beşinci bölmede');
});
test('tek yakalama: tetik gelene kadar bekler, pencere dolunca bir kez verir', () => {
  const m = hazirKur('555-led'), o = { ...m.osk, tdiv: 0.01, tetikSeviye: 2.5, tetikKaynak: 'ch1' as const, kenar: 'yuk' as const, tp: 2 }, b = new Bellek(); const bul: number[] = [];
  for (let t = 0; t < 1; t += 5e-4) { const x = b.ekle(t, t > 0.5 && t < 0.52 ? 5 : 0, 0, o, bul.length === 0); if (x !== null) bul.push(x); } assert.equal(bul.length, 1); yakin(bul[0], 0.5, 0.002);
  const iz = pencere(osiloskopCoz(m), o, b.T, b.A, b.B, bul[0] - 0.02, 0.02); yakin(iz.t[iz.t.length - 1], 0.1, 0.02); yakin(olc('vpp', iz.t, iz.ch1), 5, 1e-9); void kur;
});
