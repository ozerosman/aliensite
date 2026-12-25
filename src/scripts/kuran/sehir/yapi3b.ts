// KURAN · ŞEHİR YÜRÜYÜŞÜ · MESCİT, ODA VE KUBÂ (v0.31.1). Ham kerpiç duvar, hurma gövdesi direk, hurma dalı örtü.
// Kaynakta olan: kerpiç duvar, hurma gövdesi direkler, hurma dalı örtü, üç kapı (Mescid-i Nebevî), bitişik odalar.
// Yorum: ölçüler, duvar yüksekliği, kapı ve direk yerleri. İçeride ve odalarda kimse çizilmez; ışık da yanmaz.
import * as THREE from 'three';
import type { Yapi } from './katman.ts';
import type { Engel } from './yurume.ts';

export interface YapiMalzeme {
  kerpic: (renk: number) => THREE.Material;
  sade: (renk: number, r?: number) => THREE.Material;
}
export interface YapiSonuc {
  grup: THREE.Group;
  engeller: Engel[];
  /** etiketin durduğu yükseklik (m) */
  etiketY: number;
}

const kutu = (en: number, yuk: number, boy: number, mat: THREE.Material, x: number, y: number, z: number) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(en, yuk, boy), mat);
  m.position.set(x, y, z);
  return m;
};

/** Hurma gövdesi direk: hafif konik, halkalı (kesik dal izleri), tepesinde çatal. */
function direk(mat: THREE.Material, boy: number): THREE.Mesh {
  const g = new THREE.CylinderGeometry(0.19, 0.25, boy, 8, 3);
  const m = new THREE.Mesh(g, mat);
  m.position.y = boy / 2;
  return m;
}

