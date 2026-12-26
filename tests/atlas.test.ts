import test from 'node:test';
import assert from 'node:assert/strict';
import { cikis, esyukselti, f, grad } from '../src/scripts/atlas-harita.ts';
test('gradyan sayısal türevle aynı; çıkış yolu hep yükseliyor', () => {
  for (const [x, y, t] of [[0.3, 0.2, 0], [-1, 0.9, 1.4], [1.7, -0.6, 3]]) { const h = 1e-5, g = grad(x, y, t); assert.ok(Math.abs(g[0] - (f(x + h, y, t) - f(x - h, y, t)) / (2 * h)) < 1e-6); assert.ok(Math.abs(g[1] - (f(x, y + h, t) - f(x, y - h, t)) / (2 * h)) < 1e-6);
    const p = cikis(x, y, t); for (let i = 1; i < p.length; i++) assert.ok(f(...p[i], t) >= f(...p[i - 1], t) - 1e-4); }
});
test('eşyükselti noktaları gerçekten o yükseklikte', () => {
  const n = 121, z = new Float32Array(n * n), X = (i: number) => (i / (n - 1)) * 4 - 2; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) z[j * n + i] = f(X(i), X(j), 0);
  const p = esyukselti(z, n, n, 0.4); assert.ok(p.length > 40); for (let i = 0; i < p.length; i += 2) assert.ok(Math.abs(f(X(p[i]), X(p[i + 1]), 0) - 0.4) < 0.01);
});
