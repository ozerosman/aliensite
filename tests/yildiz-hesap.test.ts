import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bolometrik, gozMenzili, hesapla, mutlak, omurMyr, sicaklik, yaricap } from '../src/scripts/astronomi/yildiz-hesap.ts';

const yakin = (a: number, b: number, pay: number) => assert.ok(Math.abs(a / b - 1) < pay, `${a} ~ ${b}`);
test('Güneş: renginden ve parlaklığından kendisi çıkıyor', () => {
  const g = hesapla(-26.76, 0.65, 1 / 206264.8);
  yakin(g.T, 5772, 0.02); yakin(g.L, 1, 0.03); yakin(g.R, 1, 0.04); yakin(mutlak(-26.76, 1 / 206264.8), 4.81, 0.003); assert.equal(g.tur, 'ana-kol');
  assert.ok(Math.abs(bolometrik(5772) + 0.08) < 0.02);
});
test('bilinen yıldızlar doğru bölgede', () => {
  const s = hesapla(-1.44, 0.01, 2.64); yakin(s.L, 25, 0.15); yakin(s.R, 1.71, 0.1); assert.equal(s.tur, 'ana-kol');
  const b = hesapla(0.45, 1.5, 152.7); assert.equal(b.tur, 'ustdev'); assert.ok(b.R > 300 && b.T < 4200);
  assert.equal(hesapla(-0.05, 1.24, 11.3).tur, 'dev');
  const w = hesapla(8.44, -0.03, 2.637); assert.equal(w.tur, 'beyaz-cuce'); assert.ok(w.R > 0.006 && w.R < 0.02);
  const p = hesapla(11.01, 1.81, 1.302); assert.equal(p.tur, 'ana-kol'); assert.ok(p.T > 2900 && p.T < 3200 && p.R > 0.08 && p.R < 0.2);
});
test('renk mavileştikçe sıcaklık artıyor; yarıçap bağıntısı', () => {
  for (let x = -0.25; x < 1.4; x += 0.05) assert.ok(sicaklik(x) > sicaklik(x + 0.05), String(x));
  yakin(yaricap(16, 5772), 4, 1e-9); yakin(yaricap(1, 11544), 0.25, 1e-9); yakin(omurMyr(1), 1e4, 1e-9); yakin(gozMenzili(6.5), 10, 1e-9);
});
test('göz devleri seçiyor, mahallede cüceler çoğunlukta', () => {
  const oku = (f: string) => JSON.parse(readFileSync(new URL(`../public/astronomi/${f}.json`, import.meta.url), 'utf8')).yildiz as number[], g = oku('gokyuzu'), y = oku('yakin');
  let n = 0, parlak = 0; for (let i = 0; i < g.length; i += 6) if (g[i + 4] > 0) { n++; if (hesapla(g[i + 2] / 100, g[i + 3] / 100, g[i + 4] / 10).L > 1) parlak++; }
  assert.ok(parlak / n > 0.95); let cuce = 0; for (let i = 0; i < y.length; i += 5) if (hesapla(y[i + 2] / 100, y[i + 3] / 100, y[i + 4] / 1000).L < 0.2) cuce++;
  assert.ok(cuce / (y.length / 5) > 0.95);
});
