// KURAN · ŞEHİR YÜRÜYÜŞÜ · HURMA BAHÇELERİ (v0.31.1). Duvar, patika, ağaç, zerp (deveyle su çekme), havuz, kanal, adsız işçiler.
// Sınır: işçiler adsızdır ve "temsilî" etiketlidir; Hz. Peygamber, ailesi, sahabe ve siyerde adı geçen kimse çizilmez.
// Her hareketin fiziksel karşılığı vardır: rüzgârda sallanan ağaç, ip uzunluğu sabit zerp, havuzdan akan su.
// Performans: ağaçlar InstancedMesh; yakın ağaç ayrıntılı (gölge atar, sallanır), uzak ağaç sade; sahne görünmüyorsa kare() çağrılmaz.
import * as THREE from 'three';
import type { BahceProfil, Sezon } from './katman.ts';
import { agaclariDagit, bahceleriDagit, havuzAdimi, sezonBul, yerelDunya, zerpDurumu, ZERP, type BahceYeri, type Palmiye } from './bahce-plan.ts';
import type { Engel } from './yurume.ts';
import type { Zemin } from './zemin.ts';

const kps = (x: number, y: number, h: number) => new THREE.Vector3(x, h, -y);

// ——— Mevsimin görünüşü: kimlik → meyve rengi, meyve boyu, işçi etkinlikleri. Ay ve yazılar veriden (sezonlar) gelir. ———
type Etkinlik = 'tirman' | 'bak' | 'tasi' | 'serme' | 'dinlen';
interface Gorunum {
  meyve: number;
  olcek: number;
  /** ay içinde renk geçişi: ikinci renk ve geçiş (aylar dizisinde sıraya göre) */
  meyve2?: number;
  yatak: number;
  etkinlik: [Etkinlik, Etkinlik, Etkinlik, Etkinlik];
}
const GORUNUM: Record<string, Gorunum> = {
  tozlasma: { meyve: 0xe6dcae, olcek: 0.45, yatak: 0x5f7f37, etkinlik: ['tirman', 'tirman', 'bak', 'dinlen'] },
  ham: { meyve: 0x72993d, olcek: 0.75, yatak: 0x77903a, etkinlik: ['bak', 'bak', 'dinlen', 'dinlen'] },
  olgunlasma: { meyve: 0xd8a521, meyve2: 0xa93a1c, olcek: 1, yatak: 0x7d8a50, etkinlik: ['bak', 'tirman', 'dinlen', 'bak'] },
  hasat: { meyve: 0x5a3416, olcek: 0.9, yatak: 0xa28d4a, etkinlik: ['tirman', 'tirman', 'tasi', 'serme'] },
  bakim: { meyve: 0x5a3416, olcek: 0, yatak: 0x6c7a3a, etkinlik: ['tirman', 'bak', 'dinlen', 'bak'] },
};
const GORUNUM_OZ: Gorunum = { meyve: 0x72993d, olcek: 0.6, yatak: 0x77903a, etkinlik: ['bak', 'bak', 'dinlen', 'dinlen'] };

// ——— Basit düz gölgeli ağ kurucu (ayrı geometri birleştirme gerekmez) ———
class Ag {
  p: number[] = [];
  n: number[] = [];
  c: number[] = [];
  k: number[] = [];
  tri(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, renk: THREE.Color, parca: number) {
    const nn = new THREE.Vector3().subVectors(c, a).cross(new THREE.Vector3().subVectors(b, a)).normalize();
    for (const q of [a, b, c]) {
      this.p.push(q.x, q.y, q.z);
      this.n.push(nn.x, nn.y, nn.z);
      this.c.push(renk.r, renk.g, renk.b);
      this.k.push(parca);
    }
  }
  quad(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, renk: THREE.Color, parca: number) {
    this.tri(a, b, c, renk, parca);
    this.tri(a, c, d, renk, parca);
  }
  geo(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('parca', new THREE.Float32BufferAttribute(this.k, 1));
    return g;
  }
}
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** Bahçenin yerel (du, dv) yön vektörü → sahnede (x, z) yönü */
const sahneYonu = (b: BahceYeri, du: number, dv: number): [number, number] => {
  const wx = du * Math.cos(b.aci) + dv * Math.sin(b.aci);
  const wy = -du * Math.sin(b.aci) + dv * Math.cos(b.aci);
  return [wx, -wy];
};

