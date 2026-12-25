// KURAN · ŞEHİR YÜRÜYÜŞÜ · HAZVERE ÇARŞISI (v0.31). Pazarın Mekke'nin içinde olduğu kaynakta var (TDV, "Pazar");
// yeri, düzeni, gölgelik, sergi ve terazi biçimi temsilîdir. Mallar yalnız kaynağı bulunanlardır (yapilar.json → hazvere.mallar).
// Hepsi InstancedMesh: tek tezgâh yaklaşık 20 parça, ama toplam çizim çağrısı 12.
import * as THREE from 'three';
import type { Zemin } from './zemin.ts';
import type { Tezgah } from './halk-plan.ts';
import type { Engel } from './yurume.ts';

const PI = Math.PI;
const GOLGELIK = [0xe0d6bb, 0x3a4c78, 0xc59a4a, 0x9a4d3c, 0xd8cfb4];
const MAL_RENK: Record<string, number[]> = {
  deri: [0x7a4a2a, 0x946036, 0x5c3a22],
  giyecek: [0x2d3f6b, 0xb8483a, 0xe8dfc8, 0xc59a4a, 0x5a7a4a],
  uzum: [0x3a1f33, 0x5a3a2a, 0x7a5a3a],
  koku: [0xb8a178, 0x6b3a2a, 0x8a6a3a],
  yag: [0xc59a4a, 0xa88a5c, 0xb89d70],
  hurma: [0x3a2214, 0x4a2c1a, 0x5a3a22],
};

export interface CarsiSonuc {
  grup: THREE.Group;
  engeller: Engel[];
}

interface Parca {
  geo: THREE.BufferGeometry;
  m: THREE.Matrix4[];
  c: THREE.Color[];
}

