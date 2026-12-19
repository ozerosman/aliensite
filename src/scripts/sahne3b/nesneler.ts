// 3B sahne yapı taşları: eksen, ızgara, ok, açı yayı, eğri, yarı saydam kutu, KaTeX etiketi.
// Hepsi THREE.Object3D döndürür; sahne.add(...) ile eklenir, sahne.gorunurluk(...) ile soldurulur.
// Koordinatlar fizik geleneğinde: z yukarı.
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import katex from 'katex';
import { SABIT_RENKLER } from '../gorsel/renkler';

export type Nokta = [number, number, number] | THREE.Vector3;
const v = (p: Nokta) => (p instanceof THREE.Vector3 ? p.clone() : new THREE.Vector3(...p));
type Renk = THREE.ColorRepresentation;

/** Eksen renkleri renk sözlüğünden: x mercan, y yeşil, z mavi (matris sütunları da aynı renkte). */
export const EKSEN_RENK = { x: SABIT_RENKLER.x, y: SABIT_RENKLER.y, z: SABIT_RENKLER.z };

// ---------- Etiket ----------

/**
 * KaTeX etiketi: 3B'de bir noktaya yapışan, her zaman ekrana dönük yazı.
 * metin: LaTeX ('r\\sin\\theta'). Düz yazı için duz: true.
 */
export function etiket(metin: string, konum: Nokta, { renk = 'currentColor', duz = false, boyut = 1 } = {}): CSS2DObject {
  const el = document.createElement('div');
  el.className = 'sahne3b-etiket';
  el.style.color = String(renk);
  el.style.fontSize = `${boyut}em`;
  el.innerHTML = duz ? '' : katex.renderToString(metin, { throwOnError: false });
  if (duz) el.textContent = metin;
  const o = new CSS2DObject(el);
  o.position.copy(v(konum));
  return o;
}

// ---------- Çizgiler ----------

/** İnce çizgi (1 piksel), noktalar arasından. kesikli: true ise kesik kesik. */
export function cizgi(noktalar: Nokta[], renk: Renk, { kesikli = false, opaklik = 1 } = {}): THREE.Line {
  const g = new THREE.BufferGeometry().setFromPoints(noktalar.map(v));
  const m = kesikli
    ? new THREE.LineDashedMaterial({ color: renk, dashSize: 0.12, gapSize: 0.08, transparent: true, opacity: opaklik })
    : new THREE.LineBasicMaterial({ color: renk, transparent: true, opacity: opaklik });
  const l = new THREE.Line(g, m);
  if (kesikli) l.computeLineDistances();
  return l;
}

/** Kalın çizgi: eğri boyunca tüp. Önemli kenarları vurgulamak için. */
export function tup(noktalar: Nokta[], renk: Renk, kalinlik = 0.025): THREE.Mesh {
  const egri = new THREE.CatmullRomCurve3(noktalar.map(v), false, 'centripetal');
  const g = new THREE.TubeGeometry(egri, Math.max(8, noktalar.length * 4), kalinlik, 10, false);
  return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: renk, emissive: renk, emissiveIntensity: 0.35 }));
}

/** Nokta: küçük küre. */
export function nokta(konum: Nokta, renk: Renk, yaricap = 0.06): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(yaricap, 20, 14),
    new THREE.MeshLambertMaterial({ color: renk, emissive: renk, emissiveIntensity: 0.4 }),
  );
  m.position.copy(v(konum));
  return m;
}

