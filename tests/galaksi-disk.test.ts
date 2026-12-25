import test from 'node:test';
import assert from 'node:assert/strict';
import { diskHaritasi, KOLLAR, kolNoktalari, DISK, R0 } from '../src/scripts/astronomi/galaksi.ts';

test('disk haritasında kollar modeldeki eğrilerin üstünde parlak', () => {
  const n = 256, h = diskHaritasi(n), hucre = (2 * DISK.kenar) / n;
  const oku = (x: number, y: number) => h[(Math.floor((y + DISK.kenar) / hucre) * n + Math.floor((x - R0 + DISK.kenar) / hucre)) * 4];
  for (const k of KOLLAR) for (const p of kolNoktalari(k, 6, k.olcuAraligi)) if (Math.hypot(p[0] - R0, p[1]) < 13000) assert.ok(oku(p[0], p[1]) > 120, `${k.id} ${p}`);
  let top = 0; for (let i = 0; i < n * n; i++) top += h[i * 4] > 120 ? 1 : 0;
  assert.ok(top / (n * n) < 0.55, 'kolların arası karanlık kalmalı');
});
