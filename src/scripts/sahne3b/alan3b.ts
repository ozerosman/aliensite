// Alan çizimi için 3B yapı taşları: tek çizim çağrısıyla çok ok, çizgi parçaları (kontur),
// dokulu düzlem (renk haritası), üçgen yüzey (eş-değer yüzey), parçacık izleri ve dönen çark.
// Hepsi sık güncellenecek şekilde kurulur: geometri bir kez ayrılır, sonra sadece sayılar değişir.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

type Renk = THREE.ColorRepresentation;

// ---------- Ok ızgarası ----------

export interface OkIzgarasi {
  nesne: THREE.InstancedMesh;
  /**
   * Okları yeniden yazar. baslar, yonler: 3·adet sayı (ok P'de ortalanır, yönü ve boyu yonler);
   * renkler: 3·adet (0..1). kalinlik: okların gövde yarıçapı.
   */
  guncelle(merkezler: ArrayLike<number>, yonler: ArrayLike<number>, renkler: ArrayLike<number>, adet: number, kalinlik?: number): void;
}

/** Yukarı (+y) bakan, boyu 1, yarıçapı 1 olan birim ok: gövde + uç. Örnekler bunu ölçekleyip döndürür. */
function birimOk(): THREE.BufferGeometry {
  const govde = new THREE.CylinderGeometry(1, 1, 0.7, 8, 1, true).translate(0, 0.35, 0);
  const uc = new THREE.ConeGeometry(2.8, 0.3, 10).translate(0, 0.85, 0);
  return mergeGeometries([govde.toNonIndexed(), uc.toNonIndexed()])!;
}

export function okIzgarasi(enCok: number): OkIzgarasi {
  const nesne = new THREE.InstancedMesh(birimOk(), new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.12 }), enCok);
  nesne.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  nesne.count = 0;
  nesne.frustumCulled = false;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const y = new THREE.Vector3(0, 1, 0);
  const d = new THREE.Vector3();
  const p = new THREE.Vector3();
  const o = new THREE.Vector3();
  const c = new THREE.Color();
  return {
    nesne,
    guncelle(merkezler, yonler, renkler, adet, kalinlik = 0.016) {
      let n = 0;
      for (let i = 0; i < Math.min(adet, enCok); i++) {
        d.set(yonler[3 * i], yonler[3 * i + 1], yonler[3 * i + 2]);
        const boy = d.length();
        if (!(boy > 1e-6)) continue;
        d.divideScalar(boy);
        q.setFromUnitVectors(y, d);
        // Kısa oklar ince olsun (uç gövdeden büyük görünmesin)
        const k = kalinlik * Math.min(1, boy / 0.35);
        p.set(merkezler[3 * i], merkezler[3 * i + 1], merkezler[3 * i + 2]).addScaledVector(d, -boy / 2);
        m.compose(p, q, o.set(k, boy, k));
        nesne.setMatrixAt(n, m);
        nesne.setColorAt(n, c.setRGB(renkler[3 * i], renkler[3 * i + 1], renkler[3 * i + 2]));
        n++;
      }
      nesne.count = n;
      nesne.instanceMatrix.needsUpdate = true;
      if (nesne.instanceColor) nesne.instanceColor.needsUpdate = true;
    },
  };
}

// ---------- Çizgi parçaları ----------

/** [x1, y1, z1, x2, y2, z2, ...] parçaları tek çizim çağrısıyla. */
export function cizgiParcalari(konum: ArrayLike<number>, renk: Renk, opaklik = 1): THREE.LineSegments {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(Array.from(konum), 3));
  return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: renk, transparent: true, opacity: opaklik }));
}

// ---------- Dokulu düzlem (renk haritası) ----------

export interface DokuluDuzlem {
  /** 1×1 kare (xy düzleminde, merkez 0); yerini ve yönünü çağıran ayarlar. */
  nesne: THREE.Mesh;
  /** n×n RGBA piksel (satır satır, alttan üste). */
  guncelle(rgba: Uint8Array): void;
}

export function dokuluDuzlem(n: number, opaklik = 0.8): DokuluDuzlem {
  const veri = new Uint8Array(4 * n * n);
  const doku = new THREE.DataTexture(veri, n, n, THREE.RGBAFormat);
  doku.magFilter = THREE.LinearFilter;
  doku.minFilter = THREE.LinearFilter;
  doku.colorSpace = THREE.SRGBColorSpace;
  doku.needsUpdate = true;
  const nesne = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: doku, transparent: true, opacity: opaklik, side: THREE.DoubleSide, depthWrite: false }),
  );
  return {
    nesne,
    guncelle(rgba) {
      veri.set(rgba);
      doku.needsUpdate = true;
    },
  };
}