/** Ok: baslangic noktasından vektor kadar. Gövde silindir, uç koni. Varsayılan ölçüler sitenin tek ok stili (stil.ts → STIL.ok). */
export function ok(baslangic: Nokta, vektor: Nokta, renk: Renk, { kalinlik = 0.02, uc = 0.17 } = {}): THREE.Group {
  const b = v(baslangic);
  const d = v(vektor);
  const boy = d.length();
  const grup = new THREE.Group();
  if (boy < 1e-9) return grup;
  const mat = new THREE.MeshLambertMaterial({ color: renk, emissive: renk, emissiveIntensity: 0.35 });
  const ucBoy = Math.min(uc, boy * 0.4);
  const govde = new THREE.Mesh(new THREE.CylinderGeometry(kalinlik, kalinlik, boy - ucBoy, 12), mat);
  govde.position.y = (boy - ucBoy) / 2;
  const koni = new THREE.Mesh(new THREE.ConeGeometry(kalinlik * 3, ucBoy, 16), mat);
  koni.position.y = boy - ucBoy / 2;
  grup.add(govde, koni);
  // Silindir y ekseni boyunca durur; y'yi vektörün yönüne çevir.
  grup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  grup.position.copy(b);
  return grup;
}

// ---------- Eksen ve ızgara ----------

/** x, y, z eksenleri (oklu) ve uçlarında etiketleri. */
export function eksenler(uzunluk = 3, { etiketler = ['x', 'y', 'z'], eksi = 0.6 } = {}): THREE.Group {
  const g = new THREE.Group();
  const yonler: [Nokta, string, string][] = [
    [[1, 0, 0], EKSEN_RENK.x, etiketler[0]],
    [[0, 1, 0], EKSEN_RENK.y, etiketler[1]],
    [[0, 0, 1], EKSEN_RENK.z, etiketler[2]],
  ];
  for (const [y, renk, ad] of yonler) {
    const d = v(y);
    g.add(cizgi([d.clone().multiplyScalar(-eksi), new THREE.Vector3()], renk, { opaklik: 0.45 }));
    g.add(ok([0, 0, 0], d.clone().multiplyScalar(uzunluk), renk, { kalinlik: 0.012, uc: 0.14 }));
    g.add(etiket(ad, d.clone().multiplyScalar(uzunluk + 0.25), { renk }));
  }
  return g;
}

/** xy düzleminde kare ızgara (z = 0). */
export function izgara(boyut = 6, aralik = 1, renk: Renk = '#8e9bb8', opaklik = 0.18): THREE.LineSegments {
  const n = Math.round(boyut / aralik);
  const yari = (n * aralik) / 2;
  const noktalar: THREE.Vector3[] = [];
  for (let i = 0; i <= n; i++) {
    const t = -yari + i * aralik;
    noktalar.push(new THREE.Vector3(t, -yari, 0), new THREE.Vector3(t, yari, 0));
    noktalar.push(new THREE.Vector3(-yari, t, 0), new THREE.Vector3(yari, t, 0));
  }
  const g = new THREE.BufferGeometry().setFromPoints(noktalar);
  return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: renk, transparent: true, opacity: opaklik }));
}

// ---------- Yay ve daire ----------

/**
 * Açı yayı: merkezde, u yönünden v yönüne doğru `aci` radyanlık yay (u ve v'nin düzleminde).
 * dolu: true ise yayın içi yarı saydam dilim olarak boyanır. Açının nereden ölçüldüğünü göstermek için.
 */
export function yay(
  merkez: Nokta,
  u: Nokta,
  w: Nokta,
  aci: number,
  yaricap: number,
  renk: Renk,
  { dolu = false, kalin = true } = {},
): THREE.Group {
  const m = v(merkez);
  const e1 = v(u).normalize();
  // w'nin u'ya dik bileşeni: yayın düzlemindeki ikinci eksen
  const e2 = v(w).sub(e1.clone().multiplyScalar(v(w).dot(e1))).normalize();
  const n = Math.max(8, Math.ceil(aci * 24));
  const noktalar: THREE.Vector3[] = [];
  for (let i = 0; i <= n; i++) {
    const t = (aci * i) / n;
    noktalar.push(m.clone().add(e1.clone().multiplyScalar(Math.cos(t) * yaricap)).add(e2.clone().multiplyScalar(Math.sin(t) * yaricap)));
  }
  const g = new THREE.Group();
  g.add(kalin ? tup(noktalar, renk, 0.015) : cizgi(noktalar, renk));
  if (dolu) {
    const sekil = new THREE.BufferGeometry().setFromPoints([m, ...noktalar]);
    const idx: number[] = [];
    for (let i = 1; i <= n; i++) idx.push(0, i, i + 1);
    sekil.setIndex(idx);
    g.add(new THREE.Mesh(sekil, new THREE.MeshBasicMaterial({ color: renk, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false })));
  }
  return g;
}

