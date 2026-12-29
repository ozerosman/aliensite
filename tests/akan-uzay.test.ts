import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ARKADAS, CAKISLAR, DT, ISIN, RA, TAU_UFUK, akis, cakisKur, gorulen, rTau, ulasma } from '../src/scripts/gorelilik/akan-uzay.ts';
const yakin = (a: number, b: number, e: number) => assert.ok(Math.abs(a - b) < e, `${a} ${b}`);
const al = (c: ReturnType<typeof cakisKur>, k: number, i: number) => { const j = (k * (ISIN + 1) + i) * 3; return [c.veri[j], c.veri[j + 1], c.veri[j + 2]]; };

test('ufukta dışa giden ışık yerinde sayıyor', () => { const c = cakisKur(0, 2, [1, 0], 20); yakin(al(c, 200, 0)[0], 2, 1e-4); });
test('ufkun içinde her yöne giden ışık içeri düşüyor', () => { const c = cakisKur(0, 1.7, [1, 0], 4); for (let i = 0; i <= ISIN; i++) { let o = 9; for (let k = 0; k < c.n; k++) { const [x, y, f] = al(c, k, i), r = Math.hypot(x, y); if (!f) break; assert.ok(r < o + 1e-6); o = r; } } });
test('varış süresi kapalı formülle aynı', () => { for (const r of [3, 6, 12]) { const c = cakisKur(0, r, [1, 0], 60), t = ulasma(r), k = Math.floor(t / DT), a = al(c, k, 0)[0], b = al(c, k + 1, 0)[0]; yakin(a + (b - a) * (t / DT - k), RA, 2e-3); } });
test('frekans: uzakta |p|(1 − b) korunuyor', () => { const c = cakisKur(0, 5, [1, 0], 30), [x, , f] = al(c, 250, 0); yakin(f * (1 - akis(x)), 1 - akis(5), 1e-4); });
test('kritik ışın: b = 3√3 altındaki yakalanıyor, üstündeki kaçıyor', () => {
  const c = cakisKur(0, 12, [1, 0], 60); for (let i = 1; i < ISIN; i++) { const a = (i / ISIN) * Math.PI, w = 1 - akis(12) * Math.cos(a), b = (12 * Math.sin(a)) / w; if (Math.cos(a) - akis(12) >= -0.02 || Math.abs(b - 5.196) < 0.15) continue; assert.equal(al(c, c.n - 1, i)[2] === 0, b < 5.196, `${i} ${b}`); }
});
test('arkadaş ufuk anını hiç görmüyor, çakışların sonu içeride', () => { assert.equal(gorulen(5), null); for (const T of [20, 40, 60]) { const s = gorulen(T)!; assert.ok(s < TAU_UFUK); yakin(s + ulasma(rTau(s)), T, 1e-6); } assert.ok(ARKADAS < 1 && CAKISLAR.at(-1)! > TAU_UFUK); });