// ---------- Üçgen yüzey ----------

/** Üçgen listesinden (9 sayı/üçgen) pürüzsüz gölgeli yarı saydam yüzey. */
export function ucgenYuzey(konum: Float32Array, renk: Renk, opaklik = 0.45): THREE.Mesh {
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(konum, 3));
  g = mergeVertices(g, 1e-4);
  g.computeVertexNormals();
  return new THREE.Mesh(
    g,
    new THREE.MeshLambertMaterial({ color: renk, emissive: renk, emissiveIntensity: 0.15, transparent: true, opacity: opaklik, side: THREE.DoubleSide, depthWrite: false }),
  );
}

// ---------- Parçacık izleri ----------

export interface Parcaciklar {
  nesne: THREE.LineSegments;
  /** Her parçacık iki köşe (baş ve kuyruk): 6 sayı konum, 6 sayı renk. Değiştirdikten sonra yenile(). */
  konum: Float32Array;
  renk: Float32Array;
  yenile(adet: number): void;
}

export function parcaciklar(enCok: number): Parcaciklar {
  const konum = new Float32Array(6 * enCok);
  const renk = new Float32Array(6 * enCok);
  const g = new THREE.BufferGeometry();
  const ka = new THREE.BufferAttribute(konum, 3).setUsage(THREE.DynamicDrawUsage);
  const ra = new THREE.BufferAttribute(renk, 3).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', ka);
  g.setAttribute('color', ra);
  g.setDrawRange(0, 0);
  const nesne = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false }));
  nesne.frustumCulled = false;
  return {
    nesne,
    konum,
    renk,
    yenile(adet) {
      g.setDrawRange(0, 2 * adet);
      ka.needsUpdate = true;
      ra.needsUpdate = true;
    },
  };
}

// ---------- Çark ----------

export interface Cark {
  /** Dış grup: konum ve eksen yönü (yerel z ekseni = dönme ekseni). */
  nesne: THREE.Group;
  /** İç grup: eksen etrafında döner. */
  donen: THREE.Group;
  /** Ekseni yönüne (birim vektör) çevirir. */
  eksen(yon: THREE.Vector3): void;
}

/** Küçük kanatlı çark: halka + dört kanat + mil. Akışkanda serbestçe dönen bir çarkı temsil eder. */
export function cark(yaricap: number, renk: Renk, milRenk: Renk = renk): Cark {
  const nesne = new THREE.Group();
  const donen = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color: renk, emissive: renk, emissiveIntensity: 0.3, transparent: true });
  donen.add(new THREE.Mesh(new THREE.TorusGeometry(yaricap, yaricap * 0.07, 6, 28), mat));
  for (let i = 0; i < 4; i++) {
    const kanat = new THREE.Mesh(new THREE.BoxGeometry(yaricap * 0.95, yaricap * 0.1, yaricap * 0.5), mat);
    kanat.position.set(Math.cos((i * Math.PI) / 2) * yaricap * 0.5, Math.sin((i * Math.PI) / 2) * yaricap * 0.5, 0);
    kanat.rotation.z = (i * Math.PI) / 2;
    donen.add(kanat);
  }
  // Bir kanat farklı renkte: dönüşü gözle takip etmek kolay olsun
  const isaret = new THREE.Mesh(new THREE.SphereGeometry(yaricap * 0.13, 8, 6), new THREE.MeshLambertMaterial({ color: milRenk, emissive: milRenk, emissiveIntensity: 0.5, transparent: true }));
  isaret.position.set(yaricap, 0, 0);
  donen.add(isaret);
  const mil = new THREE.Mesh(
    new THREE.CylinderGeometry(yaricap * 0.05, yaricap * 0.05, yaricap * 1.6, 6).rotateX(Math.PI / 2),
    new THREE.MeshLambertMaterial({ color: milRenk, emissive: milRenk, emissiveIntensity: 0.4, transparent: true }),
  );
  nesne.add(donen, mil);
  const z = new THREE.Vector3(0, 0, 1);
  return {
    nesne,
    donen,
    eksen(yon) {
      nesne.quaternion.setFromUnitVectors(z, yon);
    },
  };
}
