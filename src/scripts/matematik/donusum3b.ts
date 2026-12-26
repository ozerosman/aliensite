// DÖNÜŞÜM · 3×3 KİPİ (v0.36). Birim küre A ile elipsoite gider: ağ çizgileri de aynı matrisle gider.
// Yüzey Three.js ağı (96×64 dilim) ve A, ağın kendi dönüşüm matrisi: normaller doğru hesaplanır, kenar köşe görünmez.
import { sahneKur, THREE, ok, eksenler, type Sahne3B } from '../sahne3b';
import type { Renk } from './kalem.ts';
import type { M3 } from './donusumDurum.ts';

export interface Donusum3B {
  guncelle(a: M3): void;
  yokEt(): void;
}

export function donusum3bKur(kap: HTMLElement, r: Renk): Donusum3B {
  const S: Sahne3B = sahneKur(kap, { kamera: { konum: [5.6, -6.6, 4.4], gorusAcisi: 38 }, yakinlik: [3, 22] });
  const kok = new THREE.Group();
  S.sahne.add(kok);
  kok.add(eksenler(3.2, { etiketler: ['x', 'y', 'z'], eksi: 0.4 }));

  // Birim küre: yalnız ağ çizgileri (başvuru). z yukarı olsun diye kutuplar z ekseninde.
  const enlem = 12;
  const boylam = 24;
  const cizgiler: number[] = [];
  const dilim = 96;
  for (let i = 1; i < enlem; i++) {
    const th = (Math.PI * i) / enlem;
    for (let j = 0; j < dilim; j++) {
      const p0 = (2 * Math.PI * j) / dilim;
      const p1 = (2 * Math.PI * (j + 1)) / dilim;
      cizgiler.push(Math.sin(th) * Math.cos(p0), Math.sin(th) * Math.sin(p0), Math.cos(th), Math.sin(th) * Math.cos(p1), Math.sin(th) * Math.sin(p1), Math.cos(th));
    }
  }
  for (let i = 0; i < boylam; i++) {
    const p = (2 * Math.PI * i) / boylam;
    for (let j = 0; j < dilim / 2; j++) {
      const t0 = (Math.PI * j) / (dilim / 2);
      const t1 = (Math.PI * (j + 1)) / (dilim / 2);
      cizgiler.push(Math.sin(t0) * Math.cos(p), Math.sin(t0) * Math.sin(p), Math.cos(t0), Math.sin(t1) * Math.cos(p), Math.sin(t1) * Math.sin(p), Math.cos(t1));
    }
  }
  const aGeo = new THREE.BufferGeometry();
  aGeo.setAttribute('position', new THREE.Float32BufferAttribute(cizgiler, 3));
  const kureAg = new THREE.LineSegments(aGeo, new THREE.LineBasicMaterial({ color: r.soluk, transparent: true, opacity: 0.28 }));
  kok.add(kureAg);

  // Elipsoit: aynı küre ağı, matris = A
  const geo = new THREE.SphereGeometry(1, 96, 64);
  geo.rotateX(Math.PI / 2);
  const yuzey = new THREE.Mesh(geo, new THREE.MeshPhongMaterial({ color: r.sonuc, transparent: true, opacity: 0.5, shininess: 60, depthWrite: false }));
  yuzey.matrixAutoUpdate = false;
  const elipsAg = new THREE.LineSegments(aGeo, new THREE.LineBasicMaterial({ color: r.sonuc, transparent: true, opacity: 0.75 }));
  elipsAg.matrixAutoUpdate = false;
  kok.add(yuzey, elipsAg);

  let oklar: THREE.Group | null = null;
  const renkOk = [r.x, r.y, r.z];

  function guncelle(a: M3) {
    const m4 = new THREE.Matrix4().set(a[0], a[1], a[2], 0, a[3], a[4], a[5], 0, a[6], a[7], a[8], 0, 0, 0, 0, 1);
    yuzey.matrix.copy(m4);
    elipsAg.matrix.copy(m4);
    yuzey.matrixWorldNeedsUpdate = true;
    elipsAg.matrixWorldNeedsUpdate = true;
    if (oklar) {
      kok.remove(oklar);
      oklar.traverse((o) => {
        const g = (o as THREE.Mesh).geometry;
        if (g) g.dispose();
      });
    }
    oklar = new THREE.Group();
    for (let k = 0; k < 3; k++) oklar.add(ok([0, 0, 0], [a[k], a[3 + k], a[6 + k]], renkOk[k], { kalinlik: 0.03, uc: 0.2 }));
    kok.add(oklar);
    S.iste();
  }
  guncelle([1, 0, 0, 0, 1, 0, 0, 0, 1]);

  return {
    guncelle,
    yokEt: () => S.yokEt(),
  };
}
