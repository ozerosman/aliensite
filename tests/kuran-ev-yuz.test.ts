// Evlerin yüzleri dışa bakmalı. Ters sıralı yüzü ekran kartı çizmez: ev "içi görünen kutu" olur.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { evleriKur } from '../src/scripts/kuran/sehir/ev3b.ts';

test('kerpiç ve taş evlerin gövdesi dışa bakıyor (işaretli hacim artı)', () => {
  for (const tur of ['kerpic', 'tas'] as const) {
    const ev = { x: 0, y: 0, z: 0, boy: 6, en: 5, yuk: 3, yon: 30, ton: 0.5, tur, avlu: false };
    const m = new THREE.MeshBasicMaterial();
    const { grup } = evleriKur([ev as never], 7, { kerpic: m, tas: m });
    let hacim = 0;
    const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    grup.traverse((o) => {
      const g = (o as THREE.Mesh).geometry;
      if (!g?.index) return;
      const p = g.attributes.position;
      for (let i = 0; i < g.index.count; i += 3) {
        a.fromBufferAttribute(p, g.index.getX(i));
        b.fromBufferAttribute(p, g.index.getX(i + 1));
        c.fromBufferAttribute(p, g.index.getX(i + 2));
        hacim += a.dot(b.clone().cross(c)) / 6;
      }
    });
    assert.ok(hacim > 60, `${tur}: işaretli hacim ${hacim.toFixed(1)} m³ (6 × 5 × 3 gövde ≈ 90 olmalı)`);
  }
});