/** Gövde: ağır ağaç yüksekliği 9 m. Parça kodu: 0 gövde, 1 kuru dal tabanı, 2 yaprak (dal), 3 meyve salkımı. */
const HURMA_BOY = 9;
function agacGeometrisi(yakin: boolean): THREE.BufferGeometry {
  const ag = new Ag();
  const gv = new THREE.Color(0x6b5238);
  const gvK = new THREE.Color(0x624b33);
  const tabanK = new THREE.Color(0x5f4b33);
  const yesil = [new THREE.Color(0x66794a), new THREE.Color(0x74875a), new THREE.Color(0x5a6c42)];
  const seg = yakin ? 6 : 4;
  const kat = yakin ? 5 : 2;
  // gövde: hafif konik, halkalı (kesik dal izleri) — her katın yarıçapı biraz oynar
  for (let j = 0; j < kat; j++) {
    const y0 = (j / kat) * 6.8;
    const y1 = ((j + 1) / kat) * 6.8;
    const r0 = 0.3 - 0.1 * (j / kat);
    const r1 = 0.3 - 0.1 * ((j + 1) / kat);
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2;
      const a1 = ((i + 1) / seg) * Math.PI * 2;
      ag.quad(V(Math.cos(a0) * r0, y0, Math.sin(a0) * r0), V(Math.cos(a1) * r0, y0, Math.sin(a1) * r0), V(Math.cos(a1) * r1, y1, Math.sin(a1) * r1), V(Math.cos(a0) * r1, y1, Math.sin(a0) * r1), j % 2 ? gv : gvK, 0);
    }
  }
  // kuru dal tabanlarının oluşturduğu etek (tepeye yakın, daha kalın)
  const e0 = 6.8;
  const e1 = 8.5;
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI * 2;
    const a1 = ((i + 1) / seg) * Math.PI * 2;
    ag.quad(V(Math.cos(a0) * 0.2, e0, Math.sin(a0) * 0.2), V(Math.cos(a1) * 0.2, e0, Math.sin(a1) * 0.2), V(Math.cos(a1) * 0.46, e1, Math.sin(a1) * 0.46), V(Math.cos(a0) * 0.46, e1, Math.sin(a0) * 0.46), tabanK, 1);
  }
  // yapraklar (dallar): yayılan, uca doğru sarkan kavisli şerit
  const dal = yakin ? 13 : 7;
  const parca = yakin ? 5 : 2;
  for (let d = 0; d < dal; d++) {
    const th = (d / dal) * Math.PI * 2 + (d % 2) * 0.2;
    const yuk0 = 0.7 + (d % 3) * 0.28; // çıkış açısı
    const L = 4 + (d % 4) * 0.35;
    const rn = yesil[d % 3];
    let onceki: [THREE.Vector3, THREE.Vector3] | null = null;
    for (let s = 0; s <= parca; s++) {
      const t = s / parca;
      const dis = L * t * Math.cos(yuk0 * (1 - 0.55 * t));
      const yy = 8.7 + L * (t * Math.sin(yuk0) - 0.95 * t * t);
      const w = 0.62 * Math.pow(1 - t, 0.55) + 0.04;
      const cx = Math.cos(th) * dis;
      const cz = Math.sin(th) * dis;
      const sx = -Math.sin(th) * w;
      const sz = Math.cos(th) * w;
      const cur: [THREE.Vector3, THREE.Vector3] = [V(cx - sx, yy, cz - sz), V(cx + sx, yy, cz + sz)];
      if (onceki) ag.quad(onceki[0], onceki[1], cur[1], cur[0], rn, 2);
      onceki = cur;
    }
  }
  // meyve salkımı: tepenin hemen altında, üç küçük sekiz yüzlü
  const meyveSay = yakin ? 4 : 1;
  const beyaz = new THREE.Color(0xffffff);
  for (let m = 0; m < meyveSay; m++) {
    const a = (m / meyveSay) * Math.PI * 2 + 0.5;
    const cx = Math.cos(a) * 0.55;
    const cz = Math.sin(a) * 0.55;
    const cy = 7.6 - (m % 2) * 0.35;
    const R = yakin ? 0.28 : 0.5;
    const t = [V(cx, cy + R, cz), V(cx + R, cy, cz), V(cx, cy, cz + R), V(cx - R, cy, cz), V(cx, cy, cz - R), V(cx, cy - R * 1.4, cz)];
    ag.tri(t[0], t[2], t[1], beyaz, 3);
    ag.tri(t[0], t[3], t[2], beyaz, 3);
    ag.tri(t[0], t[4], t[3], beyaz, 3);
    ag.tri(t[0], t[1], t[4], beyaz, 3);
    ag.tri(t[5], t[1], t[2], beyaz, 3);
    ag.tri(t[5], t[2], t[3], beyaz, 3);
    ag.tri(t[5], t[3], t[4], beyaz, 3);
    ag.tri(t[5], t[4], t[1], beyaz, 3);
  }
  return ag.geo();
}

/** Basit katı parçaları tek geometride birleştirir (konum, normal, renk). */
function parcaBirlestir(parcalar: [THREE.BufferGeometry, number][]): THREE.BufferGeometry {
  const pos: number[] = [], nrm: number[] = [], col: number[] = [];
  for (const [g0, renk] of parcalar) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    const r = new THREE.Color(renk);
    pos.push(...(g.getAttribute('position').array as Float32Array));
    nrm.push(...(g.getAttribute('normal').array as Float32Array));
    for (let i = 0; i < g.getAttribute('position').count; i++) col.push(r.r, r.g, r.b);
    if (g !== g0) g.dispose();
    g0.dispose();
  }
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  o.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  o.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return o;
}
const kure = (x: number, y: number, z: number, ex: number, ey: number, ez: number) => new THREE.SphereGeometry(1, 8, 5).scale(ex, ey, ez).translate(x, y, z);
/** a noktasından b noktasına uzanan, uçları farklı kalınlıkta çubuk */
function cubuk(a: [number, number, number], b: [number, number, number], ra: number, rb: number, n = 6): THREE.BufferGeometry {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), yon = B.clone().sub(A);
  const g = new THREE.CylinderGeometry(rb, ra, yon.length(), n);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), yon.clone().normalize()));
  return g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
}

function kamerGeometrisi(): THREE.BufferGeometry {
  // tek hörgüçlü deve, tek duruş (yürüyüşte yalnız konum değişir); burun +z yönünde, omuz yüksekliği ~1,9 m
  const T = 0xb08d5c, K = 0x8d6c42;
  const p: [THREE.BufferGeometry, number][] = [
    [kure(0, 1.55, 0, 0.42, 0.44, 0.92), T],
    [kure(0, 2.02, -0.08, 0.27, 0.4, 0.44), K],
    [kure(0, 1.6, 0.72, 0.31, 0.38, 0.36), T],
    [cubuk([0, 1.5, 0.92], [0, 1.68, 1.42], 0.21, 0.15), T],
    [cubuk([0, 1.64, 1.4], [0, 2.42, 1.6], 0.155, 0.11), T],
    [kure(0, 2.47, 1.72, 0.12, 0.13, 0.25), T],
    [kure(0, 2.4, 1.94, 0.085, 0.085, 0.13), K],
    [cubuk([0, 1.7, -0.88], [0, 1.05, -1.02], 0.035, 0.05, 5), K],
  ];
  for (const x of [-0.08, 0.08]) p.push([kure(x, 2.61, 1.6, 0.03, 0.065, 0.03), K]);
  for (const x of [-0.24, 0.24]) for (const [z, o] of [[0.66, 0.1], [-0.6, -0.12]]) {
    p.push([cubuk([x, 1.4, z], [x, 0.78, z + o], 0.16, 0.085), T], [cubuk([x, 0.8, z + o], [x, 0.08, z], 0.08, 0.055), T], [kure(x, 0.05, z + 0.04, 0.1, 0.06, 0.13), K]);
  }
  return parcaBirlestir(p);
}