/** Yerel koordinat: x doğu, z güney (sahne −y). kible 'kuzey': gölgeli bölüm kuzey duvarı boyunca; 'guney': güney duvarı boyunca. */
export function mescitKur(y: Yapi, mal: YapiMalzeme, ayrintiKuba = false): YapiSonuc {
  const [ox, oy] = y.konum ?? [0, 0];
  const o = y.olcu!;
  const X = o.yariX!;
  const Y = o.yariY!;
  const T = o.yukseklik!;
  const kuzeyKible = o.kible === 'kuzey';
  const grup = new THREE.Group();
  const engeller: Engel[] = [];
  const duvar = mal.kerpic(0xb09a72);
  const kalin = 0.7;
  // zemin: çakıllı, açık renk (temsilî)
  const zemin = new THREE.Mesh(new THREE.BoxGeometry(X * 2 - kalin, 0.08, Y * 2 - kalin), mal.sade(0x9c8c6a, 1));
  zemin.position.y = 0.04;
  grup.add(zemin);
  // duvar parçaları; kapı boşlukları: doğu ve batı duvarında birer, arka duvarda (kıble karşısı) bir; Kubâ'da yalnız batı
  const kapi = 2.2;
  const ucKapi = !ayrintiKuba;
  const parca = (x: number, z: number, en: number, boy: number) => {
    const m = kutu(en, T, boy, duvar, x, T / 2, z);
    grup.add(m);
    engeller.push({ tur: 'kutu', x: ox + x, y: oy - z, yariX: en / 2, yariY: boy / 2, yon: 0 });
  };
  // kuzey ve güney duvarları (x boyunca). Sahne z = −y: kuzey duvar z = −Y
  const arkaZ = kuzeyKible ? Y : -Y; // arka (kıble karşısı) duvarın sahne z'si
  const onZ = -arkaZ;
  for (const z of [onZ, arkaZ]) {
    if (z === arkaZ && ucKapi) {
      parca(-(X + kapi / 2) / 2 + 0.0, z, X - kapi / 2, kalin);
      parca((X + kapi / 2) / 2, z, X - kapi / 2, kalin);
    } else parca(0, z, X * 2, kalin);
  }
  // doğu ve batı duvarları (z boyunca)
  for (const x of [-X, X]) {
    if (ucKapi || x === -X) {
      parca(x, -(Y + kapi / 2) / 2, kalin, Y - kapi / 2);
      parca(x, (Y + kapi / 2) / 2, kalin, Y - kapi / 2);
    } else parca(x, 0, kalin, Y * 2);
  }
  // gölgelik: kıble duvarı boyunca direk sıraları ve dal örtü
  const sira = Math.max(0, o.direk ?? 0);
  const derinlik = Math.min(Y * 0.7, 3.2 * (sira || 1) + 2.6);
  if (sira > 0) {
    const gTr = mal.sade(0x5a4430, 0.98);
    const kolon = Math.max(3, Math.round((X * 2) / 5));
    const z0 = onZ;
    const yon = onZ < 0 ? 1 : -1; // duvardan içeri
    const dzAdim = (derinlik - 1.5) / Math.max(1, sira);
    const dir: [number, number][] = [];
    for (let r = 0; r < sira; r++)
      for (let c = 0; c < kolon; c++) {
        const x = -X + 1.4 + ((X * 2 - 2.8) * c) / Math.max(1, kolon - 1);
        const z = z0 + yon * (kalin / 2 + 1.5 + dzAdim * r);
        const d = direk(gTr, T + 0.9);
        d.position.x = x;
        d.position.z = z;
        grup.add(d);
        dir.push([x, z]);
        engeller.push({ tur: 'daire', x: ox + x, y: oy - z, r: 0.3 });
      }
    // kirişler (hurma gövdesi, enine) ve dal örtü
    const kz = z0 + yon * (derinlik / 2 + kalin / 2);
    for (let c = 0; c < kolon; c++) {
      const kiris = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, derinlik + 0.6, 6), gTr);
      kiris.rotation.x = Math.PI / 2;
      kiris.position.set(-X + 1.4 + ((X * 2 - 2.8) * c) / Math.max(1, kolon - 1), T + 0.95, kz);
      grup.add(kiris);
    }
    const dal = new THREE.Mesh(new THREE.BoxGeometry(X * 2 - 0.4, 0.2, derinlik + 0.5), mal.sade(0x77693a, 1));
    dal.position.set(0, T + 1.12, kz);
    // yağmur ve güneş için hafif eğim: dışa (duvar tarafına) doğru alçalır
    dal.rotation.x = yon * 0.035;
    grup.add(dal);
    for (const sx of [-1, 1]) {
      const sarkik = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, derinlik + 0.5), mal.sade(0x6a5c30, 1));
      sarkik.position.set(sx * (X - 0.3), T + 1.0, kz);
      grup.add(sarkik);
    }
    void dir;
  }
  grup.traverse((m) => {
    if ((m as THREE.Mesh).isMesh) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
  });
  return { grup, engeller, etiketY: T + 3 };
}

/** Mescide bitişik kerpiç odalar: doğu duvarın dışında, kapıları mescit tarafına (batıya) açılır; üstü hurma dalıyla örtülü. */
export function hucreKur(y: Yapi, mal: YapiMalzeme): YapiSonuc {
  const [ox, oy] = y.konum ?? [0, 0];
  const o = y.olcu!;
  const grup = new THREE.Group();
  const engeller: Engel[] = [];
  const n = Math.max(1, o.oda ?? 2);
  const boy = (o.yariY! * 2) / n;
  const en = o.yariX! * 2;
  const T = o.yukseklik!;
  const duvar = mal.kerpic(0xa89068);
  const dal = mal.sade(0x6e6035, 1);
  const karanlik = mal.sade(0x1c140f, 0.8);
  for (let i = 0; i < n; i++) {
    const z = -o.yariY! + boy * (i + 0.5);
    grup.add(kutu(en, T, boy - 0.25, duvar, 0, T / 2, z));
    const damlik = kutu(en + 0.6, 0.18, boy + 0.2, dal, 0, T + 0.1, z);
    grup.add(damlik);
    const k = kutu(0.12, 1.7, 1.0, karanlik, -en / 2 - 0.03, 0.85, z);
    grup.add(k);
    engeller.push({ tur: 'kutu', x: ox, y: oy - z, yariX: en / 2, yariY: (boy - 0.25) / 2, yon: 0 });
  }
  grup.traverse((m) => {
    if ((m as THREE.Mesh).isMesh) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
  });
  return { grup, engeller, etiketY: T + 2.2 };
}
