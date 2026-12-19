// 3B STİL (v0.11 · Görsel dil). Bütün 3B araçlar ve anlatılar aynı görünsün diye ortak yapı taşları:
//   - camCisim: yarı saydam dolgu + ince parlak kenar (determinant videosundaki paralelyüz)
//   - yukseklikYuzeyi: yüksekliğe göre renkli yüzey + üstünde ince tel kafes (Geometry of Mathematics)
//   - pusulaHalkasi: nesnenin çevresinde açı işaretli halka (4rchive.md)
//   - inceIzgara: çok soluk zemin ızgarası
//   - STIL: ok kalınlığı, opaklıklar gibi ölçüler; araçlar kendi sayılarını yazmaz, buradan alır
// Renkler renk sözlüğünden gelir (src/scripts/gorsel/renkler.ts).
import * as THREE from 'three';
import { olcekRengi } from '../gorsel/renkler';
import { etiket } from './nesneler';

type Renk = THREE.ColorRepresentation;

export const STIL = {
  /** Yarı saydam dolguların opaklığı */
  dolgu: 0.2,
  /** Parlak kenarların opaklığı */
  kenar: 0.95,
  /** Zemin ızgarası */
  izgara: 0.1,
  /** Tel kafesin yüzey üstündeki opaklığı */
  tel: 0.55,
  /** Tek ok stili: gövde kalınlığı ve uç boyu (sahne birimi) */
  ok: { kalinlik: 0.02, uc: 0.17 },
  /** Durum değişikliği geçiş süresi (s) */
  gecis: 0.8,
} as const;

/** Bir geometriyi yarı saydam dolgu ve parlak kenarla çizer. Dönen grubun ilk çocuğu dolgu, ikincisi kenar. */
export function camCisim(geo: THREE.BufferGeometry, renk: Renk, { dolgu = STIL.dolgu, kenar = STIL.kenar, kenarRenk }: { dolgu?: number; kenar?: number; kenarRenk?: Renk } = {}): THREE.Group {
  const g = new THREE.Group();
  const govde = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({
      color: renk,
      emissive: renk,
      emissiveIntensity: 0.25,
      roughness: 0.55,
      metalness: 0.05,
      transparent: true,
      opacity: dolgu,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const kenarlar = new THREE.LineSegments(
    new THREE.EdgesGeometry(geo, 20),
    new THREE.LineBasicMaterial({ color: kenarRenk ?? renk, transparent: true, opacity: kenar }),
  );
  g.add(govde, kenarlar);
  return g;
}

/** camCisim'in geometrisini yeniden kurar (ör. paralelyüzün köşeleri değişince). */
export function camGuncelle(cisim: THREE.Group, geo: THREE.BufferGeometry): void {
  const [govde, kenar] = cisim.children as [THREE.Mesh, THREE.LineSegments];
  govde.geometry.dispose();
  govde.geometry = geo;
  kenar.geometry.dispose();
  kenar.geometry = new THREE.EdgesGeometry(geo, 20);
}

/** Üç kenar vektörüyle (sütunlar) başlangıçtan kurulan paralelyüzün geometrisi. */
export function paralelyuzGeo(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, merkez = new THREE.Vector3()): THREE.BufferGeometry {
  const k = [0, 1].flatMap((i) => [0, 1].flatMap((j) => [0, 1].map((l) => merkez.clone().addScaledVector(a, i).addScaledVector(b, j).addScaledVector(c, l))));
  // köşe sırası: (i,j,l) → 4i + 2j + l
  const yuzler = [
    [0, 1, 3, 2], [4, 6, 7, 5], // i = 0, 1
    [0, 4, 5, 1], [2, 3, 7, 6], // j = 0, 1
    [0, 2, 6, 4], [1, 5, 7, 3], // l = 0, 1
  ];
  const konum: number[] = [];
  for (const [p, q, r, s] of yuzler) for (const i of [p, q, r, p, r, s]) konum.push(k[i].x, k[i].y, k[i].z);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(konum, 3));
  geo.computeVertexNormals();
  return geo;
}

export interface YukseklikYuzeyi {
  nesne: THREE.Group;
  /** Yeni fonksiyonla yeniden hesaplar (aynı ızgara). */
  guncelle(f: (x: number, y: number) => number): void;
}

/**
 * z = f(x, y) yüzeyi: tepe noktaları yüksekliğe göre duraklar ölçeğinde boyanır, üstünde ince tel kafes.
 * duraklar: düşükten yükseğe renkler (ör. [vurgu2, vurgu, ana, '#fff4d0']).
 */
export function yukseklikYuzeyi(
  f: (x: number, y: number) => number,
  [x0, x1]: [number, number],
  [y0, y1]: [number, number],
  duraklar: string[],
  { n = 64, telAralik = 4, dolgu = 0.82 } = {},
): YukseklikYuzeyi {
  const N = n + 1;
  const geo = new THREE.BufferGeometry();
  const konum = new Float32Array(N * N * 3);
  const renk = new Float32Array(N * N * 3);
  const idx: number[] = [];
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const a = i * N + j;
      idx.push(a, a + N, a + 1, a + 1, a + N, a + N + 1);
    }
  geo.setIndex(idx);
  geo.setAttribute('position', new THREE.BufferAttribute(konum, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(renk, 3));
  const govde = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0, transparent: true, opacity: dolgu, side: THREE.DoubleSide }),
  );
  const tel = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: STIL.tel * 0.5 }));
  const nesne = new THREE.Group();
  nesne.add(govde, tel);
  const c = new THREE.Color();

  function guncelle(fn: (x: number, y: number) => number) {
    let zmin = Infinity;
    let zmax = -Infinity;
    const z = new Float32Array(N * N);
    for (let i = 0; i < N; i++)
      for (let j = 0; j < N; j++) {
        const x = x0 + ((x1 - x0) * i) / n;
        const y = y0 + ((y1 - y0) * j) / n;
        let v = fn(x, y);
        if (!Number.isFinite(v)) v = 0;
        z[i * N + j] = v;
        if (v < zmin) zmin = v;
        if (v > zmax) zmax = v;
        konum.set([x, y, v], (i * N + j) * 3);
      }
    const ara = zmax - zmin || 1;
    for (let k = 0; k < N * N; k++) {
      c.set(olcekRengi(duraklar, (z[k] - zmin) / ara));
      renk.set([c.r, c.g, c.b], k * 3);
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    // Tel kafes: her telAralik'ta bir x ve y çizgisi, yüzeyin hemen üstünde
    const t: number[] = [];
    const p = (i: number, j: number) => [konum[(i * N + j) * 3], konum[(i * N + j) * 3 + 1], konum[(i * N + j) * 3 + 2] + 0.002];
    for (let i = 0; i < N; i += telAralik) for (let j = 0; j < n; j++) t.push(...p(i, j), ...p(i, j + 1));
    for (let j = 0; j < N; j += telAralik) for (let i = 0; i < n; i++) t.push(...p(i, j), ...p(i + 1, j));
    tel.geometry.dispose();
    tel.geometry = new THREE.BufferGeometry();
    tel.geometry.setAttribute('position', new THREE.Float32BufferAttribute(t, 3));
  }
  guncelle(f);
  return { nesne, guncelle };
}