function insanGeometrisi(): THREE.BufferGeometry {
  // adsız işçi: bol gömlek, kuşak, kollar ve sarık; yüz ayrıntısı yoktur. Beyaz yüzeyler örnek rengiyle boyanır.
  const E = 0xffffff, T = 0xb98a62, S = 0xf0e6cf;
  const etek = new THREE.LatheGeometry([[0.25, 0.22], [0.235, 0.5], [0.185, 0.92], [0.2, 1.12], [0.215, 1.28], [0.13, 1.4], [0.055, 1.44]].map(([x, y]) => new THREE.Vector2(x, y)), 9);
  return parcaBirlestir([
    [etek.scale(1, 1, 0.78), E],
    [new THREE.CylinderGeometry(0.196, 0.196, 0.07, 12).scale(1, 1, 0.8).translate(0, 0.94, 0), 0x6b5136],
    [cubuk([-0.2, 1.33, 0], [-0.27, 1.05, 0.05], 0.075, 0.065), E], [cubuk([-0.27, 1.06, 0.05], [-0.2, 0.86, 0.21], 0.05, 0.035), T],
    [cubuk([0.2, 1.33, 0], [0.27, 1.05, 0.05], 0.075, 0.065), E], [cubuk([0.27, 1.06, 0.05], [0.2, 0.86, 0.21], 0.05, 0.035), T],
    [cubuk([-0.09, 0.3, 0], [-0.09, 0.04, 0], 0.05, 0.04), T], [cubuk([0.09, 0.3, 0], [0.09, 0.04, 0], 0.05, 0.04), T],
    [kure(-0.09, 0.035, 0.05, 0.05, 0.035, 0.12), 0x5a4128], [kure(0.09, 0.035, 0.05, 0.05, 0.035, 0.12), 0x5a4128],
    [cubuk([0, 1.4, 0], [0, 1.5, 0], 0.05, 0.05), T], [kure(0, 1.58, 0, 0.092, 0.115, 0.1), T],
    [kure(0, 1.655, -0.01, 0.13, 0.075, 0.135), S],
  ]);
}

export interface BahceGirdi {
  sahne: THREE.Scene;
  zemin: Zemin;
  profil: BahceProfil;
  /** bahçelerin girmeyeceği daireler */
  yasak: [number, number, number][];
  tohum: number;
  /** kerpiç duvar malzemesi (sehir.ts'ten) */
  duvarMat: THREE.Material;
  /** azaltılmış hareket ayarı açık mı: açıksa rüzgâr sallanması kapanır; çağıran zamanı da dondurur */
  azaltilmisHareket: () => boolean;
}
export interface BahceSes {
  bahce: number;
  su: number;
  ruzgar: number;
  suKonum?: [number, number];
  bahceKonum?: [number, number];
}
export interface Bahce {
  grup: THREE.Group;
  bahceler: BahceYeri[];
  /** her bahçenin çevrel dairesi: evler ve halk buradan kaçınır */
  daireler: [number, number, number][];
  /** kuyu dünya konumları (halkın su çekenleri bunları kullanır) */
  kuyular: [number, number][];
  engeller: Engel[];
  ayAyarla(ay: number): Sezon | null;
  sezon(): Sezon | null;
  guncelle(dt: number, t: number, kx: number, ky: number, saat: number, goster: boolean): void;
  ses(kx: number, ky: number): BahceSes;
  sayilar(): { bahce: number; agac: number; yakinAgac: number; uzakAgac: number; isci: number };
  at(): void;
}