export function carsiKur(zemin: Zemin, tezgahlar: Tezgah[], tohum: () => number): CarsiSonuc {
  const grup = new THREE.Group();
  grup.name = 'carsi';
  const engeller: Engel[] = [];
  const parcalar: Record<string, Parca> = {};
  const yeni = (ad: string, geo: THREE.BufferGeometry) => (parcalar[ad] = { geo, m: [], c: [] });
  yeni('direk', new THREE.CylinderGeometry(0.045, 0.055, 1, 6).translate(0, 0.5, 0));
  yeni('golgelik', new THREE.BoxGeometry(1, 1, 1));
  yeni('masa', new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0));
  yeni('hasir', new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0));
  yeni('yigin', new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0));
  yeni('testi', new THREE.LatheGeometry([[0.001, 0], [0.13, 0], [0.2, 0.18], [0.12, 0.34], [0.08, 0.42], [0.1, 0.46]].map(([r, y]) => new THREE.Vector2(r, y)), 8));
  yeni('sepet', new THREE.CylinderGeometry(0.26, 0.2, 0.26, 8).translate(0, 0.13, 0));
  yeni('post', new THREE.BoxGeometry(0.9, 1.2, 0.04).translate(0, -0.6, 0));
  yeni('kiris', new THREE.BoxGeometry(1, 1, 1));
  yeni('kefe', new THREE.CylinderGeometry(0.14, 0.14, 0.015, 8));
  yeni('cuval', new THREE.CapsuleGeometry(0.2, 0.34, 3, 6));
  yeni('top', new THREE.SphereGeometry(0.06, 6, 5));

  const M = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const v = new THREE.Vector3();
  const s = new THREE.Vector3();
  const koy = (ad: string, x: number, y: number, z: number, sx: number, sy: number, sz: number, yaw: number, renk: number, rx = 0) => {
    e.set(rx, yaw, 0, 'YXZ');
    q.setFromEuler(e);
    v.set(x, z, -y);
    s.set(sx, sy, sz);
    M.compose(v, q, s);
    parcalar[ad].m.push(M.clone());
    parcalar[ad].c.push(new THREE.Color(renk));
  };

  tezgahlar.forEach((t, k) => {
    const h = zemin.yukseklik(t.x, t.y);
    const yaw = Math.atan2(t.fx, -t.fy);
    // yerel eksen: u = cadde ekseni (t.ux,t.uy), f = ön yüz (t.fx,t.fy)
    const P = (u: number, f: number) => [t.x + t.ux * u + t.fx * f, t.y + t.uy * u + t.fy * f] as const;
    const W = 2.3;
    const D = 1.7;
    const dir = 2.35;
    // dört direk (arka yüksek, ön alçak) ve eğik gölgelik
    for (const [u, f, hh] of [[-W, -D, 2.75], [W, -D, 2.75], [-W, D, 2.2], [W, D, 2.2]] as const) {
      const [px, py] = P(u, f);
      koy('direk', px, py, zemin.yukseklik(px, py), 1, hh, 1, 0, 0x5b4630);
    }
    const [gx, gy] = P(0, 0);
    koy('golgelik', gx, gy, h + 2.47, W * 2 + 0.7, 0.05, D * 2 + 0.8, yaw, GOLGELIK[(k * 3 + 1) % GOLGELIK.length], -Math.atan2(0.55, D * 2));
    // ön kenara sarkan kumaş şeridi
    const [sx2, sy2] = P(0, D + 0.4);
    koy('golgelik', sx2, sy2, h + 2.1, W * 2 + 0.7, 0.35, 0.03, yaw, GOLGELIK[(k * 3 + 1) % GOLGELIK.length]);
    // masa: ön yüze yakın, satıcı arkada
    const [mx, my] = P(0, 0.55);
    koy('masa', mx, my, h, W * 1.7, 0.78, 0.95, yaw, 0x6b5238);
    engeller.push({ tur: 'kutu', x: mx, y: my, yariX: (W * 1.7) / 2, yariY: 0.5, yon: (Math.atan2(t.ux, t.uy) * 180) / PI });
    // mal: masa üstünde yığın, yer sergisinde (hasır üstünde) kap
    const renkler = MAL_RENK[t.mal] ?? [0x9a8a6a];
    for (let i = 0; i < 6; i++) {
      const u = (i - 2.5) * 0.55;
      const [px, py] = P(u, 0.55);
      const r = renkler[(i + k) % renkler.length];
      const z = h + 0.78;
      if (t.mal === 'deri') koy('yigin', px, py, z, 0.5, 0.06 + (i % 3) * 0.04, 0.55, yaw + i * 0.4, r);
      else if (t.mal === 'giyecek') koy('yigin', px, py, z, 0.5, 0.1 + (i % 3) * 0.06, 0.4, yaw + (i % 2) * 0.1, r);
      else if (t.mal === 'uzum' || t.mal === 'hurma') koy('sepet', px, py, z, 1, 1, 1, 0, 0x8a6f4a);
      else if (t.mal === 'koku') koy('testi', px, py, z, 0.5, 0.5, 0.5, 0, r);
      else koy('testi', px, py, z, 0.9, 0.9, 0.9, 0, r);
    }
    if (t.mal === 'uzum' || t.mal === 'hurma') {
      for (let i = 0; i < 6; i++) {
        const [px, py] = P((i - 2.5) * 0.55, 0.55);
        koy('yigin', px, py, h + 1.0, 0.36, 0.1, 0.36, 0, renkler[(i + k) % renkler.length]);
      }
    }
    // yerde hasır sergi ve onun üstünde ikinci sıra mal
    const [hx, hy] = P(-0.4 + (k % 3) * 0.4, D + 1.5);
    koy('hasir', hx, hy, h, 1.8, 0.03, 1.3, yaw, 0x8a7550);
    for (let i = 0; i < 3; i++) {
      const [px, py] = P(-0.4 + (k % 3) * 0.4 + (i - 1) * 0.5, D + 1.5);
      if (t.mal === 'deri') koy('yigin', px, py, h + 0.03, 0.45, 0.1, 0.5, yaw + i, renkler[i % renkler.length]);
      else if (t.mal === 'yag' || t.mal === 'koku') koy('testi', px, py, h + 0.03, 1, 1, 1, 0, renkler[i % renkler.length]);
      else if (t.mal === 'uzum' || t.mal === 'hurma') koy('sepet', px, py, h + 0.03, 1.1, 1.1, 1.1, 0, 0x8a6f4a);
      else koy('yigin', px, py, h + 0.03, 0.45, 0.12, 0.4, yaw, renkler[(i + 1) % renkler.length]);
    }
    // askıda deri ve kumaş: arka direkler arasında
    if (t.mal === 'deri' || t.mal === 'giyecek') {
      for (let i = 0; i < 3; i++) {
        const [px, py] = P(-1.4 + i * 1.4, -D + 0.1);
        koy('post', px, py, h + 2.25, 1, 1.0 + (i % 2) * 0.2, 1, yaw, renkler[(i + k) % renkler.length]);
      }
    }
    // terazi: her üçüncü tezgâhta (kolu, iki kefe)
    if (k % 3 === 0) {
      const [px, py] = P(W * 0.55, 0.55);
      const z = h + 0.78;
      koy('direk', px, py, z, 0.6, 0.55, 0.6, 0, 0x4a3a28);
      const eg = 0.06 + tohum() * 0.1;
      const [bx, by] = [px, py];
      koy('kiris', bx, by, z + 0.58, 0.55 * Math.cos(eg), 0.015, 0.015, Math.atan2(t.ux, -t.uy), 0x3a342c, 0);
      for (const sg of [-1, 1]) {
        const [kx, ky] = [px + t.ux * sg * 0.27, py + t.uy * sg * 0.27];
        koy('kefe', kx, ky, z + 0.58 - 0.18 + sg * eg * 0.27, 1, 1, 1, 0, 0x8a7a4a);
      }
    }
    // yük çuvalları: iki tezgâhta bir
    if (k % 2 === 0) {
      const [px, py] = P(W + 0.7, -0.4);
      koy('cuval', px, py, h + 0.25, 1, 1, 1, tohum() * 6, 0xb59a6f);
    }
  });

  const mal = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, side: THREE.DoubleSide });
  for (const [ad, p] of Object.entries(parcalar)) {
    if (!p.m.length) continue;
    const im = new THREE.InstancedMesh(p.geo, mal.clone(), p.m.length);
    p.m.forEach((m, i) => {
      im.setMatrixAt(i, m);
      im.setColorAt(i, p.c[i]);
    });
    im.instanceMatrix.needsUpdate = true;
    im.castShadow = ad !== 'hasir';
    im.receiveShadow = true;
    im.frustumCulled = false;
    grup.add(im);
  }
  mal.dispose();
  return { grup, engeller };
}