/** Daire: merkez, normal yönü ve yarıçapla (ince çizgi ya da kesikli). */
export function daire(merkez: Nokta, normal: Nokta, yaricap: number, renk: Renk, { kesikli = false, opaklik = 1 } = {}): THREE.Line {
  const nn = v(normal).normalize();
  const yardim = Math.abs(nn.z) < 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
  const e1 = new THREE.Vector3().crossVectors(yardim, nn).normalize();
  const e2 = new THREE.Vector3().crossVectors(nn, e1);
  const m = v(merkez);
  const noktalar = Array.from({ length: 129 }, (_, i) => {
    const t = (2 * Math.PI * i) / 128;
    return m.clone().add(e1.clone().multiplyScalar(Math.cos(t) * yaricap)).add(e2.clone().multiplyScalar(Math.sin(t) * yaricap));
  });
  return cizgi(noktalar, renk, { kesikli, opaklik });
}

// ---------- Kutular ----------

/** Eksenlere paralel yarı saydam kutu, köşe çizgileriyle. */
export function kutu(merkez: Nokta, boyut: Nokta, renk: Renk, opaklik = 0.3): THREE.Group {
  const b = v(boyut);
  return egriKutu((a, c, d) => v(merkez).add(new THREE.Vector3((a - 0.5) * b.x, (c - 0.5) * b.y, (d - 0.5) * b.z)), renk, { opaklik, bolum: 1 });
}

/**
 * Eğri kutu: birim küpü bir fonksiyonla eğip büker. f(a, b, c) → 3B nokta, a, b, c ∈ [0, 1].
 * Küresel hacim elemanı gibi kenarları yay olan "kutular" için: f, (r, θ, φ) aralığını uzaya taşır.
 * Yüzeyler yarı saydam, 12 kenar çizgiyle.
 */
