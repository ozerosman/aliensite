// KURAN · ŞEHİR YÜRÜYÜŞÜ · ADSIZ HALK VE HAYVANLAR (v0.31). Etiket: temsilî.
// Sınır: Hz. Peygamber, ailesi, sahabe ya da siyerde adı geçen kimse çizilmez; figür, siluet, gölge ya da ses olarak da yok.
// Burada çizilenlerin hiçbirinin adı yoktur ve hiçbiri belli bir kişiyi anlatmaz. Olay kartı açılacak yerlerde
// (yapilar.json → figursuz) figür bulunmaz. Giyim: izâr, ridâ, sarık, örtü. Yüzler ayrıntısız; gövde ve yürüyüş düzgün.
// Performans: her uzuv ayrı bir InstancedMesh; yakındakiler (≤ 90 m) uzuvlu, uzaktakiler tek parçalı sade model; ekran dışı döngü durur.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rastgele, type Ev } from './yerlesim.ts';
import { engeldenCikar, type Engel } from './yurume.ts';
import type { Zemin } from './zemin.ts';
import { GOLGEYE_CEKILEN, Izgara, ROL_SAYISI, ROLLER, gorunurMu, izinli, ogleMi, tavafYeri, yasaktanCikar, yogunluk, type Daire, type Rol, type Tezgah } from './halk-plan.ts';

export interface HalkGirdi {
  sahne: THREE.Scene;
  zemin: Zemin;
  evler: Ev[];
  engeller: Engel[];
  yasak: Daire[];
  carsi: { merkez: [number, number]; yon: number; tezgahlar: Tezgah[] };
  tohum: number;
  /** güneşin sahnedeki yönü (birim vektör, yukarı +y, kuzey −z) */
  gunes: () => THREE.Vector3;
  /** gece mi (0 gündüz … 1 gece): ocak közü parlaması için */
  gece: () => number;
  /** Rol başına figür sayısını değiştirir (Medine: tavaf 0, nüfus ölçeği); verilmeyen roller ROL_SAYISI'nda kalır. */
  rolSayisi?: Partial<Record<Rol, number>>;
  /** Kuyuların sabit yerleri (ENU m); verilmezse çevreden rastgele seçilir. */
  kuyuNoktalari?: [number, number][];
  /** Kervanın geliş yönü, kuzeyden doğuya derece; verilmezse Mekke'deki güneybatı. */
  kervanYon?: number;
  /** Ek hayvan konakları (panayır: çadır avlularında çöken develer, bağlı eşekler). */
  ekHayvan?: { tur: 'deve' | 'keci' | 'koyun' | 'esek'; x: number; y: number; hal: 'dur' | 'coker' | 'otla'; yuk: boolean; yon?: number }[];
}
export interface Halk {
  grup: THREE.Group;
  /** dt = 0: yalnız poz tazele (hareket yok). */
  guncelle(dt: number, kam: THREE.Vector3, oyuncu: { x: number; y: number; yaw?: number }): void;
  saatAyarla(saat: number): void;
  sayilar(): { figur: number; hayvan: number; gorunenFigur: number; gorunenHayvan: number; yakin: number };
  /** Oyuncunun çevresindeki hareketli figür ve hayvanların daire engelleri. */
  dinamik(x: number, y: number): Engel[];
  /** Kervanın baş devesinin yeri ve bir de çan sesi için ayak sesi şiddeti. */
  kervan(): { x: number; y: number } | null;
  kuyular: { x: number; y: number }[];
  ocaklar: { x: number; y: number }[];
  /** Sahnedeki en yakın figürün uzaklığı (ses için). */
  durum(): { carsiFigur: number; kuyuFigur: number };
  at(): void;
  /** Çarşı o yılda var mı: yoksa satıcı, müşteri, yükçü ve develciler görünmez. */
  carsiAyarla(acik: boolean): void;
  /** Panayır doluluğu: kalabalık (0…1) bütün rollerin görünme oranını, su (≥0) kuyu başındakilerin oranını çarpar. Verilmezse ikisi 1. */
  panayirAyarla(kalabalik: number, su: number): void;
}

type Act = 'yuru' | 'dur' | 'otur' | 'sat' | 'pazar' | 'cek' | 'tasi' | 'ocak' | 'indir' | 'kos' | 'tavaf' | 'develci' | 'golge';
interface Ajan {
  rol: Rol;
  i: number;
  esik: number;
  cocuk: boolean;
  s: number;
  x: number;
  y: number;
  yaw: number; // sahne dönüşü (model +z yönü)
  fx: number;
  fy: number; // bakış yönü (ENU)
  faz: number;
  hiz: number;
  act: Act;
  gorunur: boolean;
  hx: number;
  hy: number; // ev noktası
  wx: number;
  wy: number; // hedef
  bekle: number;
  ref: number; // tezgâh / kuyu / ocak / deve sırası
  tasiyor: boolean;
  yuk: boolean;
  bas: 0 | 1 | 2; // 0 sarık, 1 örtü, 2 açık
  renk: THREE.Color;
  ridaRenk: THREE.Color;
  basRenk: THREE.Color;
  ten: THREE.Color;
  rida: boolean;
  tohum: number;
  y0: number;
  inme: number;
}
type Hal = 'yuru' | 'coker' | 'dur' | 'otla';
interface Hayvan {
  tur: 'deve' | 'keci' | 'koyun' | 'esek';
  x: number;
  y: number;
  yaw: number;
  fx: number;
  fy: number;
  faz: number;
  hiz: number;
  hal: Hal;
  hx: number;
  hy: number;
  wx: number;
  wy: number;
  bekle: number;
  yuk: boolean;
  gorunur: boolean;
  renk: THREE.Color;
  yukRenk: THREE.Color;
  tohum: number;
  s: number;
  grup: number;
}

const PI = Math.PI;
export const KUMAS = [0xe6dfca, 0xddd2b4, 0xb89d70, 0x2d3f6b, 0x4e3b2a, 0x8a4638, 0x6b6b3c, 0x39342f, 0xc9b48a, 0xd8c9a2];
export const BAS_ORTU = [0xefe9da, 0x2f2a33, 0x6e3b3b, 0x34456e, 0xcdbf9d];
export const TENLER = [0xc08f6a, 0xa87850, 0x8d6240, 0x6f4a30, 0xb98763];
const DEVE_RENK = [0xa88a5c, 0x9b7c4f, 0xb89a6b, 0x8c6f48, 0xc2a679];

const SIFIR = new THREE.Matrix4().makeScale(0, 0, 0);