/**
 * Pusula halkası: nesnenin çevresinde, z = yukseklik düzleminde açı işaretli halka.
 * Her 7.5°'de kısa, her 45°'de uzun işaret; 0° 90° 180° 270° yazılı.
 */
export function pusulaHalkasi(yaricap: number, renk: Renk, { yukseklik = 0, yazili = true, opaklik = 0.4 } = {}): THREE.Group {
  const g = new THREE.Group();
  const nokta: number[] = [];
  const N = 128;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const b = ((i + 1) / N) * Math.PI * 2;
    nokta.push(yaricap * Math.cos(a), yaricap * Math.sin(a), yukseklik, yaricap * Math.cos(b), yaricap * Math.sin(b), yukseklik);
  }
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const uzun = i % 6 === 0;
    const r2 = yaricap * (uzun ? 1.07 : 1.035);
    nokta.push(yaricap * Math.cos(a), yaricap * Math.sin(a), yukseklik, r2 * Math.cos(a), r2 * Math.sin(a), yukseklik);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(nokta, 3));
  g.add(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: renk, transparent: true, opacity: opaklik })));
  if (yazili)
    for (const d of [0, 90, 180, 270]) {
      const a = (d * Math.PI) / 180;
      const e = etiket(`${d}°`, [yaricap * 1.16 * Math.cos(a), yaricap * 1.16 * Math.sin(a), yukseklik], { duz: true, boyut: 0.75 });
      e.element.classList.add('pusula-yazi');
      g.add(e);
    }
  return g;
}

/** Çok soluk kare ızgara (z = 0). Araç zemini. */
export function inceIzgara(boyut = 8, aralik = 0.5, renk: Renk = '#aaa0ff'): THREE.LineSegments {
  const n = Math.round(boyut / aralik);
  const yari = (n * aralik) / 2;
  const p: number[] = [];
  for (let i = 0; i <= n; i++) {
    const t = -yari + i * aralik;
    p.push(t, -yari, 0, t, yari, 0, -yari, t, 0, yari, t, 0);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  return new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: renk, transparent: true, opacity: STIL.izgara }));
}

/** Nesnenin bütün malzemelerinde opaklığı bir katsayıyla çarpar (parlatma/söndürme için). */
export function parlaklik(nesne: THREE.Object3D, kat: number): void {
  nesne.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.Material & { opacity?: number; userData: { asil?: number } };
    if (!m || Array.isArray(m) || m.opacity === undefined) return;
    if (m.userData.asil === undefined) m.userData.asil = m.opacity;
    m.transparent = true;
    m.opacity = Math.min(1, m.userData.asil * kat);
  });
}