export function bahceKur(g: BahceGirdi): Bahce {
  const { sahne, zemin, profil, tohum } = g;
  const yer = (x: number, y: number) => zemin.yukseklik(x, y);
  const bahceler = bahceleriDagit({ zemin, profil, yasak: g.yasak });
  const daireler = bahceler.map((b) => [b.x, b.y, Math.hypot(b.a, b.b) + 3] as [number, number, number]);
  const kuyular = bahceler.map((b) => yerelDunya(b, b.kuyu[0], b.kuyu[1]));
  const grup = new THREE.Group();
  const engeller: Engel[] = [];
  const hepsi: Palmiye[] = [];
  for (const b of bahceler) hepsi.push(...agaclariDagit(b, tohum));
  // dünya konumları
  const N = hepsi.length;
  const ax = new Float32Array(N);
  const ay = new Float32Array(N);
  const az = new Float32Array(N);
  hepsi.forEach((p, i) => {
    const [x, y] = yerelDunya(bahceler[p.g], p.u, p.v);
    ax[i] = x;
    ay[i] = y;
    az[i] = yer(x, y);
  });

  // ——— Ağaç malzemesi: rüzgâr sallanması ve mevsim meyvesi köşe gölgelendiricisinde ———
  const uni = {
    uT: { value: 0 },
    uRuzgar: { value: 1 },
    uMeyveRenk: { value: new THREE.Color(0x72993d) },
    uMeyveOlcek: { value: 0.6 },
  };
  const agacMat = (sallan: boolean) => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide });
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uni);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float parca;\nvarying float vParca;\nuniform float uT;\nuniform float uRuzgar;\nuniform float uMeyveOlcek;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vParca = parca;
          ${sallan ? `float hh = clamp((position.y - 3.0) / 6.0, 0.0, 1.0);
          float ph = instanceMatrix[3].x * 0.13 + instanceMatrix[3].z * 0.17;
          float w = (sin(uT * 1.3 + ph) * 0.5 + sin(uT * 2.9 + ph * 1.7) * 0.2) * hh * hh * uRuzgar;
          float w2 = cos(uT * 1.1 + ph) * 0.35 * hh * hh * uRuzgar;
          transformed.x += w * 0.5;
          transformed.z += w2 * 0.5;
          if (parca > 1.5 && parca < 2.5) transformed.y += sin(uT * 2.2 + ph + position.x * 0.5) * 0.06 * uRuzgar;` : ''}
          if (parca > 2.5) { vec3 mc = vec3(0.0, 7.6, 0.0); transformed = mc + (transformed - mc) * uMeyveOlcek; }`
        );
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vParca;\nuniform vec3 uMeyveRenk;')
        .replace('#include <color_fragment>', '#include <color_fragment>\nif (vParca > 2.5) diffuseColor.rgb = uMeyveRenk;');
    };
    return m;
  };
  const yakinGeo = agacGeometrisi(true);
  const uzakGeo = agacGeometrisi(false);
  const yakinMesh = new THREE.InstancedMesh(yakinGeo, agacMat(true), Math.max(1, N));
  const uzakMesh = new THREE.InstancedMesh(uzakGeo, agacMat(false), Math.max(1, N));
  for (const m of [yakinMesh, uzakMesh]) {
    m.frustumCulled = false;
    m.count = 0;
  }
  yakinMesh.castShadow = true; // gölge yalnız yakın ağaçlarda (gölge haritası zaten ±110 m kapsar)
  yakinMesh.receiveShadow = true;
  uzakMesh.receiveShadow = false;
  uzakMesh.userData.golgeYok = true;
  grup.add(yakinMesh, uzakMesh);

  // ——— Duvar: 4 m'lik kerpiç parçalar (zemin eğimine uysun diye parça başına yükseklik), tek InstancedMesh ———
  const PARCA = 4;
  const duvarlar: { x: number; y: number; yon: number; ez: number }[] = [];
  for (const b of bahceler) {
    const kenar = (u0: number, v0: number, u1: number, v1: number, kapi: boolean) => {
      const uz = Math.hypot(u1 - u0, v1 - v0);
      const n = Math.ceil(uz / PARCA);
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        const u = u0 + (u1 - u0) * t;
        const v = v0 + (v1 - v0) * t;
        if (kapi && Math.abs(u) < 1.6) continue; // kapı boşluğu
        const [x, y] = yerelDunya(b, u, v);
        const [sx, sz] = sahneYonu(b, u1 - u0, v1 - v0);
        duvarlar.push({ x, y, yon: Math.atan2(sx, sz), ez: uz / n });
      }
    };
    kenar(-b.a, -b.b, b.a, -b.b, true);
    kenar(b.a, -b.b, b.a, b.b, false);
    kenar(b.a, b.b, -b.a, b.b, false);
    kenar(-b.a, b.b, -b.a, -b.b, false);
  }
  const duvarGeo = new THREE.BoxGeometry(0.55, 2.1, 1);
  const duvarMesh = new THREE.InstancedMesh(duvarGeo, g.duvarMat, Math.max(1, duvarlar.length));
  {
    const d = new THREE.Object3D();
    duvarlar.forEach((w, i) => {
      d.position.copy(kps(w.x, w.y, yer(w.x, w.y) + 0.85));
      // yön: kenarın doğrultusu (u,v) → sahne yaw; kutunun uzun ekseni z
      d.rotation.set(0, w.yon, 0);
      d.scale.set(1, 1, w.ez * 1.02);
      d.updateMatrix();
      duvarMesh.setMatrixAt(i, d.matrix);
    });
    duvarMesh.instanceMatrix.needsUpdate = true;
    duvarMesh.frustumCulled = false;
    duvarMesh.castShadow = true;
    duvarMesh.receiveShadow = true;
    grup.add(duvarMesh);
    // engel: parçaları tek tek eklemek yerine her bahçenin duvarı dört kenarın ince dikdörtgeni
    for (const b of bahceler) {
      const ek = (u0: number, v0: number, yariU: number, yariV: number, parcali: boolean) => {
        const [x, y] = yerelDunya(b, u0, v0);
        // kapı: güney kenarını iki yarıya böl
        if (parcali) {
          for (const s of [-1, 1]) {
            const [px, py] = yerelDunya(b, s * (b.a + 1.6) / 2 + 0, v0);
            engeller.push({ tur: 'kutu', x: px, y: py, yariX: (b.a - 1.6) / 2, yariY: yariV, yon: (b.aci * 180) / Math.PI });
          }
          return;
        }
        engeller.push({ tur: 'kutu', x, y, yariX: yariU, yariY: yariV, yon: (b.aci * 180) / Math.PI });
      };
      ek(0, -b.b, b.a, 0.3, true);
      ek(0, b.b, b.a, 0.3, false);
      ek(b.a, 0, 0.3, b.b, false);
      ek(-b.a, 0, 0.3, b.b, false);
    }
  }

  // ——— Zemin yatakları: arpa ve sebze (temsilî), patika, kurutma alanı, havuz, kanal ———
  // Şeritler 2 m'lik karelerle zemine oturur: tek düzlem, engebeli yerde toprağın altında kalıyordu.
  type SeritTanim = [b: BahceYeri, u: number, v: number, eu: number, ev: number];
  const seritMesh = (renk: number, liste: SeritTanim[], dy: number, ofset: number, sira = false) => {
    const pos: number[] = [], col: number[] = [], ind: number[] = [];
    for (const [b, u, v, eu, ev] of liste) {
      const nu = Math.max(2, Math.ceil(eu / (sira ? 0.8 : 2))), nv = Math.max(1, Math.ceil(ev / 2.4)), bas = pos.length / 3;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const [x, y] = yerelDunya(b, u - eu / 2 + (eu * i) / nu, v - ev / 2 + (ev * j) / nv);
        const p = kps(x, y, yer(x, y) + dy + (sira && i % 2 ? 0.16 : 0)); // ekili sıralar karıktan biraz yüksek
        pos.push(p.x, p.y, p.z);
        const t = sira ? (i % 2 ? 1.12 : 0.62) : 1;
        col.push(t, t, t * (sira && i % 2 ? 0.85 : 1));
        if (i < nu && j < nv) { const q = bas + j * (nu + 1) + i; ind.push(q, q + 1, q + nu + 1, q + 1, q + nu + 2, q + nu + 1); }
      }
    }
    const g2 = new THREE.BufferGeometry();
    g2.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g2.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g2.setIndex(ind);
    g2.computeVertexNormals();
    const m = new THREE.Mesh(g2, new THREE.MeshStandardMaterial({ color: renk, roughness: 1, vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: ofset }));
    m.frustumCulled = false;
    m.receiveShadow = true;
    m.userData.golgeYok = true;
    grup.add(m);
    return m;
  };
  // arpa ve sebze yatakları: ağaç sıralarının arasında, kanalın iki yanında
  const yatakMesh = seritMesh(GORUNUM_OZ.yatak, bahceler.flatMap((b): SeritTanim[] => [
    [b, -b.a * 0.55, b.b * 0.15, 5.6, b.b * 0.9],
    [b, b.a * 0.55 * (b.kuyu[0] > 0 ? -1 : 1), b.b * 0.35, 5.6, b.b * 0.8],
    [b, 0, b.b * 0.7, b.a * 1.2, 4],
  ]), 0.1, -2, true);
  seritMesh(0xb69a6c, bahceler.map((b): SeritTanim => [b, 0, (b.kuyu[1] - b.b) / 2 - 0.2, 1.6, b.b + b.kuyu[1] + 0.4]), 0.06, -3);
  seritMesh(0xb9a27a, bahceler.map((b): SeritTanim => [b, b.serme[0], b.serme[1], 10, 8]), 0.06, -3);
  // havuz (su yüzeyi), taş çerçeveli kuyu halkası
  const havuzMat = new THREE.MeshStandardMaterial({ color: 0x1d3a3f, roughness: 0.1, metalness: 0.2 });
  const havuzMesh = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 18), havuzMat, Math.max(1, bahceler.length));
  const kuyuHalka = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.9, 1, 0.8, 12), new THREE.MeshStandardMaterial({ color: 0x77705f, roughness: 0.95 }), Math.max(1, bahceler.length));
  // makara direği: iki dikme ve bir kiriş (hurma gövdesi), tek geometri
  const direk = (() => {
    const ag = new Ag();
    const k = new THREE.Color(0x5a4430);
    const sil = (x: number, h: number) => {
      const s = 0.12;
      ag.quad(V(x - s, 0, -s), V(x + s, 0, -s), V(x + s, h, -s), V(x - s, h, -s), k, 0);
      ag.quad(V(x - s, 0, s), V(x - s, h, s), V(x + s, h, s), V(x + s, 0, s), k, 0);
      ag.quad(V(x - s, 0, -s), V(x - s, h, -s), V(x - s, h, s), V(x - s, 0, s), k, 0);
      ag.quad(V(x + s, 0, -s), V(x + s, 0, s), V(x + s, h, s), V(x + s, h, -s), k, 0);
    };
    sil(-1, 4.2);
    sil(1, 4.2);
    ag.quad(V(-1.1, 4.2, -0.1), V(1.1, 4.2, -0.1), V(1.1, 4.2, 0.1), V(-1.1, 4.2, 0.1), k, 0);
    return ag.geo();
  })();
  const direkMesh = new THREE.InstancedMesh(direk, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }), Math.max(1, bahceler.length));
  bahceler.forEach((b, i) => {
    const d = new THREE.Object3D();
    const [hx, hy] = yerelDunya(b, b.havuz[0], b.havuz[1]);
    d.position.copy(kps(hx, hy, yer(hx, hy) + 0.12));
    d.rotation.set(-Math.PI / 2, 0, 0);
    d.scale.set(1.5, 1.5, 1);
    d.updateMatrix();
    havuzMesh.setMatrixAt(i, d.matrix);
    const [kx, ky] = yerelDunya(b, b.kuyu[0], b.kuyu[1]);
    d.rotation.set(0, 0, 0);
    d.scale.set(1, 1, 1);
    d.position.copy(kps(kx, ky, yer(kx, ky) + 0.4));
    d.updateMatrix();
    kuyuHalka.setMatrixAt(i, d.matrix);
    // makara direği zerp yönüne dik: iki dikme kuyunun iki yanında; deve zerpYon boyunca uzaklaşır
    d.position.copy(kps(kx, ky, yer(kx, ky)));
    {
      const [zx, zz] = sahneYonu(b, b.zerpYon[0], b.zerpYon[1]);
      d.rotation.set(0, Math.atan2(zx, zz), 0);
    }
    d.updateMatrix();
    direkMesh.setMatrixAt(i, d.matrix);
    engeller.push({ tur: 'daire', x: kx, y: ky, r: 1.1 });
  });
  for (const m of [havuzMesh, kuyuHalka, direkMesh]) {
    m.instanceMatrix.needsUpdate = true;
    m.frustumCulled = false;
    m.castShadow = m !== havuzMesh;
    if (m === havuzMesh) m.userData.golgeYok = true;
    m.receiveShadow = true;
    grup.add(m);
  }

  // ——— Kanal: su yalnız havuzdan çıkış debisi kadar akar; akış fazı debiyle ilerler ———
  const kanalMat = new THREE.MeshStandardMaterial({ color: 0x3d5f66, roughness: 0.2, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -4 });
  const kanalAkis = new Float32Array(Math.max(1, bahceler.length) * 2); // [akış, faz]
  const kanalAttr = new THREE.InstancedBufferAttribute(kanalAkis, 2);
  kanalAttr.setUsage(THREE.DynamicDrawUsage);
  const kanalGeo = new THREE.PlaneGeometry(1, 1);
  kanalGeo.setAttribute('akis', kanalAttr);
  kanalMat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 akis;\nvarying vec2 vAkis;\nvarying vec2 vUv2;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAkis = akis;\nvUv2 = uv;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vAkis;\nvarying vec2 vUv2;')
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat dalga = 0.5 + 0.5 * sin((vUv2.y * 40.0 - vAkis.y) * 3.14159);\ndiffuseColor.rgb = mix(vec3(0.17, 0.24, 0.20), diffuseColor.rgb * (0.7 + 0.5 * dalga), clamp(vAkis.x * 3.0, 0.0, 1.0));');
  };
  const kanalMesh = new THREE.InstancedMesh(kanalGeo, kanalMat, Math.max(1, bahceler.length));
  const yerlestirYassi = (im: THREE.InstancedMesh, i: number, b: BahceYeri, u: number, v: number, eu: number, ev: number, dy: number) => {
    // düzlem, iki ucunun yüksekliğine göre eğilir: kanal toprağın altında kalmasın
    const [x, y] = yerelDunya(b, u, v), [x0, y0] = yerelDunya(b, u, v - ev / 2), [x1, y1] = yerelDunya(b, u, v + ev / 2);
    const h0 = yer(x0, y0), h1 = yer(x1, y1);
    const d = new THREE.Object3D();
    d.position.copy(kps(x, y, Math.max((h0 + h1) / 2, yer(x, y)) + dy));
    d.rotation.set(-Math.PI / 2 + Math.atan2(h1 - h0, ev), 0, 0);
    d.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -b.aci));
    d.scale.set(eu, ev, 1);
    d.updateMatrix();
    im.setMatrixAt(i, d.matrix);
  };
  bahceler.forEach((b, i) => yerlestirYassi(kanalMesh, i, b, b.kuyu[0], b.kuyu[1] + b.kanalBoy / 2, 0.45, b.kanalBoy, 0.1));
  kanalMesh.instanceMatrix.needsUpdate = true;
  kanalMesh.userData.golgeYok = true;
  kanalMesh.frustumCulled = false;
  kanalMesh.receiveShadow = true;
  grup.add(kanalMesh);

  // ——— Deve, kova ve ip: yalnız yakın bahçelerde güncellenir ———
  const deveMesh = new THREE.InstancedMesh(kamerGeometrisi(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }), Math.max(1, bahceler.length));
  const kovaMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.17, 0.13, 0.32, 8), new THREE.MeshStandardMaterial({ color: 0x4a3524, roughness: 0.9 }), Math.max(1, bahceler.length));
  for (const m of [deveMesh, kovaMesh]) {
    m.frustumCulled = false;
    m.castShadow = true;
    m.count = bahceler.length;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    grup.add(m);
  }
  const ipPos = new Float32Array(Math.max(1, bahceler.length) * 4 * 3);
  const ipGeo = new THREE.BufferGeometry();
  ipGeo.setAttribute('position', new THREE.BufferAttribute(ipPos, 3).setUsage(THREE.DynamicDrawUsage));
  const ipler = new THREE.LineSegments(ipGeo, new THREE.LineBasicMaterial({ color: 0x6b5a3d }));
  ipler.frustumCulled = false;
  grup.add(ipler);

  // ——— Adsız işçiler ———
  const ISCI_ADET = 4; // bahçe başına
  const isciGeo = insanGeometrisi();
  const isciMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  const isciMesh = new THREE.InstancedMesh(isciGeo, isciMat, Math.max(1, bahceler.length * ISCI_ADET));
  isciMesh.frustumCulled = false;
  isciMesh.castShadow = true;
  isciMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  isciMesh.count = bahceler.length * ISCI_ADET;
  {
    const rr = (() => {
      let s = tohum + 777;
      return () => {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 4294967296;
      };
    })();
    const gym = [0xcdbf9d, 0xa6916b, 0x8c7a58, 0xb7ab8f, 0x7e6b4c, 0x9a8f78, 0xc6b387];
    for (let i = 0; i < bahceler.length * ISCI_ADET; i++) isciMesh.setColorAt(i, new THREE.Color(gym[Math.floor(rr() * gym.length)]));
    if (isciMesh.instanceColor) isciMesh.instanceColor.needsUpdate = true;
  }
  grup.add(isciMesh);
  // ağaç sırasına göre bahçelerin ağaç aralığı
  const gAralik: [number, number][] = bahceler.map(() => [0, 0]);
  hepsi.forEach((p, i) => {
    const a = gAralik[p.g];
    if (a[1] === 0) a[0] = i;
    a[1] = i + 1;
  });

  // ——— Durum ———
  const durum = {
    sezon: null as Sezon | null,
    gorunum: GORUNUM_OZ as Gorunum,
    ay: 8,
    hacim: new Float32Array(Math.max(1, bahceler.length)),
    akisFaz: new Float32Array(Math.max(1, bahceler.length)),
    sonKx: 1e9,
    sonKy: 1e9,
    sonLod: -1,
    yakin: 0,
    uzak: 0,
    yakinIsci: 0,
    t: 0,
    suGuc: 0,
    suKonum: undefined as [number, number] | undefined,
    bahceMix: 0,
  };
  const YAKIN_AGAC = 130;
  const UZAK_AGAC = 2300; // bahçe duvarı görünürken ağaçları da görünsün
  const BAHCE_CANLI = 280; // deve, ip, işçi ve su yalnız bu yarıçaptaki bahçelerde güncellenir
  const gecici = new THREE.Object3D();
  const col = new THREE.Color();

  function agacLod(kx: number, ky: number) {
    let yi = 0;
    let ui = 0;
    const Y2 = YAKIN_AGAC * YAKIN_AGAC;
    const U2 = UZAK_AGAC * UZAK_AGAC;
    for (let i = 0; i < N; i++) {
      const dx = ax[i] - kx;
      const dy = ay[i] - ky;
      const d2 = dx * dx + dy * dy;
      if (d2 > U2) continue;
      const p = hepsi[i];
      gecici.position.set(ax[i], az[i], -ay[i]);
      gecici.rotation.set(0, p.r, 0);
      gecici.scale.setScalar(p.s * (d2 > Y2 ? 1.05 : 1));
      gecici.updateMatrix();
      if (d2 <= Y2) yakinMesh.setMatrixAt(yi++, gecici.matrix);
      else uzakMesh.setMatrixAt(ui++, gecici.matrix);
    }
    yakinMesh.count = yi;
    uzakMesh.count = ui;
    yakinMesh.instanceMatrix.needsUpdate = true;
    uzakMesh.instanceMatrix.needsUpdate = true;
    durum.yakin = yi;
    durum.uzak = ui;
  }

  function yatakRengi() {
    // malzeme yerinde kalır (kaynak modunda geri dönülen özgün malzeme bu); yalnız rengi mevsimle değişir
    (yatakMesh.material as THREE.MeshStandardMaterial).color.setHex(durum.gorunum.yatak);
  }

  function ayAyarla(ay: number): Sezon | null {
    durum.ay = ay;
    const s = sezonBul(profil.sezonlar, ay);
    durum.sezon = s;
    const gv = (s && GORUNUM[s.id]) || GORUNUM_OZ;
    durum.gorunum = gv;
    let renk = gv.meyve;
    if (gv.meyve2 && s) {
      const i = s.aylar.indexOf(ay);
      const t = s.aylar.length > 1 ? i / (s.aylar.length - 1) : 0;
      col.setHex(gv.meyve).lerp(new THREE.Color(gv.meyve2), t);
      renk = col.getHex();
    }
    uni.uMeyveRenk.value.setHex(renk);
    uni.uMeyveOlcek.value = gv.olcek;
    yatakRengi();
    return s;
  }

  function isciKonumu(b: BahceYeri, k: number, etk: Etkinlik, t: number, saat: number): [number, number, number, number] {
    // dönüş: yerel u, v, yükseklik (m) ve ölçek-y (çömelme/oturma)
    const agaclar = gAralik[b.id];
    const n = Math.max(1, agaclar[1] - agaclar[0]);
    const ag = hepsi[agaclar[0] + ((k * 7 + b.id * 3) % n)];
    const ogle = saat >= 11 && saat < 15.5;
    const faz = t * 0.05 + k * 1.7 + b.id * 0.9;
    if (ogle || etk === 'dinlen') {
      // gölgede oturur: ağacın dibinde, yarı boy
      return [ag.u + 0.9, ag.v + 0.2, 0, 0.55];
    }
    if (etk === 'tirman') {
      const dongu = 46;
      const s = ((t + k * 13 + b.id * 7) % dongu) / dongu;
      const tepe = HURMA_BOY * ag.s * 0.88;
      const h = s < 0.35 ? (s / 0.35) * tepe : s < 0.7 ? tepe : tepe * (1 - (s - 0.7) / 0.3);
      return [ag.u + 0.35, ag.v, Math.max(0, h), 1];
    }
    if (etk === 'tasi') {
      // sepetle ağaç dibinden kurutma alanına, oradan geri: gidiş-dönüş
      const T = 40;
      const s = ((t + k * 9 + b.id * 5) % T) / T;
      const f = s < 0.5 ? s * 2 : 2 - s * 2;
      return [ag.u + (b.serme[0] - ag.u) * f, ag.v + (b.serme[1] - ag.v) * f, 0, 1];
    }
    if (etk === 'serme') return [b.serme[0] + Math.sin(faz) * 2.2, b.serme[1] + Math.cos(faz * 0.8) * 1.6, 0, 0.6];
    // 'bak': sıralar arasında yavaş gezinti (sulama kanalını ve yatakları gözler)
    return [Math.sin(faz) * (b.a * 0.45), Math.cos(faz * 0.7) * (b.b * 0.5), 0, 1];
  }

  function guncelle(dt: number, t: number, kx: number, ky: number, saat: number, goster: boolean) {
    if (!goster || !grup.visible) return;
    uni.uRuzgar.value = g.azaltilmisHareket() ? 0 : 1;
    durum.t = t;
    uni.uT.value = t;
    // ağaç yoğunluk seviyesi: kamera 8 m'den fazla oynadıysa yenile
    if (Math.hypot(kx - durum.sonKx, ky - durum.sonKy) > 8 || durum.sonLod < 0) {
      durum.sonKx = kx;
      durum.sonKy = ky;
      durum.sonLod = 1;
      agacLod(kx, ky);
    }
    let suEn = 0;
    let suKonum: [number, number] | undefined;
    let enYakin = 1e9;
    let isci = 0;
    const gunduz = saat >= 5.5 && saat < 18.3;
    bahceler.forEach((b, i) => {
      const d = Math.hypot(b.x - kx, b.y - ky);
      const dB = Math.max(0, d - Math.hypot(b.a, b.b));
      if (dB < enYakin) enYakin = dB;
      const canli = d < BAHCE_CANLI;
      // havuz ve kanal her bahçede sürer; ucuz (tek sayı)
      const z = zerpDurumu(b, t);
      const h = havuzAdimi(durum.hacim[i], z.debi, dt);
      durum.hacim[i] = h.hacim;
      const akis = h.cikis / 20; // 0…~1
      durum.akisFaz[i] += akis * dt * 3;
      kanalAkis[i * 2] = akis;
      kanalAkis[i * 2 + 1] = durum.akisFaz[i];
      if (canli) {
        const [kuX, kuY] = yerelDunya(b, b.kuyu[0], b.kuyu[1]);
        const yer0 = yer(kuX, kuY);
        // deve: kuyudan zerpYon boyunca d kadar uzakta, yüzü uzaklaşma yönünde (çekme) ya da kuyuya (dönüş)
        const dx = b.zerpYon[0];
        const dv = b.zerpYon[1];
        const [dex, dey] = yerelDunya(b, b.kuyu[0] + dx * z.d, b.kuyu[1] + dv * z.d);
        gecici.position.copy(kps(dex, dey, yer(dex, dey)));
        // deve modelinin ön yönü +z; çekerken kuyudan uzaklaşır, dönerken kuyuya doğru yürür
        const [zx, zz] = sahneYonu(b, dx, dv);
        const yon = z.evre === 2 ? -1 : 1;
        gecici.rotation.set(0, Math.atan2(zx * yon, zz * yon), 0);
        gecici.scale.setScalar(1);
        gecici.updateMatrix();
        deveMesh.setMatrixAt(i, gecici.matrix);
        // kova
        gecici.position.copy(kps(kuX, kuY, yer0 + z.kovaY));
        gecici.rotation.set(z.evre === 1 ? 1.1 : 0, 0, 0);
        gecici.updateMatrix();
        kovaMesh.setMatrixAt(i, gecici.matrix);
        // ip: makaradan kovaya ve makaradan devenin koşumuna
        const makara = kps(kuX, kuY, yer0 + b.makaraY);
        const kova = kps(kuX, kuY, yer0 + z.kovaY + 0.16);
        const koşum = kps(dex, dey, yer(dex, dey) + ZERP.yuk);
        const o = i * 12;
        ipPos.set([makara.x, makara.y, makara.z, kova.x, kova.y, kova.z, makara.x, makara.y, makara.z, koşum.x, koşum.y, koşum.z], o);
        // su sesi: yakın bahçenin akışı
        if (akis > suEn && d < enYakin + 400) {
          suEn = akis;
          suKonum = yerelDunya(b, b.havuz[0], b.havuz[1]);
        }
        // işçiler
        for (let k = 0; k < ISCI_ADET; k++) {
          const idx = i * ISCI_ADET + k;
          const etk = durum.gorunum.etkinlik[k];
          const [u, v, hh, sy] = isciKonumu(b, k, etk, t, saat);
          const [wx2, wy2] = yerelDunya(b, u, v);
          const var_ = gunduz && durum.gorunum.olcek >= 0 && !(etk === 'tirman' && saat >= 11 && saat < 15.5);
          if (!var_) {
            gecici.scale.setScalar(0.0001);
          } else {
            gecici.position.copy(kps(wx2, wy2, yer(wx2, wy2) + hh));
            gecici.rotation.set(0, (k * 1.3 + b.id) % 6.28, 0);
            gecici.scale.set(1, sy, 1);
            isci++;
          }
          gecici.updateMatrix();
          isciMesh.setMatrixAt(idx, gecici.matrix);
        }
      }
    });
    durum.yakinIsci = isci;
    deveMesh.instanceMatrix.needsUpdate = true;
    kovaMesh.instanceMatrix.needsUpdate = true;
    isciMesh.instanceMatrix.needsUpdate = true;
    (ipGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    kanalAttr.needsUpdate = true;
    durum.suGuc = suEn;
    durum.suKonum = suKonum;
    durum.bahceMix = 1 - Math.min(1, enYakin / 60);
  }

  // başlangıç: hesaplanmamış bahçelerde deve ve işçiler görünmesin (canlı değillerse sıfır ölçek)
  {
    const z = new THREE.Object3D();
    z.scale.setScalar(0.0001);
    z.updateMatrix();
    for (let i = 0; i < bahceler.length; i++) {
      deveMesh.setMatrixAt(i, z.matrix);
      kovaMesh.setMatrixAt(i, z.matrix);
    }
    for (let i = 0; i < bahceler.length * ISCI_ADET; i++) isciMesh.setMatrixAt(i, z.matrix);
    ipPos.fill(0);
  }
  ayAyarla(durum.ay);
  sahne.add(grup);

  return {
    grup,
    bahceler,
    daireler,
    kuyular,
    engeller,
    ayAyarla,
    sezon: () => durum.sezon,
    guncelle,
    ses(kx, ky) {
      const [bx, by] = (() => {
        let en = 1e9;
        let r: [number, number] = [0, 0];
        for (const b of bahceler) {
          const d = Math.hypot(b.x - kx, b.y - ky);
          if (d < en) {
            en = d;
            r = [b.x, b.y];
          }
        }
        return r;
      })();
      return { bahce: durum.bahceMix, su: Math.min(1, durum.suGuc), ruzgar: 0.5, suKonum: durum.suKonum, bahceKonum: [bx, by] };
    },
    sayilar: () => ({ bahce: bahceler.length, agac: N, yakinAgac: durum.yakin, uzakAgac: durum.uzak, isci: durum.yakinIsci }),
    at() {
      grup.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh || (o as THREE.LineSegments).isLineSegments) {
          m.geometry?.dispose();
          const mt = m.material;
          (Array.isArray(mt) ? mt : [mt]).forEach((x) => x?.dispose?.());
        }
      });
      sahne.remove(grup);
    },
  };
}