export function halkKur(g: HalkGirdi): Halk {
  const { sahne, zemin, evler, engeller, yasak, carsi } = g;
  const rnd = rastgele(g.tohum + 4242);
  const izgara = new Izgara(engeller, 16);
  const yer = (x: number, y: number) => zemin.yukseklik(x, y);
  const grup = new THREE.Group();
  grup.name = 'halk';
  sahne.add(grup);

  // ——— Kuyular, ocaklar, gölge adayları (hayat izleri; hepsi temsilî) ———
  const bos = (x: number, y: number, pay: number) => {
    if (!zemin.icinde(x, y)) return false;
    if (!izinli(x, y, yasak, pay)) return false;
    for (const e of izgara.yakin(x, y)) {
      const d = e.tur === 'daire' ? Math.hypot(e.x - x, e.y - y) - e.r : Math.hypot(e.x - x, e.y - y) - Math.hypot(e.yariX, e.yariY);
      if (d < pay) return false;
    }
    const gx = (zemin.govde(x + 2, y) - zemin.govde(x - 2, y)) / 4;
    const gy = (zemin.govde(x, y + 2) - zemin.govde(x, y - 2)) / 4;
    return Math.hypot(gx, gy) < 0.1;
  };
  const SAYI: Record<Rol, number> = { ...ROL_SAYISI, ...g.rolSayisi };
  const kuyular: { x: number; y: number }[] = (g.kuyuNoktalari ?? []).map(([x, y]) => ({ x, y }));
  for (let t = 0; !g.kuyuNoktalari && kuyular.length < 9 && t < 8000; t++) {
    const a = rnd() * PI * 2;
    const r = 60 + rnd() * 300;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (!bos(x, y, 9)) continue;
    if (kuyular.some((k) => Math.hypot(k.x - x, k.y - y) < 55)) continue;
    if (Math.hypot(x - carsi.merkez[0], y - carsi.merkez[1]) < 60) continue;
    kuyular.push({ x, y });
  }
  const ocaklar: { x: number; y: number; fx: number; fy: number }[] = [];
  for (let t = 0; ocaklar.length < 40 && t < 8000; t++) {
    const e = evler[Math.floor(rnd() * evler.length)];
    if (!e) break;
    const a = (e.yon * PI) / 180;
    const fx = Math.sin(a);
    const fy = Math.cos(a);
    const x = e.x + fx * (e.en / 2 + 3.2);
    const y = e.y + fy * (e.en / 2 + 3.2);
    if (!bos(x, y, 2.5)) continue;
    if (ocaklar.some((o) => Math.hypot(o.x - x, o.y - y) < 10)) continue;
    ocaklar.push({ x, y, fx: -fx, fy: -fy });
  }
  const golgeAdaylari = evler.filter((_, i) => i % 4 === 0).slice(0, 400).map((e) => ({ x: e.x, y: e.y, h: Math.max(e.boy, e.en) / 2 + 1.3 }));

  // ——— Geometri: insan ———
  const lathe = (pts: [number, number][], seg = 10, ba = 0, uz = PI * 2) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg, ba, uz);
  const robeGeo = lathe([[0.001, 0.36], [0.25, 0.36], [0.21, 0.7], [0.165, 0.98], [0.195, 1.24], [0.205, 1.38], [0.12, 1.46], [0.06, 1.5], [0.001, 1.52]], 12);
  const ridaGeo = lathe([[0.235, 0.52], [0.245, 0.9], [0.235, 1.3], [0.185, 1.46]], 10, PI * 0.55, PI * 0.9);
  const basGeo = new THREE.SphereGeometry(0.105, 10, 8).translate(0, 1.6, 0);
  const sarikGeo = mergeGeometries([new THREE.SphereGeometry(0.118, 10, 6, 0, PI * 2, 0, PI * 0.6).translate(0, 1.62, 0), new THREE.TorusGeometry(0.108, 0.04, 6, 12).rotateX(PI / 2).translate(0, 1.645, 0)])!;
  const ortuGeo = lathe([[0.001, 1.74], [0.09, 1.72], [0.15, 1.58], [0.22, 1.4], [0.24, 1.2]], 10, PI * 0.35, PI * 1.3);
  const kolGeo = new THREE.CapsuleGeometry(0.046, 0.5, 3, 6).translate(0, -0.3, 0);
  const bacakGeo = new THREE.CylinderGeometry(0.058, 0.046, 0.62, 6).translate(0, -0.31, 0);
  const kapGeo = lathe([[0.001, 0], [0.11, 0], [0.17, 0.15], [0.1, 0.3], [0.07, 0.36], [0.09, 0.4]], 8);
  const denkGeo = new THREE.CapsuleGeometry(0.17, 0.34, 3, 6).rotateZ(PI / 2);
  const uzakInsanGeo = mergeGeometries([lathe([[0.001, 0.05], [0.24, 0.05], [0.19, 0.9], [0.2, 1.38], [0.08, 1.5], [0.001, 1.52]], 6), new THREE.SphereGeometry(0.11, 6, 5).translate(0, 1.6, 0)])!;

  const bez = (geo: THREE.BufferGeometry, cift = false, n: number) => {
    const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, side: cift ? THREE.DoubleSide : THREE.FrontSide }), n);
    m.frustumCulled = false;
    m.castShadow = true;
    m.receiveShadow = true;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < n; i++) m.setMatrixAt(i, SIFIR);
    grup.add(m);
    return m;
  };

  // ——— Ajanlar ———
  const ajanlar: Ajan[] = [];
  const evNokta = () => {
    // yerleşimin kalabalık yerinden bir boş nokta
    for (let t = 0; t < 40; t++) {
      const e = evler[Math.floor(rnd() * evler.length)];
      if (!e) break;
      const a = rnd() * PI * 2;
      const x = e.x + Math.cos(a) * (e.boy / 2 + 3);
      const y = e.y + Math.sin(a) * (e.en / 2 + 3);
      if (bos(x, y, 1.2)) return { x, y };
    }
    return { x: 40 + rnd() * 30, y: -80 + rnd() * 30 };
  };
  const tez = carsi.tezgahlar;
  const merkez = carsi.merkez;
  let sira = 0;
  for (const rol of ROLLER) {
    for (let i = 0; i < SAYI[rol]; i++) {
      const cocuk = rol === 'cocuk';
      const kadinMi = rnd() < 0.4;
      const bas: 0 | 1 | 2 = cocuk ? 2 : kadinMi ? 1 : rnd() < 0.78 ? 0 : 2;
      const tavafMi = rol === 'tavaf';
      const renk = new THREE.Color(tavafMi ? (rnd() < 0.7 ? 0xe6dfca : 0xddd2b4) : KUMAS[Math.floor(rnd() * KUMAS.length)]);
      renk.offsetHSL(0, 0, (rnd() - 0.5) * 0.06);
      const a: Ajan = {
        rol,
        i,
        esik: ((sira * 0.61803398875) % 1) * 0 + (i + 0.5) / SAYI[rol],
        cocuk,
        s: cocuk ? 0.62 + rnd() * 0.12 : 0.93 + rnd() * 0.12,
        x: 0,
        y: 0,
        yaw: 0,
        fx: 0,
        fy: 1,
        faz: rnd() * PI * 2,
        hiz: 1.2,
        act: 'dur',
        gorunur: false,
        hx: 0,
        hy: 0,
        wx: 0,
        wy: 0,
        bekle: 0,
        ref: 0,
        tasiyor: false,
        yuk: false,
        bas,
        renk,
        ridaRenk: new THREE.Color(tavafMi ? 0xe6dfca : KUMAS[Math.floor(rnd() * KUMAS.length)]),
        basRenk: new THREE.Color(bas === 1 ? BAS_ORTU[Math.floor(rnd() * BAS_ORTU.length)] : tavafMi ? 0xe6dfca : [0xefe9da, 0xd8cfb4, 0x2f2a33, 0x5a3e3e][Math.floor(rnd() * 4)]),
        ten: new THREE.Color(TENLER[Math.floor(rnd() * TENLER.length)]),
        rida: tavafMi ? true : rnd() < 0.7,
        tohum: rnd(),
        y0: 0,
        inme: 0,
      };
      sira++;
      // ev noktası ve rol bağlantıları
      if (rol === 'satici') a.ref = i % tez.length;
      else if (rol === 'musteri') a.ref = Math.floor(rnd() * tez.length);
      else if (rol === 'suCeken' || rol === 'suTasiyan') a.ref = kuyular.length ? i % kuyular.length : 0;
      else if (rol === 'ocak') a.ref = i % Math.max(1, ocaklar.length);
      else if (rol === 'yukcu' || rol === 'develci') a.ref = i;
      if (rol === 'cocuk' || rol === 'gezgin' || rol === 'suTasiyan') {
        const p = rol === 'gezgin' && i < 5 ? { x: 20 + rnd() * 120 * (rnd() < 0.5 ? -1 : 1), y: -30 + rnd() * 140 } : evNokta();
        a.hx = p.x;
        a.hy = p.y;
        if (!bos(a.hx, a.hy, 1) && !(rol === 'gezgin' && i < 5)) {
          const q = evNokta();
          a.hx = q.x;
          a.hy = q.y;
        }
      }
      ajanlar.push(a);
    }
  }
  const N = ajanlar.length;

  // insan parçaları
  const P = {
    robe: bez(robeGeo, false, N),
    rida: bez(ridaGeo, true, N),
    bas: bez(basGeo, false, N),
    sarik: bez(sarikGeo, false, N),
    ortu: bez(ortuGeo, true, N),
    kolL: bez(kolGeo, false, N),
    kolR: bez(kolGeo, false, N),
    bacL: bez(bacakGeo, false, N),
    bacR: bez(bacakGeo, false, N),
    kap: bez(kapGeo, false, N),
    denk: bez(denkGeo, false, N),
  };
  const uzakInsan = bez(uzakInsanGeo, false, N);
  uzakInsan.castShadow = false;
  uzakInsan.userData.golgeYok = true;
  ajanlar.forEach((a, i) => {
    P.robe.setColorAt(i, a.renk);
    P.rida.setColorAt(i, a.ridaRenk);
    P.bas.setColorAt(i, a.ten);
    P.sarik.setColorAt(i, a.basRenk);
    P.ortu.setColorAt(i, a.basRenk);
    P.kolL.setColorAt(i, a.renk);
    P.kolR.setColorAt(i, a.renk);
    P.bacL.setColorAt(i, a.ten);
    P.bacR.setColorAt(i, a.ten);
    P.kap.setColorAt(i, new THREE.Color(0x9a6b45));
    P.denk.setColorAt(i, new THREE.Color([0xb59a6f, 0x8d7a58, 0x6f5d44][i % 3]));
    uzakInsan.setColorAt(i, a.renk);
  });

  // ——— Geometri: hayvan ———
  const kuvvetle = (geo: THREE.BufferGeometry, x: number, y: number, z: number) => geo.scale(x, y, z);
  const dBody = kuvvetle(new THREE.SphereGeometry(1, 12, 9), 0.5, 0.52, 1.25);
  const dHump = kuvvetle(new THREE.SphereGeometry(1, 8, 6), 0.27, 0.42, 0.34);
  const dNeck = new THREE.CapsuleGeometry(0.14, 0.95, 3, 6).translate(0, 0.55, 0);
  const dHead = kuvvetle(new THREE.SphereGeometry(1, 8, 6), 0.14, 0.15, 0.3);
  const dLeg = new THREE.CylinderGeometry(0.085, 0.06, 1.28, 6).translate(0, -0.64, 0);
  const dTail = new THREE.CylinderGeometry(0.03, 0.05, 0.6, 5).translate(0, -0.3, 0);
  const dSack = new THREE.CapsuleGeometry(0.21, 0.5, 3, 6);
  const dMat = new THREE.CapsuleGeometry(0.16, 0.9, 3, 6).rotateZ(PI / 2);
  const dUzak = mergeGeometries([kuvvetle(new THREE.SphereGeometry(1, 7, 5), 0.5, 0.55, 1.3).translate(0, 1.45, 0), new THREE.CapsuleGeometry(0.14, 0.8, 2, 5).translate(0, 2.0, 0.95), new THREE.BoxGeometry(0.4, 1.3, 1.2).translate(0, 0.65, 0)])!;
  const qBody = kuvvetle(new THREE.SphereGeometry(1, 9, 7), 0.17, 0.2, 0.42);
  const qNeck = new THREE.CapsuleGeometry(0.075, 0.32, 3, 5).translate(0, 0.2, 0);
  const qHead = kuvvetle(new THREE.SphereGeometry(1, 7, 5), 0.07, 0.08, 0.14);
  const qLeg = new THREE.CylinderGeometry(0.035, 0.026, 0.4, 5).translate(0, -0.2, 0);
  const qUzak = kuvvetle(new THREE.SphereGeometry(1, 6, 5), 0.18, 0.4, 0.5).translate(0, 0.38, 0);

  // hayvanlar
  const hayvanlar: Hayvan[] = [];
  const hv = (tur: Hayvan['tur'], x: number, y: number, hal: Hal, grupNo: number, yuk = false): Hayvan => {
    const h: Hayvan = {
      tur, x, y, yaw: 0, fx: 0, fy: 1, faz: rnd() * PI * 2, hiz: 1, hal, hx: x, hy: y, wx: x, wy: y, bekle: rnd() * 6, yuk, gorunur: true,
      renk: new THREE.Color(tur === 'deve' ? DEVE_RENK[Math.floor(rnd() * DEVE_RENK.length)] : tur === 'keci' ? [0x3a2e27, 0x7a5a3a, 0xd9d1c0, 0x5a4a3a][Math.floor(rnd() * 4)] : tur === 'koyun' ? [0xe8e1cf, 0xd9cfb8, 0xb9a98a][Math.floor(rnd() * 3)] : 0x8a8277),
      yukRenk: new THREE.Color([0xb59a6f, 0x8d7a58, 0x6f5d44, 0x9a4d3c][Math.floor(rnd() * 4)]),
      tohum: rnd(), s: tur === 'deve' ? 0.95 + rnd() * 0.1 : tur === 'esek' ? 1.5 : tur === 'koyun' ? 1.0 + rnd() * 0.1 : 0.88 + rnd() * 0.15, grup: grupNo,
    };
    hayvanlar.push(h);
    return h;
  };
  // Kervan: yük taşıyan beş deve, tek sıra; yol çarşının güneybatısından gelir
  const gelisYonu = g.kervanYon === undefined ? Math.atan2(-0.32, -0.95) : Math.atan2(Math.cos((g.kervanYon * PI) / 180), Math.sin((g.kervanYon * PI) / 180));
  const kervanBaslangic: [number, number] = [merkez[0] + Math.cos(gelisYonu) * 230, merkez[1] + Math.sin(gelisYonu) * 230];
  const kervanGiris: [number, number] = [merkez[0] + Math.cos(gelisYonu) * 52, merkez[1] + Math.sin(gelisYonu) * 52];
  for (let i = 0; i < 5; i++) hv('deve', kervanBaslangic[0] - Math.cos(gelisYonu) * i * 5, kervanBaslangic[1] - Math.sin(gelisYonu) * i * 5, 'yuru', 0, true).hiz = 1.25;
  const kervanDeve = hayvanlar.slice(0, 5);
  // Çarşıda çökmüş develer (yükleriyle) ve iki ayakta duran
  const yigin: [number, number] = [merkez[0] + carsi.tezgahlar[0].ux * 34 + 9, merkez[1] + carsi.tezgahlar[0].uy * 34 + 3];
  for (let i = 0; i < 5; i++) {
    const h = hv('deve', yigin[0] + (i % 3) * 5.5 - 5, yigin[1] + Math.floor(i / 3) * 5, 'coker', 1, true);
    h.yaw = rnd() * PI * 2;
  }
  for (let i = 0; i < 2; i++) {
    const k = kuyular[i % Math.max(1, kuyular.length)] ?? { x: 90, y: 60 };
    hv('deve', k.x + 6 + i * 3, k.y + 4, 'dur', 2);
  }
  // Küçükbaş sürüleri
  const surum = (tur: 'keci' | 'koyun', n: number, grupNo: number, tx: number, ty: number) => {
    let merk = { x: tx, y: ty };
    for (let t = 0; t < 200; t++) {
      if (bos(merk.x, merk.y, 4)) break;
      merk = { x: tx + (rnd() - 0.5) * 120, y: ty + (rnd() - 0.5) * 120 };
    }
    for (let i = 0; i < n; i++) {
      const h = hv(tur, merk.x + (rnd() - 0.5) * 12, merk.y + (rnd() - 0.5) * 12, 'otla', grupNo);
      h.hx = merk.x;
      h.hy = merk.y;
    }
  };
  surum('keci', 7, 3, 210, 140);
  surum('keci', 6, 4, -230, 70);
  surum('koyun', 7, 5, 150, -240);
  surum('koyun', 5, 6, -120, 230);
  // Mahalle hayvanları: evlerin önünde küçük sürüler, bağlı eşekler, yol başlarında çöken develer (oyuncuya yakın yeniden konumlanır)
  const mahalleEvi = (): { x: number; y: number } | null => {
    for (let t = 0; t < 60; t++) {
      const e = evler[Math.floor(rnd() * evler.length)];
      if (!e) return null;
      const a = (e.yon * PI) / 180;
      const x = e.x + Math.sin(a) * (e.en / 2 + 4.5);
      const y = e.y + Math.cos(a) * (e.en / 2 + 4.5);
      if (bos(x, y, 2.5)) return { x, y };
    }
    return null;
  };
  const mahalleHayvan0 = hayvanlar.length;
  for (let f = 0; f < 9; f++) {
    const m = mahalleEvi();
    if (!m) continue;
    const tur = f % 3 === 0 ? 'koyun' : 'keci';
    for (let i = 0; i < 4; i++) {
      const h = hv(tur, m.x + (rnd() - 0.5) * 6, m.y + (rnd() - 0.5) * 6, 'otla', 10 + f);
      h.hx = m.x;
      h.hy = m.y;
    }
  }
  for (let i = 0; i < 6; i++) {
    const m = mahalleEvi();
    if (m) hv('esek', m.x, m.y, 'dur', 30 + i, i % 2 === 0);
  }
  for (let i = 0; i < 4; i++) {
    const m = mahalleEvi();
    if (m) hv('deve', m.x, m.y, 'coker', 40 + i, i % 2 === 0).yaw = rnd() * PI * 2;
  }
  const mahalleHayvan1 = hayvanlar.length;
  (g.ekHayvan ?? []).forEach((e, i) => {
    const h = hv(e.tur, e.x, e.y, e.hal, 200 + i, e.yuk);
    h.yaw = ((e.yon ?? rnd() * 360) * PI) / 180;
  });
  // Eşekler: ikisi yükle çarşı yolunda gidip gelir, ikisi bağlı bekler
  for (let i = 0; i < 2; i++) {
    const h = hv('esek', merkez[0] + 18 + i * 3, merkez[1] + 20, 'yuru', 7, true);
    h.hiz = 1.0;
  }
  for (let i = 0; i < 2; i++) hv('esek', merkez[0] - 26 + i * 3, merkez[1] - 16, 'dur', 8);
  void mahalleHayvan0;
  void mahalleHayvan1;
  const M = hayvanlar.length;

  const Q = {
    gov: bez(dBody, false, M), hurc: bez(dHump, false, M), boyun: bez(dNeck, false, M), bas: bez(dHead, false, M),
    ayak: [bez(dLeg, false, M), bez(dLeg, false, M), bez(dLeg, false, M), bez(dLeg, false, M)], kuyruk: bez(dTail, false, M),
    cuvalL: bez(dSack, false, M), cuvalR: bez(dSack, false, M), hasir: bez(dMat, false, M),
    qGov: bez(qBody, false, M), qBoyun: bez(qNeck, false, M), qBas: bez(qHead, false, M), qAyak: [bez(qLeg, false, M), bez(qLeg, false, M), bez(qLeg, false, M), bez(qLeg, false, M)],
    qYuk: bez(dSack, false, M),
  };
  const uzakDeve = bez(dUzak, false, M);
  uzakDeve.castShadow = false;
  uzakDeve.userData.golgeYok = true;
  const uzakKucuk = bez(qUzak, false, M);
  uzakKucuk.castShadow = false;
  uzakKucuk.userData.golgeYok = true;
  hayvanlar.forEach((h, i) => {
    const deve = h.tur === 'deve';
    if (deve) {
      for (const m of [Q.gov, Q.hurc, Q.boyun, Q.bas, Q.kuyruk, ...Q.ayak]) m.setColorAt(i, h.renk);
      Q.cuvalL.setColorAt(i, h.yukRenk);
      Q.cuvalR.setColorAt(i, h.yukRenk);
      Q.hasir.setColorAt(i, new THREE.Color(0x7d6a49));
      uzakDeve.setColorAt(i, h.renk);
    } else {
      for (const m of [Q.qGov, Q.qBoyun, Q.qBas, ...Q.qAyak]) m.setColorAt(i, h.renk);
      Q.qYuk.setColorAt(i, h.yukRenk);
      uzakKucuk.setColorAt(i, h.renk);
    }
    // kullanılmayan örnek renkleri de dolu olsun (instanceColor tamponu oluşsun)
    for (const m of [Q.cuvalL, Q.cuvalR, Q.hasir, Q.qYuk, Q.gov, Q.qGov]) if (!m.instanceColor) m.setColorAt(i, h.renk);
  });

  // ——— Kuyu ve ocak nesneleri (hayat izi: ip, kova, köz) ———
  const kuyuGrup = new THREE.Group();
  const taskMat = new THREE.MeshStandardMaterial({ color: 0x8a8277, roughness: 1, flatShading: true });
  const tahtaMat = new THREE.MeshStandardMaterial({ color: 0x5b4630, roughness: 1 });
  const ipMat = new THREE.MeshStandardMaterial({ color: 0xa08a60, roughness: 1 });
  const kovaMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2e, roughness: 0.9 });
  const sular = new THREE.MeshStandardMaterial({ color: 0x1a2a2e, roughness: 0.2, metalness: 0 });
  const kovalar: { kova: THREE.Mesh; ip: THREE.Mesh; x: number; y: number; z: number; ph: number }[] = [];
  const KUYU_H = 1.5;
  for (const k of kuyular) {
    const h = yer(k.x, k.y);
    const p = new THREE.Group();
    p.position.set(k.x, h, -k.y);
    const halka = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.6, 10, 1, true), taskMat);
    halka.position.y = 0.3;
    halka.material.side = THREE.DoubleSide;
    const su = new THREE.Mesh(new THREE.CircleGeometry(0.85, 10), sular);
    su.rotation.x = -PI / 2;
    su.position.y = 0.05;
    for (const sx of [-1, 1]) {
      const d = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, KUYU_H + 0.6, 5), tahtaMat);
      d.position.set(sx * 0.95, (KUYU_H + 0.6) / 2, 0);
      p.add(d);
    }
    const kiris = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.1, 5), tahtaMat);
    kiris.rotation.z = PI / 2;
    kiris.position.y = KUYU_H + 0.6;
    const ip = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 4), ipMat);
    const kova = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.1, 0.24, 8), kovaMat);
    p.add(halka, su, kiris, ip, kova);
    p.traverse((o) => ((o as THREE.Mesh).isMesh ? ((o as THREE.Mesh).castShadow = true) : 0));
    kuyuGrup.add(p);
    kovalar.push({ kova, ip, x: k.x, y: k.y, z: h, ph: 0 });
    engeller.push({ tur: 'daire', x: k.x, y: k.y, r: 1.0 });
  }
  grup.add(kuyuGrup);
  const komurMat = new THREE.MeshStandardMaterial({ color: 0x2a1c14, roughness: 1, emissive: 0xff5a1a, emissiveIntensity: 0.2 });
  const ocakGrup = new THREE.Group();
  for (const o of ocaklar) {
    const h = yer(o.x, o.y);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * PI * 2;
      const t = new THREE.Mesh(new THREE.DodecahedronGeometry(0.17, 0), taskMat);
      t.position.set(o.x + Math.cos(a) * 0.55, h + 0.1, -(o.y + Math.sin(a) * 0.55));
      t.castShadow = true;
      ocakGrup.add(t);
    }
    const komur = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.42, 0.1, 8), komurMat);
    komur.position.set(o.x, h + 0.06, -o.y);
    ocakGrup.add(komur);
    const l = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.5, 6), new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0 }));
    l.position.set(o.x, h + 0.35, -o.y);
    l.userData.alev = true;
    ocakGrup.add(l);
    engeller.push({ tur: 'daire', x: o.x, y: o.y, r: 0.75 });
  }
  grup.add(ocakGrup);

  // ——— Ajan yönetimi ———
  const yerlestir = (a: Ajan, x: number, y: number, fx: number, fy: number) => {
    a.x = x;
    a.y = y;
    const d = Math.hypot(fx, fy) || 1;
    a.fx = fx / d;
    a.fy = fy / d;
  };
  let saat = 8;
  const golgeNoktasi = (rn: number): { x: number; y: number; fx: number; fy: number } => {
    const gv = g.gunes();
    let sx = -gv.x;
    let sy = gv.z; // ENU: kuzey = −z, gölge yönü = −güneş yönü → (−gv.x, −(−gv.z)) = (−gv.x, gv.z)
    const l = Math.hypot(sx, sy) || 1;
    sx /= l;
    sy /= l;
    const c = golgeAdaylari[Math.floor(rn * golgeAdaylari.length) % golgeAdaylari.length];
    const x = c.x + sx * c.h;
    const y = c.y + sy * c.h;
    return { x, y, fx: -sx, fy: -sy };
  };

  function ata(a: Ajan, ogle: boolean) {
    const r = a.rol;
    a.tasiyor = false;
    a.yuk = false;
    a.bekle = 0;
    if (r === 'tavaf') {
      a.act = 'tavaf';
      return;
    }
    if (r === 'satici') {
      const t = tez[a.ref];
      // satıcı masanın arkasında, ön yüze bakar
      yerlestir(a, t.x - t.fx * 0.9 + t.ux * ((a.i % 3) - 1) * 0.5, t.y - t.fy * 0.9 + t.uy * ((a.i % 3) - 1) * 0.5, t.fx, t.fy);
      a.act = ogle || saat >= 18 ? (ogle ? 'otur' : 'sat') : 'sat';
      return;
    }
    if (r === 'musteri') {
      if (ogle) {
        const t = tez[a.ref];
        yerlestir(a, t.x + t.fx * 2.9 + t.ux * ((a.i % 4) - 1.5) * 1.1, t.y + t.fy * 2.9 + t.uy * ((a.i % 4) - 1.5) * 1.1, -t.fx, -t.fy);
        a.act = 'otur';
        return;
      }
      const t = tez[a.ref];
      yerlestir(a, t.x + t.fx * 2.2 + t.ux * ((a.i % 5) - 2) * 0.9, t.y + t.fy * 2.2 + t.uy * ((a.i % 5) - 2) * 0.9, -t.fx, -t.fy);
      a.act = 'pazar';
      a.bekle = 4 + a.tohum * 14;
      return;
    }
    if (r === 'suCeken') {
      const k = kuyular[a.ref];
      if (!k) {
        a.gorunur = false;
        return;
      }
      const ang = 0.9 + a.i * 1.7;
      yerlestir(a, k.x + Math.cos(ang) * 1.6, k.y + Math.sin(ang) * 1.6, -Math.cos(ang), -Math.sin(ang));
      a.act = 'cek';
      kovalar[a.ref].ph = a.tohum * 8;
      return;
    }
    if (r === 'suTasiyan') {
      const k = kuyular[a.ref];
      if (!k) {
        a.gorunur = false;
        return;
      }
      const t = a.tohum;
      yerlestir(a, k.x + (a.hx - k.x) * t, k.y + (a.hy - k.y) * t, a.hx - k.x, a.hy - k.y);
      a.act = 'tasi';
      a.tasiyor = true;
      a.wx = a.hx;
      a.wy = a.hy;
      return;
    }
    if (r === 'ocak') {
      const o = ocaklar[a.ref];
      if (!o) {
        a.gorunur = false;
        return;
      }
      const ang = a.i * 2.1 + 0.4;
      yerlestir(a, o.x + Math.cos(ang) * 1.5, o.y + Math.sin(ang) * 1.5, -Math.cos(ang), -Math.sin(ang));
      a.act = 'ocak';
      return;
    }
    if (r === 'yukcu') {
      if (ogle) {
        yerlestir(a, yigin[0] - 2 + a.i * 1.3, yigin[1] - 4 - (a.i % 2) * 1.5, 0, 1);
        a.act = 'otur';
        return;
      }
      yerlestir(a, yigin[0] + (a.i % 3) * 3.5 - 4, yigin[1] - 3.2 + Math.floor(a.i / 3) * 0.5, 0.2, 1);
      a.act = 'indir';
      a.yuk = true;
      return;
    }
    if (r === 'develci') {
      const dv = a.i < 2 ? kervanDeve[a.i === 0 ? 0 : 4] : hayvanlar[5 + ((a.i - 2) % 5)];
      if (a.i < 2) {
        a.act = 'develci';
        yerlestir(a, dv.x, dv.y, dv.fx, dv.fy);
        return;
      }
      a.act = ogle ? 'otur' : 'dur';
      yerlestir(a, dv.x + 1.4, dv.y + 1.4, -1, -1);
      return;
    }
    if (r === 'cocuk' || r === 'gezgin') {
      if (ogle) {
        const gn = golgeNoktasi((a.tohum * 997 + a.i * 0.173) % 1);
        yerlestir(a, gn.x + (a.i % 3) * 0.7, gn.y, gn.fx, gn.fy);
        a.act = 'golge';
        return;
      }
      yerlestir(a, a.hx, a.hy, rnd() - 0.5, rnd() - 0.5);
      a.act = r === 'cocuk' ? 'kos' : 'yuru';
      a.wx = a.hx;
      a.wy = a.hy;
      a.bekle = 0.1;
    }
  }

  let oncekiOgle = false;
  let ilkAta = true;
  let carsiAcik = true;
  let doluK = 1;
  let suK = 1;
  const CARSI_ROLLERI: Rol[] = ['satici', 'musteri', 'yukcu', 'develci'];
  function saatAyarla(s: number) {
    saat = ((s % 24) + 24) % 24;
    const ogle = ogleMi(saat);
    if (ogle !== oncekiOgle || ilkAta) {
      for (const a of ajanlar) if (ogle || oncekiOgle || ilkAta) ata(a, ogle);
      oncekiOgle = ogle;
      ilkAta = false;
    }
    for (const a of ajanlar) {
      const gor = (doluK === 1 && suK === 1 ? gorunurMu(a.rol, a.esik, saat) : a.esik < yogunluk(a.rol, saat) * (a.rol === 'suCeken' || a.rol === 'suTasiyan' ? doluK * suK : doluK) - 1e-9) && (carsiAcik || !CARSI_ROLLERI.includes(a.rol));
      if (gor && !a.gorunur) ata(a, ogle);
      a.gorunur = gor && !(a.rol === 'suCeken' || a.rol === 'suTasiyan' ? !kuyular[a.ref] : false);
    }
    // öğleden önce/sonra gölge noktaları güneşe göre tazelensin
    if (ogle) for (const a of ajanlar) if (a.act === 'golge') ata(a, true);
  }

  // ——— Hareket ———
  const tmp: Engel[] = [];
  /** Hedefe doğru yürür; engellerden kayarak kaçar; oyuncudan yol verir. Varınca true. */
  function git(a: { x: number; y: number; fx: number; fy: number }, tx: number, ty: number, hiz: number, dt: number, oy: { x: number; y: number }, yolVer = true): boolean {
    const dx = tx - a.x;
    const dy = ty - a.y;
    const d = Math.hypot(dx, dy);
    if (d < 0.35) return true;
    let vx = (dx / d) * hiz;
    let vy = (dy / d) * hiz;
    if (yolVer) {
      const ox = a.x - oy.x;
      const oyy = a.y - oy.y;
      const od = Math.hypot(ox, oyy);
      if (od < 2.6 && od > 1e-3) {
        const k = (2.6 - od) * 1.1;
        // oyuncudan uzaklaşan ve yan basan bileşen
        vx += (ox / od) * k + (-oyy / od) * k * 0.6;
        vy += (oyy / od) * k + (ox / od) * k * 0.6;
      }
    }
    let nx = a.x + vx * dt;
    let ny = a.y + vy * dt;
    for (const e of izgara.yakin(nx, ny)) [nx, ny] = engeldenCikar(nx, ny, e, 0.4);
    [nx, ny] = yasaktanCikar(nx, ny, yasak, 0.4);
    const mx = nx - a.x;
    const my = ny - a.y;
    const ml = Math.hypot(mx, my);
    if (ml > 1e-6) {
      const k = Math.min(1, dt * 6);
      a.fx += (mx / ml - a.fx) * k;
      a.fy += (my / ml - a.fy) * k;
      const fl = Math.hypot(a.fx, a.fy) || 1;
      a.fx /= fl;
      a.fy /= fl;
    }
    a.x = nx;
    a.y = ny;
    return false;
  }
  const rastgeleYakin = (a: Ajan, r: number) => {
    for (let t = 0; t < 12; t++) {
      const ang = rnd() * PI * 2;
      const rr = 6 + rnd() * r;
      const x = a.hx + Math.cos(ang) * rr;
      const y = a.hy + Math.sin(ang) * rr;
      if (bos(x, y, 1.2)) return [x, y] as const;
    }
    return [a.hx, a.hy] as const;
  };

  let tavafT = 0;
  let kervanDurum: 'gel' | 'coker' | 'git' | 'bekle' = 'gel';
  let kervanSay = 0;
  function ajanTik(a: Ajan, dt: number, oy: { x: number; y: number }) {
    if (!a.gorunur || dt <= 0) return;
    const sureli = (s: number) => (a.bekle -= dt) <= 0 && s >= 0;
    switch (a.act) {
      case 'tavaf': {
        const t = tavafYeri(a.i, SAYI.tavaf, tavafT, a.cocuk ? 0.9 : 1);
        a.x = t.x;
        a.y = t.y;
        a.fx = t.dx;
        a.fy = t.dy;
        a.faz += dt * 3.1;
        break;
      }
      case 'yuru':
      case 'kos': {
        const hiz = a.act === 'kos' ? 3.2 : 1.15 + a.tohum * 0.3;
        if (a.bekle > 0) {
          a.bekle -= dt;
          break;
        }
        if (git(a, a.wx, a.wy, hiz, dt, oy)) {
          if (a.rol === 'musteri') {
            // tezgâha vardı: yüzünü tezgâha çevirip pazarlık eder, sonra başka tezgâha geçer
            const t = tez[a.ref];
            a.act = 'pazar';
            a.fx = -t.fx;
            a.fy = -t.fy;
            a.bekle = 6 + rnd() * 16;
            break;
          }
          const [x, y] = rastgeleYakin(a, a.act === 'kos' ? 26 : 70);
          a.wx = x;
          a.wy = y;
          a.bekle = a.act === 'kos' ? rnd() * 0.8 : 1 + rnd() * 4;
        }
        a.faz += dt * hiz * (a.act === 'kos' ? 4.2 : 4.6);
        break;
      }
      case 'pazar': {
        a.faz += dt;
        if (sureli(0)) {
          // başka tezgâha geç
          const s = Math.floor(rnd() * tez.length);
          const t = tez[s];
          a.wx = t.x + t.fx * 2.2 + t.ux * ((a.i % 5) - 2) * 0.9;
          a.wy = t.y + t.fy * 2.2 + t.uy * ((a.i % 5) - 2) * 0.9;
          a.ref = s;
          a.act = 'yuru';
          a.tasiyor = false;
          a.hx = merkez[0];
          a.hy = merkez[1];
          a.bekle = 0;
          a.tohum = rnd();
        }
        break;
      }
      case 'tasi': {
        const hizT = 1.05;
        if (git(a, a.wx, a.wy, hizT, dt, oy)) {
          // evden kuyuya ya da kuyudan eve
          const k = kuyular[a.ref];
          if (k) {
            const kuyudaMi = Math.hypot(a.x - k.x, a.y - k.y) < 3;
            a.tasiyor = kuyudaMi;
            a.wx = kuyudaMi ? a.hx : k.x + 1.4;
            a.wy = kuyudaMi ? a.hy : k.y + 0.2;
            a.bekle = 1.5;
          }
        }
        a.faz += dt * hizT * 5.2;
        break;
      }
      case 'develci': {
        const dv = kervanDeve[a.i === 0 ? 0 : 4];
        const off = a.i === 0 ? 2.3 : -2.6;
        const hf = Math.hypot(dv.fx, dv.fy) || 1;
        a.x = dv.x + (dv.fx / hf) * off + (-dv.fy / hf) * 1.2;
        a.y = dv.y + (dv.fy / hf) * off + (dv.fx / hf) * 1.2;
        a.fx = dv.fx;
        a.fy = dv.fy;
        a.faz = dv.faz + 0.6;
        a.hiz = dv.hal === 'yuru' ? 1 : 0;
        break;
      }
      case 'cek':
        a.faz += dt;
        break;
      default:
        a.faz += dt;
    }
  }

  // Hayvan hareketi
  function hayvanTik(h: Hayvan, dt: number, oy: { x: number; y: number }) {
    if (dt <= 0) return;
    h.faz += dt;
    if (h.tur === 'deve' && h.grup === 0) return; // kervan ayrı yürür
    if (h.hal === 'otla' || h.hal === 'yuru') {
      if (h.bekle > 0) {
        h.bekle -= dt;
        h.hal = h.grup >= 3 && h.grup <= 6 ? 'otla' : 'dur';
        return;
      }
      h.hal = 'yuru';
      const hiz = h.tur === 'esek' ? 1.1 : 0.7 + h.tohum * 0.3;
      if (git(h, h.wx, h.wy, hiz, dt, oy, false)) {
        h.bekle = 3 + rnd() * 8;
        for (let t = 0; t < 8; t++) {
          const ang = rnd() * PI * 2;
          const rr = 3 + rnd() * (h.tur === 'esek' ? 30 : 16);
          const x = h.hx + Math.cos(ang) * rr;
          const y = h.hy + Math.sin(ang) * rr;
          if (bos(x, y, 1)) {
            h.wx = x;
            h.wy = y;
            break;
          }
        }
      }
    }
  }
  function kervanTik(dt: number) {
    if (dt <= 0) return;
    const ilk = kervanDeve[0];
    if (kervanDurum === 'gel' || kervanDurum === 'git') {
      const hedef = kervanDurum === 'gel' ? kervanGiris : kervanBaslangic;
      const dx = hedef[0] - ilk.x;
      const dy = hedef[1] - ilk.y;
      const d = Math.hypot(dx, dy);
      if (d < 1.2) {
        if (kervanDurum === 'gel') {
          kervanDurum = 'coker';
          kervanSay = 0;
          kervanDeve.forEach((k) => (k.hal = 'coker'));
        } else {
          kervanDurum = 'bekle';
          kervanSay = 0;
          kervanDeve.forEach((k) => (k.hal = 'dur'));
        }
        return;
      }
      ilk.hal = 'yuru';
      const hiz = 1.25;
      const ux = dx / d;
      const uy = dy / d;
      ilk.fx += (ux - ilk.fx) * Math.min(1, dt * 1.5);
      ilk.fy += (uy - ilk.fy) * Math.min(1, dt * 1.5);
      const fl = Math.hypot(ilk.fx, ilk.fy) || 1;
      ilk.fx /= fl;
      ilk.fy /= fl;
      ilk.x += ilk.fx * hiz * dt;
      ilk.y += ilk.fy * hiz * dt;
      // gerisi önündekini 5 m geriden izler
      for (let i = 1; i < kervanDeve.length; i++) {
        const o = kervanDeve[i - 1];
        const k = kervanDeve[i];
        k.hal = 'yuru';
        const ddx = o.x - k.x;
        const ddy = o.y - k.y;
        const dd = Math.hypot(ddx, ddy) || 1;
        if (dd > 5) {
          k.fx += (ddx / dd - k.fx) * Math.min(1, dt * 2);
          k.fy += (ddy / dd - k.fy) * Math.min(1, dt * 2);
          const l = Math.hypot(k.fx, k.fy) || 1;
          k.fx /= l;
          k.fy /= l;
          const v = hiz * Math.min(1.4, dd / 5);
          k.x += k.fx * v * dt;
          k.y += k.fy * v * dt;
        }
      }
    } else if (kervanDurum === 'coker') {
      kervanSay += dt;
      if (kervanSay > 20) kervanDeve.forEach((k) => (k.yuk = false)); // yük indi
      if (kervanSay > 38) {
        kervanDurum = 'git';
        kervanDeve.forEach((k) => (k.hal = 'yuru'));
      }
    } else {
      kervanSay += dt;
      if (kervanSay > 25) {
        kervanDurum = 'gel';
        // başa dönüp yeniden yüklenir
        kervanDeve.forEach((k, i) => {
          k.yuk = true;
          k.x = kervanBaslangic[0] - Math.cos(gelisYonu) * i * 5;
          k.y = kervanBaslangic[1] - Math.sin(gelisYonu) * i * 5;
          k.fx = -Math.cos(gelisYonu);
          k.fy = -Math.sin(gelisYonu);
        });
      }
    }
  }
  kervanDeve.forEach((k) => {
    k.fx = -Math.cos(gelisYonu);
    k.fy = -Math.sin(gelisYonu);
  });

  // ——— Poz ———
  const MT1 = new THREE.Matrix4();
  const MT2 = new THREE.Matrix4();
  const MT3 = new THREE.Matrix4();
  const root = new THREE.Matrix4();
  const loc = new THREE.Matrix4();
  const mat = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e3 = new THREE.Euler();
  const v3 = new THREE.Vector3();
  const s3 = new THREE.Vector3();
  const pose = { y: 0, lean: 0, lx: 0, rx: 0, alx: 0, arx: 0, alz: 0.06, arz: 0.06, sy: 1, bak: 0, kap: false, denk: false, denkY: 1, denkZ: -0.2, bacZ: 0.04 };
  const YAKIN = 90;

  function insanPoz(a: Ajan, t: number) {
    const p = pose;
    p.y = 0;
    p.lean = 0.03;
    p.lx = p.rx = p.alx = p.arx = 0;
    p.alz = p.arz = 0.07;
    p.sy = 1;
    p.bak = 0;
    p.kap = false;
    p.denk = false;
    p.bacZ = 0.04;
    const f = a.faz;
    switch (a.act) {
      case 'yuru':
      case 'tavaf':
      case 'kos':
      case 'develci': {
        const bekliyor = a.act === 'yuru' && a.bekle > 0;
        const K = a.act === 'kos' ? 0.95 : a.act === 'tavaf' ? 0.34 : 0.55;
        const hareket = bekliyor ? 0 : a.act === 'develci' ? a.hiz : 1;
        const s = Math.sin(f) * K * hareket;
        p.lx = s;
        p.rx = -s;
        p.alx = -s * 0.75;
        p.arx = s * 0.75;
        p.y = Math.abs(Math.sin(f)) * (a.act === 'kos' ? 0.07 : 0.025) * hareket;
        p.lean = a.act === 'kos' ? 0.14 : 0.04;
        if (a.act === 'kos') {
          p.alx -= 0.5;
          p.arx -= 0.5;
        }
        if (a.act === 'develci') p.arx = -0.9;
        if (!hareket) {
          p.alx = Math.sin(t * 1.2 + a.tohum * 6) * 0.04;
          p.arx = -p.alx;
        }
        break;
      }
      case 'dur':
        p.alx = Math.sin(t * 1.3 + a.tohum * 6) * 0.05;
        p.arx = -p.alx;
        break;
      case 'sat': {
        p.arx = -0.7 + Math.sin(t * 0.9 + a.tohum * 6) * 0.35;
        p.alx = -0.35 + Math.sin(t * 0.6 + a.tohum * 3) * 0.2;
        p.lean = 0.07;
        p.bak = Math.sin(t * 0.5 + a.tohum * 5) * 0.2;
        break;
      }
      case 'pazar': {
        const e = a.inme;
        void e;
        p.arx = -0.55 + Math.sin(t * 1.7 + a.tohum * 8) * 0.42;
        p.alx = Math.sin(t * 0.8 + a.tohum * 4) * 0.12;
        p.lean = 0.05 + Math.sin(t * 0.6 + a.tohum * 3) * 0.03;
        p.bak = Math.sin(t * 0.7 + a.tohum * 9) * 0.3;
        break;
      }
      case 'otur':
      case 'golge':
      case 'ocak': {
        p.sy = 0.78;
        p.y = -0.3;
        p.lx = p.rx = -1.42;
        p.bacZ = 0.32;
        p.lean = a.act === 'ocak' ? 0.13 : a.act === 'golge' ? -0.08 : 0.02;
        if (a.act === 'ocak') {
          p.alx = -0.95;
          p.arx = -0.95 + Math.sin(t * 0.7 + a.tohum * 7) * 0.25;
        } else {
          p.alx = -0.5;
          p.arx = -0.5;
          p.bak = Math.sin(t * 0.4 + a.tohum * 5) * 0.25;
        }
        break;
      }
      case 'cek': {
        const u = (t * 0.22 + a.tohum) % 1; // 0…1 bir çekiş+boşaltma+salma döngüsü
        const d = (kovalar[a.ref]?.ph ?? 0) + t;
        const faz = (d % 8) / 8;
        void u;
        if (faz < 0.62) {
          const s2 = Math.sin(d * 5.2);
          p.lean = -0.2;
          p.alx = -1.15 + s2 * 0.6;
          p.arx = -1.15 - s2 * 0.6;
          p.lx = 0.1;
          p.rx = -0.1;
          p.y = -0.03;
        } else if (faz < 0.82) {
          p.lean = 0.35;
          p.alx = p.arx = -1.25;
        } else {
          p.lean = 0.12;
          p.alx = p.arx = -0.6;
        }
        p.bacZ = 0.2;
        break;
      }
      case 'tasi': {
        const hareket = a.bekle > 0 ? 0 : 1;
        const s = Math.sin(f) * 0.42 * hareket;
        p.lx = s;
        p.rx = -s;
        p.y = Math.abs(Math.sin(f)) * 0.02 * hareket;
        if (a.tasiyor) {
          p.kap = true;
          p.alx = p.arx = -2.65;
          p.alz = 0.42;
          p.arz = 0.42;
        } else {
          p.alx = -s * 0.7;
          p.arx = s * 0.7;
        }
        break;
      }
      case 'indir': {
        const c = (t * 0.17 + a.tohum) % 1;
        const eg = 0.5 + 0.5 * Math.sin(c * PI * 2 - 1.57);
        p.lean = 0.12 + eg * 0.62;
        p.alx = p.arx = -1.3 - eg * 0.3;
        p.denk = true;
        p.denkY = 1.0 - eg * 0.72;
        p.denkZ = 0.42;
        p.lx = 0.2 * eg;
        p.rx = -0.25 * eg;
        break;
      }
    }
  }

  const kokAyarla = (x: number, z: number, yaw: number, s: number, y: number) => {
    q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, yaw);
    v3.set(x, y, z);
    s3.set(s, s, s);
    root.compose(v3, q, s3);
  };
  const yerelAyarla = (px: number, py: number, pz: number, rx: number, rz: number, ry = 0) => {
    e3.set(rx, ry, rz, 'XYZ');
    q.setFromEuler(e3);
    v3.set(px, py, pz);
    s3.set(1, 1, 1);
    loc.compose(v3, q, s3);
  };
  const yaz = (m: THREE.InstancedMesh, i: number) => {
    mat.multiplyMatrices(root, loc);
    m.setMatrixAt(i, mat);
  };

  function insanCiz(a: Ajan, i: number, yakin: boolean, t: number) {
    const gy = yer(a.x, a.y);
    const yaw = Math.atan2(a.fx, -a.fy);
    if (!yakin) {
      kokAyarla(a.x, -a.y, yaw, a.s, gy + (a.act === 'otur' || a.act === 'golge' || a.act === 'ocak' ? -0.25 : 0));
      loc.identity();
      yaz(uzakInsan, i);
      for (const m of Object.values(P)) m.setMatrixAt(i, SIFIR);
      return;
    }
    uzakInsan.setMatrixAt(i, SIFIR);
    insanPoz(a, t);
    const p = pose;
    kokAyarla(a.x, -a.y, yaw + p.bak * 0, a.s, gy + p.y * a.s);
    const drop = 1.14 * (1 - p.sy);
    // gövde parçaları: kalçada öne eğilir
    const eg = p.lean;
    const govdeYerel = (py: number, rx = 0, rz = 0, px = 0, pz = 0) => {
      // kalça pivotu y=0.62: önce yerel, sonra eğim
      e3.set(eg, 0, 0, 'XYZ');
      q.setFromEuler(e3);
      v3.set(0, 0.62, 0);
      s3.set(1, 1, 1);
      MT1.compose(v3, q, s3).multiply(MT2.makeTranslation(0, -0.62, 0));
      e3.set(rx, 0, rz, 'XYZ');
      q.setFromEuler(e3);
      v3.set(px, py, pz);
      MT3.compose(v3, q, s3);
      loc.copy(MT1).multiply(MT3);
    };
    // robe ve ridâ: sy ölçeği hemden
    const robeSkala = new THREE.Matrix4().makeTranslation(0, 0.36, 0).multiply(new THREE.Matrix4().makeScale(1, p.sy, 1)).multiply(new THREE.Matrix4().makeTranslation(0, -0.36, 0));
    govdeYerel(0);
    loc.multiply(robeSkala);
    yaz(P.robe, i);
    if (a.rida) yaz(P.rida, i);
    else P.rida.setMatrixAt(i, SIFIR);
    // baş ve başlık
    govdeYerel(-drop);
    // bakış dönüşü (başı hafif çevir)
    const bakis = new THREE.Matrix4().makeTranslation(0, 1.55 - drop * 0, 0).multiply(new THREE.Matrix4().makeRotationY(p.bak)).multiply(new THREE.Matrix4().makeTranslation(0, -1.55, 0));
    loc.multiply(bakis);
    yaz(P.bas, i);
    if (a.bas === 0) yaz(P.sarik, i);
    else P.sarik.setMatrixAt(i, SIFIR);
    if (a.bas === 1) yaz(P.ortu, i);
    else P.ortu.setMatrixAt(i, SIFIR);
    // kollar
    govdeYerel(1.4 - drop, p.alx, -p.alz, -0.21, 0);
    yaz(P.kolL, i);
    govdeYerel(1.4 - drop, p.arx, p.arz, 0.21, 0);
    yaz(P.kolR, i);
    // bacaklar
    yerelAyarla(-0.09, 0.62, 0, p.lx, -p.bacZ);
    yaz(P.bacL, i);
    yerelAyarla(0.09, 0.62, 0, p.rx, p.bacZ);
    yaz(P.bacR, i);
    // yük
    if (p.kap) {
      govdeYerel(1.7 - drop * 0);
      yaz(P.kap, i);
    } else P.kap.setMatrixAt(i, SIFIR);
    if (p.denk) {
      yerelAyarla(0, p.denkY, p.denkZ, 0, 0);
      yaz(P.denk, i);
    } else P.denk.setMatrixAt(i, SIFIR);
  }

  function hayvanCiz(h: Hayvan, i: number, yakin: boolean, t: number) {
    const gy = yer(h.x, h.y);
    const yaw = Math.atan2(h.fx, -h.fy);
    const deve = h.tur === 'deve';
    const kapat = (liste: THREE.InstancedMesh[]) => liste.forEach((m) => m.setMatrixAt(i, SIFIR));
    const depo = deve ? [Q.gov, Q.hurc, Q.boyun, Q.bas, Q.kuyruk, ...Q.ayak, Q.cuvalL, Q.cuvalR, Q.hasir] : [Q.qGov, Q.qBoyun, Q.qBas, ...Q.qAyak, Q.qYuk];
    if (!yakin) {
      kokAyarla(h.x, -h.y, yaw, h.tur === 'deve' ? h.s : h.s, gy + (deve && h.hal === 'coker' ? -0.93 : 0)); // çöken devenin karnı yerde
      loc.identity();
      yaz(deve ? uzakDeve : uzakKucuk, i);
      (deve ? uzakKucuk : uzakDeve).setMatrixAt(i, SIFIR);
      kapat(depo);
      return;
    }
    (deve ? uzakDeve : uzakKucuk).setMatrixAt(i, SIFIR);
    const yuruyor = h.hal === 'yuru';
    const f = h.faz * (deve ? 3.0 : 5.2);
    if (deve) {
      const coker = h.hal === 'coker';
      kokAyarla(h.x, -h.y, yaw, h.s, gy);
      const bob = yuruyor ? Math.sin(f * 2) * 0.03 : Math.sin(t * 1.1 + h.tohum * 6) * 0.01;
      const gy2 = coker ? 0.46 : 1.45;
      yerelAyarla(0, gy2 + bob, 0, 0, yuruyor ? Math.sin(f) * 0.03 : 0);
      yaz(Q.gov, i);
      yerelAyarla(0, gy2 + 0.5 + bob, -0.15, 0, 0);
      yaz(Q.hurc, i);
      const mg = h.hal === 'dur' || coker ? Math.sin(t * 0.8 + h.tohum * 7) * 0.12 : Math.sin(f) * 0.07;
      yerelAyarla(0, gy2 + 0.15 + bob, 1.0, (coker ? 0.28 : 0.95) + mg, 0);
      yaz(Q.boyun, i);
      const bt = (coker ? 0.28 : 0.95) + mg;
      yerelAyarla(0, gy2 + 0.15 + bob + 0.95 * Math.cos(bt) * 0.99 + 0.02, 1.0 + 0.95 * Math.sin(bt) + 0.18, 0.55 + (coker ? 0.1 : 0), 0);
      yaz(Q.bas, i);
      yerelAyarla(0, gy2 + 0.1 + bob, -1.25, (coker ? 1.1 : 0.25) + Math.sin(t * 2.2 + h.tohum * 5) * 0.12, 0);
      yaz(Q.kuyruk, i);
      const lz = [0.72, -0.78, 0.72, -0.78];
      const lx = [-0.29, -0.29, 0.29, 0.29];
      for (let k = 0; k < 4; k++) {
        if (coker) {
          yerelAyarla(lx[k] * 1.25, 0.14, lz[k] * 0.6, -1.52, 0);
          loc.multiply(new THREE.Matrix4().makeScale(1, 0.55, 1));
        } else {
          // deve yürüyüşü: aynı yandaki iki ayak birlikte (yan adım)
          const ph = (k < 2 ? 1 : -1) * Math.sin(f) * (yuruyor ? 0.42 : 0);
          yerelAyarla(lx[k], gy2 - 0.2 + bob, lz[k], ph, 0);
        }
        yaz(Q.ayak[k], i);
      }
      if (h.yuk) {
        yerelAyarla(-0.62, gy2 + 0.35 + bob, 0, 0, 0);
        yaz(Q.cuvalL, i);
        yerelAyarla(0.62, gy2 + 0.35 + bob, 0, 0, 0);
        yaz(Q.cuvalR, i);
        yerelAyarla(0, gy2 + 0.92 + bob, -0.15, 0, 0);
        yaz(Q.hasir, i);
      } else kapat([Q.cuvalL, Q.cuvalR, Q.hasir]);
      return;
    }
    // küçükbaş ve eşek
    const sc = h.s * (h.tur === 'koyun' ? 1.05 : 1);
    kokAyarla(h.x, -h.y, yaw, sc, gy);
    const bacBoy = 0.4;
    const bob = yuruyor ? Math.abs(Math.sin(f)) * 0.025 : 0;
    yerelAyarla(0, bacBoy + 0.17 + bob, 0, 0, 0);
    if (h.tur === 'koyun') loc.multiply(new THREE.Matrix4().makeScale(1.15, 1.1, 1.05));
    yaz(Q.qGov, i);
    const otla = h.hal === 'otla';
    const bn = otla ? -0.2 + Math.sin(t * 1.4 + h.tohum * 6) * 0.08 : 0.85 + Math.sin(f) * 0.05;
    yerelAyarla(0, bacBoy + 0.25 + bob, 0.34, bn + (otla ? 0 : 0), 0);
    yaz(Q.qBoyun, i);
    const hy = bacBoy + 0.25 + bob + Math.cos(bn) * 0.5;
    const hz = 0.34 + Math.sin(bn) * 0.5;
    yerelAyarla(0, hy, hz + 0.1, 0.5, 0);
    yaz(Q.qBas, i);
    const lz = [0.28, -0.28, 0.28, -0.28];
    const lx = [-0.12, -0.12, 0.12, 0.12];
    for (let k = 0; k < 4; k++) {
      const ph = (k === 0 || k === 3 ? 1 : -1) * Math.sin(f) * (yuruyor ? 0.5 : 0); // çapraz adım
      yerelAyarla(lx[k], bacBoy, lz[k], ph, 0);
      yaz(Q.qAyak[k], i);
    }
    if (h.yuk && h.tur === 'esek') {
      yerelAyarla(0, bacBoy + 0.4 + bob, -0.02, 0, 0);
      loc.multiply(new THREE.Matrix4().makeScale(1.5, 0.8, 1.3));
      yaz(Q.qYuk, i);
    } else kapat([Q.qYuk]);
    // eşek biraz büyük: gövde ölçeği ana kök ölçeğinde
  }

  let t = 0;
  let yakinSay = 0;
  const kok0 = new THREE.Vector3();
  /** Oyuncudan uzakta kalan mahalle halkını ve hayvanlarını oyuncunun çevresindeki evlerin önüne taşır: her yönde birkaç kişi görünsün. */
  let tasiSay = 0;
  /** Bakış konisinin içinde mi? Kimse gözün önünde belirip kaybolmasın. yaw: kuzeyden doğuya derece. */
  const gozOnu = (o: { x: number; y: number; yaw?: number }, x: number, y: number) => {
    if (o.yaw === undefined) return false;
    const d = Math.hypot(x - o.x, y - o.y) || 1;
    return ((x - o.x) * Math.sin((o.yaw * PI) / 180) + (y - o.y) * Math.cos((o.yaw * PI) / 180)) / d > 0.6;
  };
  const yakinaNokta = (oyuncu: { x: number; y: number; yaw?: number }, enUzak: number): { x: number; y: number } | null => {
    const ox = oyuncu.x;
    const oy = oyuncu.y;
    for (let t = 0; t < 50; t++) {
      const e = evler[Math.floor(rnd() * evler.length)];
      if (!e) return null;
      const d = Math.hypot(e.x - ox, e.y - oy);
      if (d < 14 || d > enUzak) continue;
      const a = (e.yon * PI) / 180;
      const r = e.en / 2 + 2.5 + rnd() * 3;
      const x = e.x + Math.sin(a) * r + (rnd() - 0.5) * 3;
      const y = e.y + Math.cos(a) * r + (rnd() - 0.5) * 3;
      if (gozOnu(oyuncu, x, y) && Math.hypot(x - ox, y - oy) < 48) continue;
      if (bos(x, y, 1.2)) return { x, y };
    }
    return null;
  };
  const yenidenKonumla = (oyuncu: { x: number; y: number; yaw?: number }) => {
    let n = 0;
    for (const a of ajanlar) {
      if ((a.rol !== 'gezgin' && a.rol !== 'cocuk') || !a.gorunur || (a.rol === 'gezgin' && a.i < 5)) continue;
      const uz = Math.hypot(a.x - oyuncu.x, a.y - oyuncu.y);
      if (uz < 72 || (uz < 115 && gozOnu(oyuncu, a.x, a.y))) continue;
      const p = yakinaNokta(oyuncu, 66);
      if (!p) continue;
      a.hx = p.x;
      a.hy = p.y;
      yerlestir(a, p.x, p.y, rnd() - 0.5, rnd() - 0.5);
      a.wx = p.x;
      a.wy = p.y;
      a.act = a.rol === 'cocuk' ? 'kos' : 'yuru';
      a.bekle = 0.1;
      if (++n >= 14) break;
    }
    // sürüler: aynı gruptaki hayvanları birlikte taşı
    const taşınan = new Set<number>();
    for (const h of hayvanlar) {
      if (h.grup < 10 || h.grup >= 30 || taşınan.has(h.grup)) continue;
      if (Math.hypot(h.hx - oyuncu.x, h.hy - oyuncu.y) < 140) continue;
      const p = yakinaNokta(oyuncu, 90);
      if (!p) continue;
      taşınan.add(h.grup);
      for (const k of hayvanlar) {
        if (k.grup !== h.grup) continue;
        k.hx = p.x;
        k.hy = p.y;
        k.x = p.x + (rnd() - 0.5) * 6;
        k.y = p.y + (rnd() - 0.5) * 6;
        k.wx = k.x;
        k.wy = k.y;
      }
      if (taşınan.size >= 2) break;
    }
  };
  function guncelle(dt: number, kam: THREE.Vector3, oyuncu: { x: number; y: number; yaw?: number }) {
    if (dt > 0) {
      tasiSay += dt;
      if (tasiSay > 0.8) {
        tasiSay = 0;
        yenidenKonumla(oyuncu);
      }
    }
    if (dt > 0) {
      t += dt;
      tavafT += dt;
      for (const a of ajanlar) ajanTik(a, dt, oyuncu);
      kervanTik(dt);
      for (const h of hayvanlar) hayvanTik(h, dt, oyuncu);
      // çarşı müşterisi: bir tezgâhtan ötekine yürüyüp varınca yeniden pazarlık
      for (const a of ajanlar) {
        if (a.rol === 'musteri' && a.act === 'yuru' && a.gorunur) {
          if (Math.hypot(a.x - a.wx, a.y - a.wy) < 0.6) {
            a.act = 'pazar';
            const tz = tez[a.ref];
            a.fx = -tz.fx;
            a.fy = -tz.fy;
            a.bekle = 6 + rnd() * 16;
          }
        }
      }
      // kovalar: ip ve kova çekişle birlikte yükselir
    }
    kok0.copy(kam);
    // görünürlük ve LOD
    yakinSay = 0;
    const kx = kam.x;
    const kz = kam.z;
    ajanlar.forEach((a, i) => {
      if (!a.gorunur) {
        for (const m of Object.values(P)) m.setMatrixAt(i, SIFIR);
        uzakInsan.setMatrixAt(i, SIFIR);
        return;
      }
      const yakin = Math.hypot(a.x - kx, -a.y - kz) < YAKIN;
      if (yakin) yakinSay++;
      insanCiz(a, i, yakin, t);
    });
    hayvanlar.forEach((h, i) => {
      const yakin = Math.hypot(h.x - kx, -h.y - kz) < YAKIN + 20;
      hayvanCiz(h, i, yakin, t);
    });
    // kuyu ipi ve kovası: çeken kişi varken yükselir
    kovalar.forEach((k, ki) => {
      const cekenVar = ajanlar.some((a) => a.rol === 'suCeken' && a.ref === ki && a.gorunur);
      const faz = cekenVar ? ((k.ph + t) % 8) / 8 : 0.99;
      // 0–0,62: kova yükselir; 0,62–0,82: üstte boşalır; 0,82–1: iner
      const yuk = faz < 0.62 ? faz / 0.62 : faz < 0.82 ? 1 : 1 - (faz - 0.82) / 0.18;
      const kovaY = k.z - 0.6 + yuk * (KUYU_H + 0.35) + 0.0;
      const top = k.z + KUYU_H + 0.6;
      k.kova.position.set(k.x, kovaY, -k.y + 0.0);
      const l = Math.max(0.05, top - kovaY - 0.12);
      k.ip.scale.set(1, l, 1);
      k.ip.position.set(k.x, top - l / 2, -k.y);
      // oyuncudan uzak kuyuda çizim gereksiz olsa da ucuz
    });
    // ocak közü: akşam ve gece parlar (ocak başında oturan varken daha çok)
    const gece = g.gece();
    komurMat.emissiveIntensity = 0.15 + gece * 1.4;
    ocakGrup.children.forEach((c) => {
      if (c.userData.alev) {
        const m = (c as THREE.Mesh).material as THREE.MeshBasicMaterial;
        m.opacity = gece > 0.2 ? 0.35 + 0.25 * Math.sin(t * 9 + c.position.x * 7) * Math.sin(t * 5.3) : 0;
        c.scale.y = 0.8 + 0.3 * Math.sin(t * 11 + c.position.z);
      }
    });
    const bit = (m: THREE.InstancedMesh) => {
      m.instanceMatrix.needsUpdate = true;
    };
    Object.values(P).forEach(bit);
    bit(uzakInsan);
    [Q.gov, Q.hurc, Q.boyun, Q.bas, Q.kuyruk, ...Q.ayak, Q.cuvalL, Q.cuvalR, Q.hasir, Q.qGov, Q.qBoyun, Q.qBas, ...Q.qAyak, Q.qYuk, uzakDeve, uzakKucuk].forEach(bit);
    void oyuncu;
  }

  function dinamik(x: number, y: number): Engel[] {
    tmp.length = 0;
    for (const a of ajanlar) {
      if (!a.gorunur) continue;
      if (Math.abs(a.x - x) < 6 && Math.abs(a.y - y) < 6) tmp.push({ tur: 'daire', x: a.x, y: a.y, r: 0.32 * a.s + 0.1 });
    }
    for (const h of hayvanlar) {
      if (Math.abs(h.x - x) < 8 && Math.abs(h.y - y) < 8) tmp.push({ tur: 'daire', x: h.x, y: h.y, r: h.tur === 'deve' ? (h.hal === 'coker' ? 1.3 : 1.0) : h.tur === 'esek' ? 0.6 : 0.4 });
    }
    return tmp;
  }

  saatAyarla(8);

  return {
    grup,
    guncelle,
    saatAyarla,
    carsiAyarla(acik: boolean) {
      if (acik === carsiAcik) return;
      carsiAcik = acik;
      saatAyarla(saat);
    },
    panayirAyarla(kalabalik: number, su: number) {
      if (kalabalik === doluK && su === suK) return;
      doluK = kalabalik;
      suK = su;
      saatAyarla(saat);
    },
    sayilar: () => ({ figur: N, hayvan: M, gorunenFigur: ajanlar.filter((a) => a.gorunur).length, gorunenHayvan: M, yakin: yakinSay }),
    dinamik,
    kervan: () => (kervanDurum === 'gel' || kervanDurum === 'git' ? { x: kervanDeve[0].x, y: kervanDeve[0].y } : { x: kervanDeve[0].x, y: kervanDeve[0].y }),
    kuyular,
    ocaklar,
    durum: () => {
      let c = 0;
      let k = 0;
      for (const a of ajanlar) {
        if (!a.gorunur) continue;
        if (Math.hypot(a.x - merkez[0], a.y - merkez[1]) < 40) c++;
        if (a.rol === 'suCeken') k++;
      }
      return { carsiFigur: c, kuyuFigur: k };
    },
    at() {
      grup.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.geometry?.dispose();
          const mt = m.material;
          (Array.isArray(mt) ? mt : [mt]).forEach((x) => x?.dispose?.());
        }
      });
      sahne.remove(grup);
    },
  };
}
void GOLGEYE_CEKILEN;