export function egriKutu(
  f: (a: number, b: number, c: number) => THREE.Vector3,
  renk: Renk,
  { opaklik = 0.3, bolum = 12, kenar = true } = {},
): THREE.Group {
  const g = new THREE.Group();
  const konum: number[] = [];
  const idx: number[] = [];
  // Altı yüz: her yüz (bolum+1)² noktalık ızgara
  const yuzler: ((s: number, t: number) => [number, number, number])[] = [
    (s, t) => [0, s, t], (s, t) => [1, t, s],
    (s, t) => [t, 0, s], (s, t) => [s, 1, t],
    (s, t) => [s, t, 0], (s, t) => [t, s, 1],
  ];
  for (const yuz of yuzler) {
    const bas = konum.length / 3;
    for (let i = 0; i <= bolum; i++)
      for (let j = 0; j <= bolum; j++) {
        const p = f(...yuz(i / bolum, j / bolum));
        konum.push(p.x, p.y, p.z);
      }
    for (let i = 0; i < bolum; i++)
      for (let j = 0; j < bolum; j++) {
        const a = bas + i * (bolum + 1) + j;
        idx.push(a, a + bolum + 1, a + 1, a + 1, a + bolum + 1, a + bolum + 2);
      }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(konum, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  g.add(
    new THREE.Mesh(
      geo,
      new THREE.MeshLambertMaterial({ color: renk, transparent: true, opacity: opaklik, side: THREE.DoubleSide, depthWrite: false }),
    ),
  );
  if (kenar) {
    // 12 kenar: üç eksenden birinin boyunca, diğer ikisi 0 ya da 1
    const k = 24;
    for (const ekseni of [0, 1, 2])
      for (const p of [0, 1])
        for (const q of [0, 1]) {
          const noktalar = Array.from({ length: k + 1 }, (_, i) => {
            const t = i / k;
            const xyz: [number, number, number] = ekseni === 0 ? [t, p, q] : ekseni === 1 ? [p, t, q] : [p, q, t];
            return f(...xyz);
          });
          g.add(cizgi(noktalar, renk, { opaklik: 0.9 }));
        }
  }
  return g;
}

/** Küreden kartezyene (fizik geleneği): θ z ekseninden, φ x ekseninden xy düzleminde. */
export function kureselNokta(r: number, theta: number, phi: number): THREE.Vector3 {
  return new THREE.Vector3(r * Math.sin(theta) * Math.cos(phi), r * Math.sin(theta) * Math.sin(phi), r * Math.cos(theta));
}

/** Silindirikten kartezyene: s eksene uzaklık, φ açı, z yükseklik. */
export const silindirikNokta = (s: number, phi: number, z: number) => new THREE.Vector3(s * Math.cos(phi), s * Math.sin(phi), z);

// ---------- Yüzeyler (sabit koordinat yüzeyleri) ----------

/** Parametrik yüzey: f(u, v) → nokta, u ve v ∈ [0, 1]. Yarı saydam, iki yüzlü. */
export function yuzey(
  f: (u: number, v: number) => THREE.Vector3,
  renk: Renk,
  { opaklik = 0.16, bolumU = 48, bolumV = 24, tel = false } = {},
): THREE.Mesh {
  const konum: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= bolumU; i++)
    for (let j = 0; j <= bolumV; j++) {
      const p = f(i / bolumU, j / bolumV);
      konum.push(p.x, p.y, p.z);
    }
  for (let i = 0; i < bolumU; i++)
    for (let j = 0; j < bolumV; j++) {
      const a = i * (bolumV + 1) + j;
      idx.push(a, a + bolumV + 1, a + 1, a + 1, a + bolumV + 1, a + bolumV + 2);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(konum, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return new THREE.Mesh(
    geo,
    new THREE.MeshLambertMaterial({ color: renk, transparent: true, opacity: opaklik, side: THREE.DoubleSide, depthWrite: false, wireframe: tel }),
  );
}

/** Merkezde r yarıçaplı küre (r = sabit yüzeyi). */
export const kureYuzeyi = (r: number, renk: Renk, opaklik = 0.12) =>
  yuzey((u, v) => kureselNokta(r, v * Math.PI, u * 2 * Math.PI), renk, { opaklik });

/** Tepesi merkezde, z ekseninden θ açılı koni (θ = sabit yüzeyi), r ∈ [0, boy]. */
export const koniYuzeyi = (theta: number, boy: number, renk: Renk, opaklik = 0.12) =>
  yuzey((u, v) => kureselNokta(v * boy, theta, u * 2 * Math.PI), renk, { opaklik, bolumV: 6 });

/** z ekseninden φ açısıyla çıkan yarım düzlem (φ = sabit yüzeyi): s ∈ [0, genislik], z ∈ [-yukseklik, yukseklik]. */
export const yarimDuzlem = (phi: number, genislik: number, yukseklik: number, renk: Renk, opaklik = 0.12) =>
  yuzey((u, v) => silindirikNokta(u * genislik, phi, (2 * v - 1) * yukseklik), renk, { opaklik, bolumU: 2, bolumV: 2 });

/** z ekseni etrafında s yarıçaplı silindir (s = sabit yüzeyi), z ∈ [-yukseklik, yukseklik]. */
export const silindirYuzeyi = (s: number, yukseklik: number, renk: Renk, opaklik = 0.12) =>
  yuzey((u, v) => silindirikNokta(s, u * 2 * Math.PI, (2 * v - 1) * yukseklik), renk, { opaklik, bolumV: 2 });

/** Yatay düzlem z = sabit (kare, kenar 2·yari). */
export const yatayDuzlem = (z: number, yari: number, renk: Renk, opaklik = 0.1) =>
  yuzey((u, v) => new THREE.Vector3((2 * u - 1) * yari, (2 * v - 1) * yari, z), renk, { opaklik, bolumU: 1, bolumV: 1 });
