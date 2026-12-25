// URUK 3B (v0.30). Three.js: Geç Uruk (yaklaşık MÖ 3300) şematik kenti: Anu terası, Eanna, Fırat kolu ve kanal, konutlar.
// Bileşen: src/components/kadim/Uruk3B.astro. Veri: uruk-tanim.ts. Hesap: uruk-geo.ts (testli).
//
// z yukarı, x doğu, y kuzey (metre). Çizim isteğe bağlı: bir şey değişince bir kare çizilir; yürürken tuşa basılı olduğu sürece döngü döner.
// Sahne ekranda değilken ya da sekme gizliyken çizilmez. Güneş MÖ 3300 eğikliğiyle hesaplanır (uruk-geo.ts).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ayrilirkenYap } from '../sayfa';
import { animAcik } from '../ayarlar.js';
import { gokRengi, type RGB } from './gokyuzu.ts';
import { gunesVektoru } from './gobekli-geo.ts';
import { URUK, cagKur, gunesUfuk, gunesDurumu, donumler, dogusAzimut, yonFarklari, dortluFark, TROPIK_YIL } from './uruk-geo.ts';
import { anu, anuUstYapi, beyazTapinak, bilgiler, eanna, kanal, nehir, sematikNot, sur, SINIR, type Bilgi } from './uruk-tanim.ts';

interface Etiket {
  id: string;
  ad: string;
  kisa: string;
  renk: string;
}

const RAD = Math.PI / 180;
const YIL = -3300;
const yon8 = ['K', 'KD', 'D', 'GD', 'G', 'GB', 'B', 'KB'];
const sayiTr = (n: number, k = 1) => n.toLocaleString('tr-TR', { minimumFractionDigits: k, maximumFractionDigits: k });
const sinirla = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const norm360 = (x: number) => ((x % 360) + 360) % 360;

function tohum(t: number) {
  let s = t >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let r = Math.imul(s ^ (s >>> 15), 1 | s);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------------------------
// Dokular (tuvalde üretilir; fotoğraf yok)
// ---------------------------------------------------------------------------------------------

function tuval(w: number, h = w): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}
function dokuyaCevir(c: HTMLCanvasElement, tekrar = true, srgb = true): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  if (tekrar) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Çamur sıvalı kerpiç: sıcak bej, leke ve ince çatlak; 1 doku = 4 m. */
function kerpicDokusu(seed: number, ana: [number, number, number], boyut = 512) {
  const r = tohum(seed);
  const [c, g] = tuval(boyut);
  const [b, bg] = tuval(boyut);
  g.fillStyle = `rgb(${ana[0]},${ana[1]},${ana[2]})`;
  g.fillRect(0, 0, boyut, boyut);
  bg.fillStyle = '#808080';
  bg.fillRect(0, 0, boyut, boyut);
  for (let i = 0; i < 1400; i++) {
    const x = r() * boyut, y = r() * boyut, rr = 3 + r() * 26;
    const k = (r() - 0.5) * 34;
    g.fillStyle = `rgba(${ana[0] + k},${ana[1] + k * 0.9},${ana[2] + k * 0.7},0.22)`;
    for (const dx of [0, -boyut, boyut]) for (const dy of [0, -boyut, boyut]) {
      g.beginPath();
      g.ellipse(x + dx, y + dy, rr, rr * (0.5 + r() * 0.6), r() * 3, 0, Math.PI * 2);
      g.fill();
    }
    const h = Math.floor(128 + (r() - 0.5) * 70);
    bg.fillStyle = `rgba(${h},${h},${h},0.25)`;
    bg.beginPath();
    bg.ellipse(x, y, rr, rr * 0.7, r() * 3, 0, Math.PI * 2);
    bg.fill();
  }
  // ince yatay çizgiler: sıvanın kat izleri
  g.strokeStyle = 'rgba(70,50,30,0.10)';
  bg.strokeStyle = 'rgba(40,40,40,0.35)';
  for (let y = 0; y < boyut; y += boyut / 12) {
    const yy = y + (r() - 0.5) * 6;
    for (const s of [g, bg]) {
      s.lineWidth = 1.2;
      s.beginPath();
      s.moveTo(0, yy);
      for (let x = 0; x <= boyut; x += 32) s.lineTo(x, yy + (r() - 0.5) * 3);
      s.stroke();
    }
  }
  return { renk: dokuyaCevir(c), kabarti: dokuyaCevir(b, true, false) };
}

/** Koni mozaiği: 1 doku = 1 m; 32 × 32 koni (3,1 cm aralık, ucu ≈ 2,6 cm). Kırmızı, siyah, beyaz; desen: baklava ya da zikzak. */
function koniDokusu(desen: 'baklava' | 'zikzak') {
  const N = 32, P = 32, boyut = N * P;
  const [c, g] = tuval(boyut);
  const [b, bg] = tuval(boyut);
  g.fillStyle = '#c2a67a'; // çamur sıva
  g.fillRect(0, 0, boyut, boyut);
  bg.fillStyle = '#303030';
  bg.fillRect(0, 0, boyut, boyut);
  const RENK = ['#a8362a', '#201a17', '#ece3cf']; // kırmızı, siyah, beyaz
  const renkSec = (i: number, j: number) => {
    if (desen === 'baklava') {
      const a = Math.abs((i % 16) - 8) + Math.abs((j % 16) - 8);
      return a < 3 ? 0 : a < 5 ? 2 : a < 8 ? 1 : 2;
    }
    const band = Math.floor(j / 4) % 4;
    const z = Math.abs((i % 8) - 4);
    const yuk = ((j % 4) + z) % 8;
    return band === 0 ? (yuk < 4 ? 1 : 2) : band === 1 ? 0 : band === 2 ? (yuk < 4 ? 1 : 2) : 2;
  };
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const x = i * P + P / 2, y = j * P + P / 2;
      const rr = P * 0.41;
      const k = g.createRadialGradient(x - rr * 0.3, y - rr * 0.3, rr * 0.1, x, y, rr);
      k.addColorStop(0, '#ffffff55');
      k.addColorStop(0.35, RENK[renkSec(i, j)]);
      k.addColorStop(1, RENK[renkSec(i, j)]);
      g.fillStyle = RENK[renkSec(i, j)];
      g.beginPath();
      g.arc(x, y, rr, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = k;
      g.beginPath();
      g.arc(x, y, rr, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(30,20,10,0.35)';
      g.lineWidth = 1.2;
      g.stroke();
      const bk = bg.createRadialGradient(x, y, 0, x, y, rr);
      bk.addColorStop(0, '#ffffff');
      bk.addColorStop(1, '#707070');
      bg.fillStyle = bk;
      bg.beginPath();
      bg.arc(x, y, rr, 0, Math.PI * 2);
      bg.fill();
    }
  }
  return { renk: dokuyaCevir(c), kabarti: dokuyaCevir(b, true, false) };
}

function zeminDokusu() {
  const r = tohum(33);
  const [c, g] = tuval(512);
  g.fillStyle = '#b49a6c';
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) {
    const x = r() * 512, y = r() * 512, rr = 2 + r() * 22;
    const k = (r() - 0.5) * 46;
    g.fillStyle = `rgba(${180 + k},${154 + k * 0.9},${108 + k * 0.7},0.2)`;
    for (const dx of [0, -512, 512]) for (const dy of [0, -512, 512]) {
      g.beginPath();
      g.ellipse(x + dx, y + dy, rr, rr * 0.6, r() * 3, 0, Math.PI * 2);
      g.fill();
    }
  }
  // kurumuş çamur çatlakları
  g.strokeStyle = 'rgba(80,60,35,0.16)';
  g.lineWidth = 1;
  for (let i = 0; i < 60; i++) {
    let x = r() * 512, y = r() * 512;
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 6; k++) {
      x += (r() - 0.5) * 60;
      y += (r() - 0.5) * 60;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  return dokuyaCevir(c);
}

// ---------------------------------------------------------------------------------------------
// Geometri yardımcıları
// ---------------------------------------------------------------------------------------------

/** Kutunun yüzlerinin UV'sini metreye göre ölçekler (doku "tile" metrede bir kez tekrar eder). */
function kutuUV(g: THREE.BoxGeometry, u: number, v: number, h: number, tile: number) {
  const uv = g.attributes.uv as THREE.BufferAttribute;
  // sıra: +x, −x (yatay v, düşey h), +y, −y (yatay u, düşey h), +z, −z (yatay u, düşey v)
  const olc: [number, number][] = [[v, h], [v, h], [u, h], [u, h], [u, v], [u, v]];
  for (let f = 0; f < 6; f++) {
    for (let k = 0; k < 4; k++) {
      const i = f * 4 + k;
      uv.setXY(i, (uv.getX(i) * olc[f][0]) / tile, (uv.getY(i) * olc[f][1]) / tile);
    }
  }
  uv.needsUpdate = true;
}

function renkCss(c: RGB) {
  return `rgb(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])})`;
}

interface Carpisma {
  x: number;
  y: number;
  hu: number;
  hv: number;
  don: number;
  zMin: number;
  zMax: number;
  /** Bu bölgede geçit: terası kuşatan çarpışmada rampa şeridi. */
  gecit?: (x: number, y: number) => boolean;
  ad?: string;
  katman?: 'sonra';
}

export function urukKur(kok: HTMLElement, etiketler: Etiket[]) {
  const q = <T extends HTMLElement>(s: string) => kok.querySelector<T>(s);
  const qa = <T extends HTMLElement>(s: string) => [...kok.querySelectorAll<T>(s)];
  const kap = q<HTMLElement>('[data-ur-sahne]')!;
  const etiketBul = (id: string) => etiketler.find((e) => e.id === id);
  const cag = cagKur(YIL);
  const don = donumler(cag);

  // ---- Renderer ----
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.domElement.className = 'ur-tuval';
  kap.prepend(renderer.domElement);

  const sahne = new THREE.Scene();
  sahne.fog = new THREE.Fog(0xc8c0a8, 400, 1700);
  const kamera = new THREE.PerspectiveCamera(42, 1, 0.3, 4000);
  kamera.up.set(0, 0, 1);
  const kontrol = new OrbitControls(kamera, renderer.domElement);
  kontrol.enableDamping = true;
  kontrol.dampingFactor = 0.12;
  kontrol.maxPolarAngle = Math.PI / 2 - 0.03;
  kontrol.minDistance = 6;
  kontrol.maxDistance = 900;
  kontrol.screenSpacePanning = false;
  const tekerlek = (e: WheelEvent) => {
    if (!e.ctrlKey) e.stopPropagation();
  };
  kap.addEventListener('wheel', tekerlek, { capture: true });

  // ---- Işıklar ----
  const gunes = new THREE.DirectionalLight(0xffffff, 3);
  gunes.castShadow = true;
  const HARITA = window.matchMedia('(pointer: coarse)').matches ? 2048 : 4096;
  gunes.shadow.mapSize.set(HARITA, HARITA);
  gunes.shadow.bias = -0.0003;
  gunes.shadow.normalBias = 0.08;
  sahne.add(gunes, gunes.target);
  const hemi = new THREE.HemisphereLight(0xcfe0ff, 0x9a8660, 0.7);
  hemi.position.set(0, 0, 1);
  sahne.add(hemi);

  // ---- Gökyüzü kubbesi: tepe ve ufuk rengi güneşin yüksekliğinden; güneşin çevresinde parıltı ----
  const kubbeGeo = new THREE.SphereGeometry(2600, 48, 28);
  kubbeGeo.rotateX(Math.PI / 2); // kutup z'de
  kubbeGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(kubbeGeo.attributes.position.count * 3), 3));
  const kubbe = new THREE.Mesh(kubbeGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  kubbe.renderOrder = -10;
  sahne.add(kubbe);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const ortamSahne = new THREE.Scene();
  const ortamKubbe = new THREE.Mesh(kubbeGeo, kubbe.material);
  const ortamGunes = new THREE.Mesh(new THREE.SphereGeometry(60, 16, 10), new THREE.MeshBasicMaterial({ color: 0xfff1d0, fog: false }));
  ortamSahne.add(ortamKubbe, ortamGunes);
  let ortamHedef: THREE.WebGLRenderTarget | null = null;
  sahne.environmentIntensity = 0.45;
  const gunesDiski = new THREE.Mesh(new THREE.SphereGeometry(30, 20, 12), new THREE.MeshBasicMaterial({ color: 0xfff1d0, fog: false }));
  sahne.add(gunesDiski);

  // ---- Malzemeler ----
  const kerp = kerpicDokusu(11, [201, 172, 126]);
  const kerpKoyu = kerpicDokusu(12, [176, 146, 104]);
  const alci = kerpicDokusu(13, [236, 230, 214]);
  const baklava = koniDokusu('baklava');
  const zikzak = koniDokusu('zikzak');
  const matKerp = new THREE.MeshStandardMaterial({ map: kerp.renk, bumpMap: kerp.kabarti, bumpScale: 1.4, roughness: 1 });
  const matKerpKoyu = new THREE.MeshStandardMaterial({ map: kerpKoyu.renk, bumpMap: kerpKoyu.kabarti, bumpScale: 1.4, roughness: 1 });
  const matAlci = new THREE.MeshStandardMaterial({ map: alci.renk, bumpMap: alci.kabarti, bumpScale: 0.8, roughness: 0.92 });
  const matBaklava = new THREE.MeshStandardMaterial({ map: baklava.renk, bumpMap: baklava.kabarti, bumpScale: 5, roughness: 0.85 });
  const matZikzak = new THREE.MeshStandardMaterial({ map: zikzak.renk, bumpMap: zikzak.kabarti, bumpScale: 5, roughness: 0.85 });
  const zd = zeminDokusu();
  zd.repeat.set(70, 70);
  const matZemin = new THREE.MeshStandardMaterial({ map: zd, roughness: 1 });
  const matIz = new THREE.MeshStandardMaterial({ color: '#5a4630', roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const matSu = new THREE.MeshStandardMaterial({ color: '#2c6a74', roughness: 0.04, metalness: 0.0, envMapIntensity: 1.4, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const matKiyi = new THREE.MeshStandardMaterial({ color: '#7d6a48', roughness: 1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const matTarla = new THREE.MeshStandardMaterial({ color: '#7c8545', roughness: 1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const matGovde = new THREE.MeshStandardMaterial({ color: '#6b4f33', roughness: 1 });
  const matYaprak = new THREE.MeshStandardMaterial({ color: '#4d6a34', roughness: 0.9, side: THREE.DoubleSide });
  const matAvluZemin = new THREE.MeshStandardMaterial({ color: '#d8c196', roughness: 1, envMapIntensity: 0.2 });

  // ---- Kayıtlar ----
  const tiklanabilir: THREE.Object3D[] = [];
  const tamamlar: THREE.Object3D[] = []; // "kazıyla bilinen" görünümünde gizlenenler
  const sonraGruplari: THREE.Object3D[] = []; // "sonraki katman" açıkken görünenler
  const oncekiGruplari: THREE.Object3D[] = []; // "sonraki katman" açıkken gizlenenler
  const cizgiler: THREE.LineSegments[] = [];
  const carpismalar: Carpisma[] = [];
  const solukOnbellek = new Map<THREE.Material, THREE.Material>();
  const kenarlar: { mesh: THREE.Mesh; orijinal: THREE.Material | THREE.Material[]; soluk: THREE.Material | THREE.Material[] }[] = [];

  function isaretle<T extends THREE.Object3D>(o: T, ozel: { bilgi?: Bilgi; tamam?: boolean; golge?: boolean; kenar?: boolean } = {}): T {
    o.traverse((c) => {
      const m = c as THREE.Mesh;
      if (!m.isMesh) return;
      if (ozel.golge !== false) {
        m.castShadow = true;
        m.receiveShadow = true;
      }
      if (ozel.bilgi) {
        m.userData.bilgi = ozel.bilgi;
        tiklanabilir.push(m);
      }
      if (ozel.tamam && !(m as THREE.InstancedMesh).isInstancedMesh && ozel.kenar !== false) {
        const orj = m.material;
        const soluga = (x: THREE.Material) => {
          let c = solukOnbellek.get(x);
          if (!c) {
            c = x.clone();
            c.transparent = true;
            c.opacity = 0.55;
            solukOnbellek.set(x, c);
          }
          return c;
        };
        const soluk = Array.isArray(orj) ? orj.map(soluga) : soluga(orj);
        kenarlar.push({ mesh: m, orijinal: orj, soluk });
        const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 28), new THREE.LineDashedMaterial({ color: '#7a5a1c', dashSize: 1.2, gapSize: 0.8, fog: true }));
        e.computeLineDistances();
        e.visible = false;
        m.add(e);
        cizgiler.push(e);
      }
    });
    if (ozel.tamam) tamamlar.push(o);
    return o;
  }

  const rot = (x: number, y: number, a: number): [number, number] => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];

  function kutu(u: number, v: number, h: number, mat: THREE.Material, tile = 4) {
    const g = new THREE.BoxGeometry(u, v, h);
    kutuUV(g, u, v, h, tile);
    const m = new THREE.Mesh(g, mat);
    return m;
  }

  // ---- Zemin ----
  const zemin = new THREE.Mesh(new THREE.PlaneGeometry(5000, 5000), matZemin);
  zemin.receiveShadow = true;
  sahne.add(zemin);

  // ---- Su yolları ----
  function suSeridi(nokta: [number, number][], genislik: number, z: number, mat: THREE.Material, bilgi?: Bilgi) {
    const egri = new THREE.CatmullRomCurve3(nokta.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'catmullrom', 0.5);
    const n = 160;
    const pos: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const p = egri.getPoint(t);
      const d = egri.getTangent(t);
      const nx = -d.y, ny = d.x;
      const w = genislik / 2 * (1 + 0.08 * Math.sin(t * 31));
      pos.push(p.x + nx * w, p.y + ny * w, z, p.x - nx * w, p.y - ny * w, z);
      if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    // normaller yukarı bakmalı
    const nrm = g.attributes.normal as THREE.BufferAttribute;
    for (let i = 0; i < nrm.count; i++) if (nrm.getZ(i) < 0) nrm.setXYZ(i, -nrm.getX(i), -nrm.getY(i), -nrm.getZ(i));
    const m = new THREE.Mesh(g, mat);
    m.receiveShadow = true;
    m.userData.bilgi = bilgi;
    if (bilgi) tiklanabilir.push(m);
    return { mesh: m, egri };
  }
  const nehirTarla = suSeridi(nehir.nokta, nehir.genislik + 70, 0.06, matTarla);
  const kanalTarla = suSeridi(kanal.nokta, kanal.genislik + 34, 0.06, matTarla);
  const nehirKiyi = suSeridi(nehir.nokta, nehir.genislik + 9, 0.15, matKiyi);
  const nehirSu = suSeridi(nehir.nokta, nehir.genislik, 0.3, matSu, bilgiler.nehir);
  const kanalKiyi = suSeridi(kanal.nokta, kanal.genislik + 5, 0.15, matKiyi);
  const kanalSu = suSeridi(kanal.nokta, kanal.genislik, 0.3, matSu, bilgiler.nehir);
  for (const s of [nehirTarla, kanalTarla, nehirKiyi, nehirSu, kanalKiyi, kanalSu]) {
    sahne.add(s.mesh);
  }
  isaretle(nehirTarla.mesh, { tamam: true, golge: false, kenar: false });
  isaretle(kanalTarla.mesh, { tamam: true, golge: false, kenar: false });
  nehirTarla.mesh.receiveShadow = true;
  kanalTarla.mesh.receiveShadow = true;
  isaretle(nehirKiyi.mesh, { tamam: true, golge: false, kenar: false });
  isaretle(kanalKiyi.mesh, { tamam: true, golge: false, kenar: false });
  isaretle(nehirSu.mesh, { tamam: true, golge: false, kenar: false });
  isaretle(kanalSu.mesh, { tamam: true, golge: false, kenar: false });
  for (const s of [nehirSu, kanalSu]) s.mesh.receiveShadow = true;

  // Su yolunun çizgi örnekleri (çarpışma için)
  function ornekle(e: THREE.CatmullRomCurve3, n = 120) {
    return Array.from({ length: n + 1 }, (_, i) => {
      const p = e.getPoint(i / n);
      return [p.x, p.y] as [number, number];
    });
  }
  const suCizgileri = [
    { nokta: ornekle(nehirSu.egri), r: nehir.genislik / 2 + 0.6 },
    { nokta: ornekle(kanalSu.egri, 60), r: kanal.genislik / 2 + 0.6 },
  ];

  // ---- Anu terası ----
  let beyazGrup: THREE.Group;
  const anuGrup = new THREE.Group();
  anuGrup.position.set(anu.merkez.x, anu.merkez.y, 0);
  anuGrup.rotation.z = anu.don * RAD;
  sahne.add(anuGrup);
  {
    const k = Math.SQRT2;
    const gt = new THREE.CylinderGeometry((anu.ust.u / 2) * k, (anu.taban.u / 2) * k, anu.yuk, 4, 1, false);
    gt.rotateY(Math.PI / 4);
    gt.rotateX(Math.PI / 2);
    gt.scale(1, anu.ust.v / anu.ust.u, 1);
    // yüzlere kerpiç dokusu: dolaşan uv'yi metreye göre ayarla
    const uv = gt.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 190 / 4, uv.getY(i) * anu.yuk / 4);
    const teras = new THREE.Mesh(gt, matKerpKoyu);
    teras.position.z = anu.yuk / 2;
    isaretle(teras, { bilgi: bilgiler.anuTeras });
    anuGrup.add(teras);
    // üst yüz: düz kerpiç/bitüm
    const ust = kutu(anu.ust.u, anu.ust.v, 0.3, matKerp, 4);
    ust.position.z = anu.yuk + 0.15;
    isaretle(ust, { bilgi: bilgiler.anuTeras });
    anuGrup.add(ust);
    // rampa: terasın yerel −v yüzünden çıkar; altı dolu bir kama (havada durmaz)
    const L = anu.rampaUzun;
    const tepe = -anu.ust.v / 2;
    const profil = new THREE.Shape();
    profil.moveTo(0, 0);
    profil.lineTo(L, 0);
    profil.lineTo(L, anu.yuk);
    profil.closePath();
    const rg = new THREE.ExtrudeGeometry(profil, { depth: anu.rampaGenis, bevelEnabled: false });
    // (sx, sy, derinlik) → (x, y, z) = (derinlik, sx, sy)
    rg.applyMatrix4(new THREE.Matrix4().set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1));
    rg.translate(-anu.rampaGenis / 2, tepe - L, 0);
    const ruv = rg.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < ruv.count; i++) ruv.setXY(i, ruv.getX(i) / 4, ruv.getY(i) / 4);
    const rampa = new THREE.Mesh(rg, matKerp);
    isaretle(rampa, { bilgi: bilgiler.anuTeras });
    anuGrup.add(rampa);

    // Uruk IV'te terasın üstündeki yapı (şematik)
    const onceki = new THREE.Group();
    onceki.position.z = anu.yuk + 0.3;
    const ay = kutu(anuUstYapi.u, anuUstYapi.v, anuUstYapi.h, matKerp, 4);
    ay.position.z = anuUstYapi.h / 2;
    onceki.add(ay);
    isaretle(onceki, { bilgi: bilgiler.anuYapi, tamam: true });
    anuGrup.add(onceki);
    oncekiGruplari.push(onceki);

    // Uruk III: Beyaz Tapınak
    const bt = new THREE.Group();
    bt.position.z = anu.yuk + 0.3;
    const gov = kutu(beyazTapinak.u, beyazTapinak.v, beyazTapinak.h, matAlci, 4);
    gov.position.z = beyazTapinak.h / 2;
    bt.add(gov);
    // nişli cephe: uzun yüzlerde 2,2 m aralıkla dikme (payanda)
    const adet = Math.floor(beyazTapinak.u / 2.2);
    for (let i = 0; i < adet; i++) {
      const x = -beyazTapinak.u / 2 + (i + 0.5) * (beyazTapinak.u / adet);
      for (const s of [-1, 1]) {
        const p = kutu(0.7, 0.5, beyazTapinak.h, matAlci, 4);
        p.position.set(x, (s * (beyazTapinak.v + 0.5)) / 2, beyazTapinak.h / 2);
        bt.add(p);
      }
    }
    const adetKisa = Math.floor(beyazTapinak.v / 2.2);
    for (let i = 0; i < adetKisa; i++) {
      const y = -beyazTapinak.v / 2 + (i + 0.5) * (beyazTapinak.v / adetKisa);
      for (const s of [-1, 1]) {
        const p = kutu(0.5, 0.7, beyazTapinak.h, matAlci, 4);
        p.position.set((s * (beyazTapinak.u + 0.5)) / 2, y, beyazTapinak.h / 2);
        bt.add(p);
      }
    }
    const cati = kutu(beyazTapinak.u + 0.2, beyazTapinak.v + 0.2, 0.35, matAlci, 4);
    cati.position.z = beyazTapinak.h + 0.17;
    bt.add(cati);
    // gövde (bulgu: plan) ile yükseklik (tamamlama) ayrımı için yalnız yüksekliği işaretle
    isaretle(bt, { bilgi: bilgiler.beyazTapinak, tamam: true });
    bt.visible = false;
    anuGrup.add(bt);
    sonraGruplari.push(bt);
    beyazGrup = bt;
  }
  // Beyaz Tapınak'ın eksen dönüşü: grup içinde kendi dönüşü (anuGrup 45° dönük; tapınak 135° istiyor)
  const tapinakDonus0 = beyazTapinak.don - anu.don; // yerel dönüş, derece
  beyazGrup.rotation.z = tapinakDonus0 * RAD;

  // Plan izleri (bulgu): zemin üzerinde kazı planı gibi
  function izPlan(grup: THREE.Object3D, u: number, v: number, x: number, y: number, z: number, bilgi: Bilgi, dasli = false) {
    if (dasli) {
      const g = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-u / 2, -v / 2, 0), new THREE.Vector3(u / 2, -v / 2, 0), new THREE.Vector3(u / 2, v / 2, 0), new THREE.Vector3(-u / 2, v / 2, 0), new THREE.Vector3(-u / 2, -v / 2, 0),
      ]);
      const l = new THREE.Line(g, new THREE.LineDashedMaterial({ color: '#6b4a1f', dashSize: 2.5, gapSize: 1.6 }));
      l.computeLineDistances();
      l.position.set(x, y, z + 0.1);
      grup.add(l);
      const hit = new THREE.Mesh(new THREE.PlaneGeometry(u, v), new THREE.MeshBasicMaterial({ visible: false }));
      hit.position.set(x, y, z + 0.05);
      hit.userData.bilgi = bilgi;
      tiklanabilir.push(hit);
      grup.add(hit);
      return;
    }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(u, v), matIz);
    m.position.set(x, y, z + 0.06);
    m.receiveShadow = true;
    m.userData.bilgi = bilgi;
    tiklanabilir.push(m);
    grup.add(m);
  }

  // ---- Eanna ----
  const eGrup = new THREE.Group();
  eGrup.position.set(eanna.merkez.x, eanna.merkez.y, 0);
  eGrup.rotation.z = eanna.don * RAD;
  sahne.add(eGrup);

  function dunyaCarpisma(grupMerkez: { x: number; y: number }, grupDon: number, u: number, v: number, bu: number, bv: number, ad: string, ekstra: Partial<Carpisma> = {}) {
    const [wx, wy] = rot(u, v, grupDon * RAD);
    carpismalar.push({ x: grupMerkez.x + wx, y: grupMerkez.y + wy, hu: bu / 2, hv: bv / 2, don: grupDon, zMin: -1, zMax: 6, ad, ...ekstra });
  }

  /** Nişli kerpiç bina: gövde + dört yüzde dikme (payanda). */
  function nisliBina(bu: number, bv: number, h: number, mat: THREE.Material, aralik = 2.6) {
    const g = new THREE.Group();
    const gov = kutu(bu, bv, h, mat, 4);
    gov.position.z = h / 2;
    g.add(gov);
    const a1 = Math.max(2, Math.floor(bu / aralik)), a2 = Math.max(2, Math.floor(bv / aralik));
    for (let i = 0; i < a1; i++) for (const s of [-1, 1]) {
      const p = kutu(0.8, 0.5, h, mat, 4);
      p.position.set(-bu / 2 + (i + 0.5) * (bu / a1), (s * (bv + 0.5)) / 2, h / 2);
      g.add(p);
    }
    for (let i = 0; i < a2; i++) for (const s of [-1, 1]) {
      const p = kutu(0.5, 0.8, h, mat, 4);
      p.position.set((s * (bu + 0.5)) / 2, -bv / 2 + (i + 0.5) * (bv / a2), h / 2);
      g.add(p);
    }
    const cati = kutu(bu + 0.3, bv + 0.3, 0.4, matKerpKoyu, 4);
    cati.position.z = h + 0.2;
    g.add(cati);
    return g;
  }

  {
    // D Tapınağı
    const D = eanna.templeD;
    const dg = nisliBina(D.bu, D.bv, D.h, matKerp, 3.2);
    dg.position.set(D.u, D.v, 0);
    isaretle(dg, { bilgi: bilgiler.eannaTempleD, tamam: true });
    eGrup.add(dg);
    izPlan(eGrup, D.bu, D.bv, D.u, D.v, 0, bilgiler.eannaTempleD);
    dunyaCarpisma(eanna.merkez, eanna.don, D.u, D.v, D.bu, D.bv, 'D Tapınağı');

    // Riemchen Binası
    const R = eanna.riemchen;
    const rg = nisliBina(R.bu, R.bv, R.h, matKerp, 2.8);
    rg.position.set(R.u, R.v, 0);
    isaretle(rg, { bilgi: bilgiler.riemchen, tamam: true });
    eGrup.add(rg);
    izPlan(eGrup, R.bu, R.bv, R.u, R.v, 0, bilgiler.riemchen);
    dunyaCarpisma(eanna.merkez, eanna.don, R.u, R.v, R.bu, R.bv, 'Riemchen Binası');

    // Kireçtaşı Tapınağı: yalnız gömülü iz (kesikli)
    const K = eanna.kalker;
    izPlan(eGrup, K.bu, K.bv, K.u, K.v, 0, bilgiler.kalkerTemel, true);

    // Koni mozaikli avlu
    const A = eanna.avlu;
    const zem = kutu(A.bu, A.bv, 0.18, matAvluZemin, 4);
    zem.position.set(A.u, A.v, 0.09);
    isaretle(zem, { bilgi: bilgiler.mozaikAvlu });
    eGrup.add(zem);
    // çevre duvarı: 2,6 m yüksek, kenarlarda koni mozaiği
    const yuk = 2.6, kal = 0.9;
    const duvarlar: [number, number, number, number][] = [
      [A.bu, kal, 0, -A.bv / 2],
      [A.bu, kal, 0, A.bv / 2],
      [kal, A.bv, -A.bu / 2, 0],
      [kal, A.bv, A.bu / 2, 0],
    ];
    const dm = new THREE.Group();
    for (const [bu, bv, x, y] of duvarlar) {
      const m = kutu(bu, bv, yuk, matZikzak, 1);
      m.position.set(A.u + x, A.v + y, yuk / 2);
      dm.add(m);
      dunyaCarpisma(eanna.merkez, eanna.don, A.u + x, A.v + y, bu, bv, 'Avlu duvarı');
    }
    isaretle(dm, { bilgi: bilgiler.mozaikAvlu, tamam: true });
    eGrup.add(dm);
    // sütunlar: orta çizgide dört çift, koni mozaikli
    const sut = new THREE.Group();
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
      const x = -18 + i * 12, y = s * 6.5;
      const gc = new THREE.CylinderGeometry(eanna.sutunCap / 2, eanna.sutunCap / 2, eanna.sutunYuk, 40, 1, false);
      gc.rotateX(Math.PI / 2);
      const uv = gc.attributes.uv as THREE.BufferAttribute;
      const cevre = Math.PI * eanna.sutunCap;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * cevre, uv.getY(k) * eanna.sutunYuk);
      const c = new THREE.Mesh(gc, matBaklava);
      c.position.set(A.u + x, A.v + y, eanna.sutunYuk / 2);
      sut.add(c);
      dunyaCarpisma(eanna.merkez, eanna.don, A.u + x, A.v + y, eanna.sutunCap, eanna.sutunCap, 'Sütun');
    }
    isaretle(sut, { bilgi: bilgiler.mozaikAvlu, tamam: true });
    eGrup.add(sut);
    // sütun başı: ince kerpiç plak (üstü açık avlu; çatı yok)
  }

  // ---- Konutlar (kerpiç ev kümeleri) ----
  const konutlar: { x: number; y: number; w: number; d: number; h: number; a: number }[] = [];
  {
    const r = tohum(7289);
    const surdan = (p: [number, number], eg: { nokta: [number, number][] }, min: number) => eg.nokta.every(([x, y], i, a) => {
      if (i === 0) return true;
      const [x0, y0] = a[i - 1];
      const dx = x - x0, dy = y - y0;
      const t = sinirla(((p[0] - x0) * dx + (p[1] - y0) * dy) / (dx * dx + dy * dy), 0, 1);
      return Math.hypot(p[0] - (x0 + t * dx), p[1] - (y0 + t * dy)) > min;
    });
    // Mahalle blokları: 30 m'lik hücreler, aralarında 5 m'lik sokak; her hücrede 2–5 ev, bazı hücreler boş (avlu, bahçe)
    const H = 30;
    for (let gy = -Math.ceil(SINIR.b / H); gy <= Math.ceil(SINIR.b / H); gy++) {
      for (let gx = -Math.ceil(SINIR.a / H); gx <= Math.ceil(SINIR.a / H); gx++) {
        const cx = gx * H + (r() - 0.5) * 3, cy = gy * H + (r() - 0.5) * 3;
        if ((cx / (SINIR.a * 0.92)) ** 2 + (cy / (SINIR.b * 0.92)) ** 2 > 1) continue;
        if (Math.hypot(cx - eanna.merkez.x, cy - eanna.merkez.y) < 118) continue;
        if (Math.hypot(cx - anu.merkez.x, cy - anu.merkez.y) < 84) continue;
        if (!surdan([cx, cy], nehir, nehir.genislik / 2 + 20)) continue;
        if (!surdan([cx, cy], kanal, kanal.genislik / 2 + 14)) continue;
        // kent çekirdeğinde sık, kenarda seyrek
        const uzak = Math.hypot(cx / SINIR.a, cy / SINIR.b);
        if (r() < 0.12 + 0.5 * uzak * uzak) continue;
        const adet = 2 + Math.floor(r() * 4);
        for (let k = 0; k < adet; k++) {
          const w = 5 + r() * 6, d = 5 + r() * 5, h = 2.6 + r() * 2.2 + (r() < 0.12 ? 2.4 : 0);
          const x = cx + (k % 2 ? 1 : -1) * (3 + r() * 5) + (r() - 0.5) * 3, y = cy + (k < 2 ? -1 : 1) * (3.5 + r() * 4) + (r() - 0.5) * 2;
          if (konutlar.some((o) => Math.abs(o.x - x) < (w + o.w) / 2 + 0.8 && Math.abs(o.y - y) < (d + o.d) / 2 + 0.8)) continue;
          konutlar.push({ x, y, w, d, h, a: (r() < 0.5 ? 0 : Math.PI / 2) + (r() - 0.5) * 0.08 });
        }
      }
    }
    const kutuGeo = new THREE.BoxGeometry(1, 1, 1);
    const im = new THREE.InstancedMesh(kutuGeo, matKerp, konutlar.length);
    const M = new THREE.Matrix4();
    konutlar.forEach((k, i) => {
      M.compose(new THREE.Vector3(k.x, k.y, k.h / 2), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), k.a), new THREE.Vector3(k.w, k.d, k.h));
      im.setMatrixAt(i, M);
      carpismalar.push({ x: k.x, y: k.y, hu: k.w / 2, hv: k.d / 2, don: k.a / RAD, zMin: -1, zMax: 6, ad: 'ev' });
    });
    im.instanceMatrix.needsUpdate = true;
    im.castShadow = true;
    im.receiveShadow = true;
    im.userData.bilgi = bilgiler.konut;
    tiklanabilir.push(im);
    isaretle(im, { tamam: true });
    sahne.add(im);
    // çatı parapeti: biraz daha koyu ince plak
    const cm = new THREE.InstancedMesh(kutuGeo, matKerpKoyu, konutlar.length);
    konutlar.forEach((k, i) => {
      M.compose(new THREE.Vector3(k.x, k.y, k.h + 0.12), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), k.a), new THREE.Vector3(k.w + 0.3, k.d + 0.3, 0.24));
      cm.setMatrixAt(i, M);
    });
    cm.instanceMatrix.needsUpdate = true;
    cm.castShadow = true;
    cm.receiveShadow = true;
    cm.userData.bilgi = bilgiler.konut;
    tiklanabilir.push(cm);
    isaretle(cm, { tamam: true });
    sahne.add(cm);
  }

  // ---- Hurmalar (su kıyısı) ----
  {
    const r = tohum(99);
    const govdeGeo = new THREE.CylinderGeometry(0.22, 0.34, 7, 8);
    govdeGeo.rotateX(Math.PI / 2);
    govdeGeo.translate(0, 0, 3.5);
    const yapraklar: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 11; i++) {
      const g = new THREE.BoxGeometry(5, 0.5, 0.05);
      g.translate(2.4, 0, 0);
      g.rotateY(18 * RAD);
      g.rotateZ((i / 11) * Math.PI * 2);
      g.translate(0, 0, 7);
      yapraklar.push(g);
    }
    const tacGeo = mergeGeometries(yapraklar)!;
    const palmler: { x: number; y: number; s: number }[] = [];
    for (const eg of [nehirSu.egri, kanalSu.egri]) {
      const w = eg === nehirSu.egri ? nehir.genislik : kanal.genislik;
      const say = eg === nehirSu.egri ? 26 : 12;
      for (let i = 0; i < say; i++) {
        const t = r();
        const p = eg.getPoint(t), d = eg.getTangent(t);
        const side = r() < 0.5 ? -1 : 1;
        const off = w / 2 + 6 + r() * 10;
        const x = p.x - d.y * side * off, y = p.y + d.x * side * off;
        if (Math.hypot(x - eanna.merkez.x, y - eanna.merkez.y) < 100) continue;
        if (Math.abs(x) > 340 || Math.abs(y) > 280) continue;
        palmler.push({ x, y, s: 0.85 + r() * 0.5 });
      }
    }
    const gm = new THREE.InstancedMesh(govdeGeo, matGovde, palmler.length);
    const tm = new THREE.InstancedMesh(tacGeo, matYaprak, palmler.length);
    const M = new THREE.Matrix4();
    palmler.forEach((p, i) => {
      M.compose(new THREE.Vector3(p.x, p.y, 0), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), r() * 6.28), new THREE.Vector3(p.s, p.s, p.s));
      gm.setMatrixAt(i, M);
      tm.setMatrixAt(i, M);
    });
    for (const m of [gm, tm]) {
      m.instanceMatrix.needsUpdate = true;
      m.userData.bilgi = bilgiler.hurma;
      tiklanabilir.push(m);
      isaretle(m, { tamam: true });
      sahne.add(m);
    }
  }

  // ---- Sur (Erken Hanedan; "sonraki katman") ----
  {
    const parcalar: THREE.BufferGeometry[] = [];
    const N = 150;
    const M4 = new THREE.Matrix4();
    const nokta = (t: number) => [sur.a * Math.cos(t), sur.b * Math.sin(t)] as [number, number];
    let yay = 0;
    let sonBurc = 0;
    let onceki = nokta(0);
    const burclar: [number, number][] = [];
    for (let i = 1; i <= N; i++) {
      const t = (i / N) * Math.PI * 2;
      const p = nokta(t);
      const dx = p[0] - onceki[0], dy = p[1] - onceki[1];
      const uzun = Math.hypot(dx, dy);
      const g = new THREE.BoxGeometry(uzun + 0.6, sur.kalin, sur.h);
      kutuUV(g, uzun + 0.6, sur.kalin, sur.h, 4);
      M4.compose(new THREE.Vector3((p[0] + onceki[0]) / 2, (p[1] + onceki[1]) / 2, sur.h / 2), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.atan2(dy, dx)), new THREE.Vector3(1, 1, 1));
      g.applyMatrix4(M4);
      parcalar.push(g);
      yay += uzun;
      if (yay - sonBurc >= sur.burcAralik) {
        sonBurc = yay;
        burclar.push(p);
      }
      onceki = p;
    }
    for (const [x, y] of burclar) {
      const g = new THREE.CylinderGeometry(5.5, 6.2, sur.h + 3, 18);
      g.rotateX(Math.PI / 2);
      g.translate(x, y, (sur.h + 3) / 2);
      parcalar.push(g);
    }
    const sg = mergeGeometries(parcalar, false)!;
    const sm = new THREE.Mesh(sg, matKerpKoyu);
    isaretle(sm, { bilgi: bilgiler.sur, tamam: true, kenar: false });
    sm.visible = false;
    sahne.add(sm);
    sonraGruplari.push(sm);
  }

  // ---- Çarpışma: Anu terası ve rampa ----
  const anuYerel = (x: number, y: number): [number, number] => rot(x - anu.merkez.x, y - anu.merkez.y, -anu.don * RAD);
  const rampaBas = -anu.ust.v / 2 - anu.rampaUzun;
  const rampadaMi = (u: number, v: number, pay = 0) => Math.abs(u) <= anu.rampaGenis / 2 + pay && v >= rampaBas && v <= -anu.ust.v / 2;
  /** Zemin yüksekliği: teras üstü, rampa ya da düz zemin. */
  function zOf(x: number, y: number): number {
    const [u, v] = anuYerel(x, y);
    if (Math.abs(u) <= anu.ust.u / 2 && Math.abs(v) <= anu.ust.v / 2) return anu.yuk + 0.3;
    if (rampadaMi(u, v)) return sinirla(((v - rampaBas) / anu.rampaUzun) * anu.yuk, 0, anu.yuk) + 0.3 * sinirla((v - rampaBas) / anu.rampaUzun, 0, 1);
    return 0;
  }
  carpismalar.push({
    x: anu.merkez.x, y: anu.merkez.y, hu: anu.taban.u / 2, hv: anu.taban.v / 2, don: anu.don, zMin: -1, zMax: 6, ad: 'Anu terası',
    gecit: (x, y) => {
      const [u, v] = anuYerel(x, y);
      return rampadaMi(u, v, 0.2) || (Math.abs(u) <= anu.ust.u / 2 && Math.abs(v) <= anu.ust.v / 2);
    },
  });
  // Beyaz Tapınak (üstte, yalnız sonraki katmanda)
  const beyazCarp: Carpisma = { x: anu.merkez.x, y: anu.merkez.y, hu: beyazTapinak.u / 2, hv: beyazTapinak.v / 2, don: beyazTapinak.don, zMin: 6, zMax: 99, ad: 'Beyaz Tapınak', katman: 'sonra' };
  carpismalar.push(beyazCarp);
  carpismalar.push({
    x: anu.merkez.x, y: anu.merkez.y, hu: anuUstYapi.u / 2, hv: anuUstYapi.v / 2, don: anu.don, zMin: 6, zMax: 99, ad: 'Teras yapısı',
  });
  let beyazAcik = false;

  // ---- Güneş ----
  const durum = { gun: don.yaz * 0.55, saat: 16.6, mod: 'gercek' as 'gercek' | 'isaret' | 'kazi', yurume: false, yonler: false };
  let sonGunes = gunesUfuk(cag, durum.gun, durum.saat);
  const gokTepe = new THREE.Color();
  const gokUfuk = new THREE.Color();
  const sRGB = (c: RGB) => new THREE.Color().setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.SRGBColorSpace);

  function gunesYerlestir() {
    const v = gunesVektoru(sonGunes.yon, sonGunes.yuk);
    // gölge penceresi: bakışın merkezi etrafında; yürürken küçük (ince), havadan büyük
    let cx: number, cy: number, kenar: number;
    if (durum.yurume) {
      cx = kamera.position.x; cy = kamera.position.y; kenar = 80;
    } else {
      cx = kontrol.target.x; cy = kontrol.target.y;
      kenar = sinirla(kamera.position.distanceTo(kontrol.target) * 0.9, 60, 380);
    }
    const adim = (2 * kenar) / HARITA;
    cx = Math.round(cx / adim) * adim;
    cy = Math.round(cy / adim) * adim;
    const hedefZ = durum.yurume ? Math.max(0, kamera.position.z - 1.7) : kontrol.target.z;
    gunes.target.position.set(cx, cy, hedefZ);
    gunes.position.set(cx + v[0] * 600, cy + v[1] * 600, hedefZ + v[2] * 600);
    const sk = gunes.shadow.camera;
    sk.left = -kenar; sk.right = kenar; sk.top = kenar; sk.bottom = -kenar;
    sk.near = 100; sk.far = 1300;
    sk.updateProjectionMatrix();
    gunes.target.updateMatrixWorld();
    gunesDiski.position.set(kamera.position.x + v[0] * 2300, kamera.position.y + v[1] * 2300, v[2] * 2300);
    kubbe.position.copy(kamera.position);
  }

  function gokuBoya() {
    const gok = gokRengi(sonGunes.yuk);
    gokTepe.copy(sRGB(gok.tepe));
    gokUfuk.copy(sRGB(gok.ufuk));
    const v = gunesVektoru(sonGunes.yon, sonGunes.yuk);
    const pos = kubbeGeo.attributes.position as THREE.BufferAttribute;
    const col = kubbeGeo.attributes.color as THREE.BufferAttribute;
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i) / 2600;
      const t = Math.pow(1 - sinirla(z, 0, 1), 2.6);
      c.copy(gokTepe).lerp(gokUfuk, t);
      const dx = pos.getX(i) / 2600, dy = pos.getY(i) / 2600;
      const cosA = dx * v[0] + dy * v[1] + z * v[2];
      const parilti = Math.pow(Math.max(0, cosA), 12) * 0.35 * (0.4 + gok.parilti) + Math.pow(Math.max(0, cosA), 220) * 1.2 * gok.isik;
      c.r += parilti * 1.0;
      c.g += parilti * 0.78;
      c.b += parilti * 0.5;
      col.setXYZ(i, c.r, c.g, c.b);
    }
    col.needsUpdate = true;
    (sahne.fog as THREE.Fog).color.copy(gokUfuk).lerp(new THREE.Color(0xb8a98a), 0.25);
    gunesDiski.visible = sonGunes.yuk > -1;
    ortamGunes.position.set(v[0] * 2300, v[1] * 2300, v[2] * 2300);
    ortamGunes.visible = sonGunes.yuk > -1;
    const eski = ortamHedef;
    ortamHedef = pmrem.fromScene(ortamSahne, 0, 10, 4000);
    sahne.environment = ortamHedef.texture;
    eski?.dispose();
    (gunesDiski.material as THREE.MeshBasicMaterial).color.setRGB(1, 0.92 - 0.15 * sinirla(1 - sonGunes.yuk / 25, 0, 1), 0.78 - 0.3 * sinirla(1 - sonGunes.yuk / 25, 0, 1));
    return gok;
  }

  function gunesGuncelle() {
    sonGunes = gunesUfuk(cag, durum.gun, durum.saat);
    const g = sonGunes;
    const gok = gokuBoya();
    const gunduz = sinirla(Math.sin(Math.max(0, g.yuk) * RAD) * 3.2, 0, 1);
    gunes.intensity = 3.2 * gunduz;
    gunes.color.setRGB(1, 0.84 + 0.16 * gunduz, 0.66 + 0.34 * gunduz);
    hemi.intensity = 0.12 + 0.85 * sinirla((g.yuk + 9) / 11, 0, 1);
    hemi.color.copy(gokTepe).lerp(new THREE.Color(1, 1, 1), 0.35);
    matSu.emissive.copy(gokUfuk).multiplyScalar(0.18 * gok.isik);
    gunesYerlestir();
    kap.style.background = `linear-gradient(180deg, ${renkCss(gok.tepe)} 0%, ${renkCss(gok.ufuk)} 100%)`;
    // HUD
    const hud = q('[data-ur-hud]');
    if (hud) {
      const yonAd = yon8[Math.round(g.yon / 45) % 8];
      hud.textContent = g.yuk > 0 ? `Güneş ufkun ${sayiTr(g.yuk, 0)}° üstünde, yön ${sayiTr(g.yon, 0)}° (${yonAd})` : `Güneş ufkun ${sayiTr(-g.yuk, 0)}° altında: gece, gölge yok`;
    }
    const gy = q('[data-ur-gun-yazi]');
    if (gy) gy.textContent = gunAdi(durum.gun);
    const sy = q('[data-ur-saat-yazi]');
    if (sy) {
      const s = Math.floor(durum.saat), dk = Math.round((durum.saat - s) * 60);
      sy.textContent = `${String(dk === 60 ? s + 1 : s).padStart(2, '0')}:${String(dk === 60 ? 0 : dk).padStart(2, '0')}`;
    }
    const ez = q('[data-ur-egiklik]');
    if (ez) ez.textContent = `Güneşin sapması ${sayiTr(gunesDurumu(cag, durum.gun).sapma, 1)}°`;
    yonGuncelle();
    iste();
  }

  function gunAdi(d: number) {
    const dn: [string, string, number][] = [
      ['ilkbahar ekinoksu', 'ilkbahar ekinoksundan', 0],
      ['yaz gündönümü', 'yaz gündönümünden', don.yaz],
      ['sonbahar ekinoksu', 'sonbahar ekinoksundan', don.sonbahar],
      ['kış gündönümü', 'kış gündönümünden', don.kis],
    ];
    const [ad, abl, g] = dn.reduce((a, b) => (Math.abs(b[2] - d) < Math.abs(a[2] - d) ? b : a));
    const fark = d - g;
    const dis = Math.abs(fark) <= 3 ? `≈ ${ad}` : `${abl} ${sayiTr(Math.abs(fark), 0)} gün ${fark > 0 ? 'sonra' : 'önce'}`;
    return `${sayiTr(d, 0)}. gün (${dis})`;
  }

  // ---- "Bina neye bakıyor?": Beyaz Tapınak ekseni ve güneşin dönüm noktası yönleri ----
  const yonGrubu = new THREE.Group();
  yonGrubu.position.copy(new THREE.Vector3(anu.merkez.x, anu.merkez.y, anu.yuk + 0.9));
  yonGrubu.visible = false;
  sahne.add(yonGrubu);
  const yonCizgileri: { cizgi: THREE.Line; ad: string }[] = [];
  const RENKLER: Record<string, string> = {
    'Yaz gündönümü doğuşu': '#e08a2c', 'Yaz gündönümü batışı': '#e08a2c',
    'Ekinoks doğuşu': '#f2efe2', 'Ekinoks batışı': '#f2efe2',
    'Kış gündönümü doğuşu': '#5b8fd0', 'Kış gündönümü batışı': '#5b8fd0',
  };
  let eksenOfset = 0; // derece, saat yönünün tersine
  function azimutdanVektor(az: number, L: number): THREE.Vector3 {
    return new THREE.Vector3(Math.sin(az * RAD) * L, Math.cos(az * RAD) * L, 0);
  }
  function yonCizgileriniKur() {
    for (const s of yonCizgileri) {
      yonGrubu.remove(s.cizgi);
      s.cizgi.geometry.dispose();
    }
    yonCizgileri.length = 0;
    for (const f of yonFarklari(cag, 0)) {
      const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), azimutdanVektor(f.azimut, 85)]);
      const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: RENKLER[f.ad], transparent: true, opacity: 0.95, depthTest: false }));
      l.renderOrder = 5;
      yonGrubu.add(l);
      yonCizgileri.push({ cizgi: l, ad: f.ad });
    }
    // bina doğrultuları: uzun ve kısa eksen (kesikli beyaz)
    const g = new THREE.BufferGeometry().setFromPoints([azimutdanVektor(0, -60), azimutdanVektor(0, 60)]);
    for (let i = 0; i < 2; i++) {
      const l = new THREE.Line(g.clone(), new THREE.LineDashedMaterial({ color: '#ffffff', dashSize: 3, gapSize: 2, depthTest: false }));
      l.computeLineDistances();
      l.renderOrder = 6;
      l.userData.eksen = i;
      yonGrubu.add(l);
    }
  }
  yonCizgileriniKur();
  function tapinakUzunAzimut() {
    // beyazGrup yerel dönüşü, anuGrup dönüşü üzerine biner: dünya dönüşü θ (derece, saat yönünün tersine); uzun eksen x yönünde → azimut = 90 − θ
    const th = anu.don + tapinakDonus0 + eksenOfset;
    return norm360(90 - th);
  }
  function yonGuncelle() {
    const A = tapinakUzunAzimut();
    beyazGrup.rotation.z = (tapinakDonus0 + eksenOfset) * RAD;
    beyazCarp.don = beyazTapinak.don + eksenOfset;
    // kesikli eksen çizgileri
    yonGrubu.children.forEach((c) => {
      if (c.userData.eksen === undefined) return;
      const az = c.userData.eksen === 0 ? A : A + 90;
      const l = c as THREE.Line;
      l.geometry.setFromPoints([azimutdanVektor(az, -60), azimutdanVektor(az, 60)]);
      l.computeLineDistances();
    });
    const kutuEl = q('[data-ur-yon-cikti]');
    const sa = q('[data-ur-eksen-yazi]');
    if (sa) sa.textContent = `${eksenOfset > 0 ? '+' : ''}${eksenOfset}°`;
    if (!kutuEl) return;
    const fark = yonFarklari(cag, A);
    const bas = document.createElement('p');
    bas.textContent = `Uzun eksen ${sayiTr(A % 180, 0)}° – ${sayiTr((A % 180) + 180, 0)}°; duvar doğrultuları ${[0, 1, 2, 3].map((k) => sayiTr(norm360(A + 90 * k), 0) + '°').join(', ')}.`;
    const tablo = document.createElement('table');
    const ust = document.createElement('tr');
    for (const t of ['Güneşin yönü', 'Azimut', 'En yakın duvar doğrultusu', 'Fark']) {
      const th = document.createElement('th');
      th.textContent = t;
      ust.append(th);
    }
    tablo.append(ust);
    for (const f of fark) {
      const en = dortluFark(A, f.azimut);
      const tr = document.createElement('tr');
      const hucre = [f.ad, `${sayiTr(f.azimut, 1)}°`, `${sayiTr(en.yon, 0)}°`, `${sayiTr(en.fark, 1)}°`];
      hucre.forEach((t, i) => {
        const td = document.createElement('td');
        td.textContent = t;
        if (i === 0) td.style.color = RENKLER[f.ad];
        if (i === 3 && en.fark < 1.5) td.style.fontWeight = '700';
        tr.append(td);
      });
      tablo.append(tr);
    }
    kutuEl.replaceChildren(bas, tablo);
  }

  // ---- Katman anahtarı ----
  function katman(acik: boolean) {
    beyazAcik = acik;
    for (const o of sonraGruplari) o.visible = acik && !(durum.mod === 'kazi' && tamamlar.includes(o));
    for (const o of oncekiGruplari) o.visible = !acik && durum.mod !== 'kazi';
    const bt = q<HTMLInputElement>('[data-ur-katman]');
    if (bt) bt.checked = acik;
    const ya = q('[data-ur-katman-yazi]');
    if (ya) ya.textContent = acik ? 'Uruk III ve Erken Hanedan (yaklaşık MÖ 3100–2900 ve sonrası)' : 'Uruk IV (yaklaşık MÖ 3300)';
    modUygula();
    iste();
  }

  // ---- Görünüm modu ----
  function modUygula() {
    const kazi = durum.mod === 'kazi', isaret = durum.mod === 'isaret';
    for (const o of tamamlar) {
      const sonra = sonraGruplari.includes(o), once = oncekiGruplari.includes(o);
      o.visible = !kazi && (sonra ? beyazAcik : once ? !beyazAcik : true);
    }
    // Beyaz Tapınak'ın bulgu bilgisi (plan, köşelerin yönü) tamamlama olarak işaretli yükseklikle birlikte gizlenir; plan izi yine de çizilir
    for (const k of kenarlar) k.mesh.material = isaret ? (k.soluk as THREE.Material) : (k.orijinal as THREE.Material);
    for (const c of cizgiler) c.visible = isaret;
    const sec = qa<HTMLInputElement>('input[name="ur-mod"]');
    sec.forEach((r) => (r.checked = r.value === durum.mod));
    planIzleriGuncelle();
    iste();
  }
  const beyazIz = new THREE.Mesh(new THREE.PlaneGeometry(beyazTapinak.u, beyazTapinak.v), matIz);
  beyazIz.position.z = anu.yuk + 0.36;
  beyazIz.userData.bilgi = bilgiler.beyazTapinak;
  beyazIz.visible = false;
  beyazGrup.parent!.add(beyazIz);
  function planIzleriGuncelle() {
    beyazIz.visible = durum.mod === 'kazi' && beyazAcik;
    beyazIz.rotation.z = beyazGrup.rotation.z;
    if (beyazIz.visible && !tiklanabilir.includes(beyazIz)) tiklanabilir.push(beyazIz);
  }

  // ---- Bilgi paneli ----
  const bilgiKutu = q('[data-ur-bilgi]');
  function bilgiGoster(b: Bilgi) {
    if (!bilgiKutu) return;
    const e = etiketBul(b.etiket);
    bilgiKutu.replaceChildren();
    const ust = document.createElement('div');
    ust.className = 'ur-bilgi-ust';
    if (e) {
      const r = document.createElement('span');
      r.className = 'ur-rozet';
      r.style.setProperty('--e', e.renk);
      r.textContent = e.ad;
      ust.append(r);
    }
    const h = document.createElement('strong');
    h.textContent = b.ad;
    ust.append(h);
    const p = document.createElement('p');
    p.textContent = b.metin;
    bilgiKutu.append(ust, p);
    if (b.kaynak) {
      const k = document.createElement('p');
      k.className = 'ur-kaynak';
      k.append('Kaynak: ');
      if (b.kaynakUrl) {
        const a = document.createElement('a');
        a.href = b.kaynakUrl;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.textContent = b.kaynak;
        k.append(a);
      } else k.append(b.kaynak);
      bilgiKutu.append(k);
    }
  }
  const sm = q('[data-ur-sematik]');
  if (sm) sm.textContent = sematikNot;

  // ---- Kamera ön ayarları (havadan) ----
  const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const kameraAyar: Record<string, { konum: THREE.Vector3; hedef: THREE.Vector3; fov: number }> = {
    genel: { konum: v3(300, -430, 150), hedef: v3(-30, 30, 8), fov: 44 },
    anu: { konum: v3(anu.merkez.x + 60, anu.merkez.y - 95, 48), hedef: v3(anu.merkez.x, anu.merkez.y, 7), fov: 42 },
    eanna: { konum: v3(eanna.merkez.x - 20, eanna.merkez.y - 150, 70), hedef: v3(eanna.merkez.x + 10, eanna.merkez.y + 15, 4), fov: 42 },
    kanal: { konum: v3(40, -190, 26), hedef: v3(20, -90, 2), fov: 46 },
  };
  let kameraTween = 0;
  function kameraGit(ad: string) {
    const a = kameraAyar[ad];
    if (!a) return;
    if (durum.yurume) havayaDon();
    cancelAnimationFrame(kameraTween);
    qa<HTMLButtonElement>('[data-ur-kamera]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.urKamera === ad)));
    if (!animAcik()) {
      kamera.position.copy(a.konum);
      kontrol.target.copy(a.hedef);
      kamera.fov = a.fov;
      kamera.updateProjectionMatrix();
      kontrol.update();
      gunesYerlestir();
      iste();
      return;
    }
    const p0 = kamera.position.clone(), h0 = kontrol.target.clone(), f0 = kamera.fov, t0 = performance.now(), sure = 1200;
    const adim = (now: number) => {
      const x = sinirla((now - t0) / sure, 0, 1);
      const t = x * x * (3 - 2 * x);
      kamera.position.lerpVectors(p0, a.konum, t);
      kontrol.target.lerpVectors(h0, a.hedef, t);
      kamera.fov = f0 + (a.fov - f0) * t;
      kamera.updateProjectionMatrix();
      kontrol.update();
      gunesYerlestir();
      iste();
      if (x < 1) kameraTween = requestAnimationFrame(adim);
    };
    kameraTween = requestAnimationFrame(adim);
  }
  kamera.position.copy(kameraAyar.genel.konum);
  kontrol.target.copy(kameraAyar.genel.hedef);
  kontrol.update();

  // ---- Yürüme ----
  const yurume = { x: 0, y: 0, yaw: 0, pitch: -0.05, tus: new Set<string>(), joy: { x: 0, y: 0 } };
  let yurumeKare = 0;
  let sonZaman = 0;

  function engelli(x: number, y: number, z: number): boolean {
    const el = (x / SINIR.a) ** 2 + (y / SINIR.b) ** 2;
    if (el > 1) return true;
    for (const s of suCizgileri) for (const p of s.nokta) if ((p[0] - x) ** 2 + (p[1] - y) ** 2 < s.r * s.r) return true;
    const R = 0.45;
    for (const c of carpismalar) {
      if (z < c.zMin || z > c.zMax) continue;
      if (c.katman === 'sonra' && !beyazAcik) continue;
      if (c.ad === 'Teras yapısı' && beyazAcik) continue;
      const [lx, ly] = rot(x - c.x, y - c.y, -c.don * RAD);
      if (Math.abs(lx) < c.hu + R && Math.abs(ly) < c.hv + R) {
        if (c.gecit && c.gecit(x, y)) continue;
        return true;
      }
    }
    return false;
  }
  function adimAt(dx: number, dy: number) {
    const z0 = zOf(yurume.x, yurume.y);
    const dene = (x: number, y: number) => {
      const z1 = zOf(x, y);
      if (Math.abs(z1 - z0) > 0.7) return false;
      return !engelli(x, y, z0);
    };
    const nx = yurume.x + dx, ny = yurume.y + dy;
    if (dene(nx, ny)) {
      yurume.x = nx;
      yurume.y = ny;
    } else if (dene(nx, yurume.y)) yurume.x = nx;
    else if (dene(yurume.x, ny)) yurume.y = ny;
  }
  function yurumeKamera() {
    const z = zOf(yurume.x, yurume.y) + 1.7;
    kamera.position.set(yurume.x, yurume.y, z);
    const cp = Math.cos(yurume.pitch);
    kamera.lookAt(yurume.x + Math.sin(yurume.yaw) * cp, yurume.y + Math.cos(yurume.yaw) * cp, z + Math.sin(yurume.pitch));
  }
  function yurumeDongusu(now: number) {
    yurumeKare = 0;
    if (!durum.yurume) return;
    const dt = Math.min(0.1, (now - sonZaman) / 1000 || 0.016);
    sonZaman = now;
    let ileri = 0, yan = 0;
    if (yurume.tus.has('w') || yurume.tus.has('arrowup')) ileri += 1;
    if (yurume.tus.has('s') || yurume.tus.has('arrowdown')) ileri -= 1;
    if (yurume.tus.has('d') || yurume.tus.has('arrowright')) yan += 1;
    if (yurume.tus.has('a') || yurume.tus.has('arrowleft')) yan -= 1;
    ileri += -yurume.joy.y;
    yan += yurume.joy.x;
    const hiz = (yurume.tus.has('shift') ? 9 : 3.2) * dt;
    if (ileri || yan) {
      const len = Math.hypot(ileri, yan) || 1;
      const fx = Math.sin(yurume.yaw), fy = Math.cos(yurume.yaw);
      const sx = Math.cos(yurume.yaw), sy = -Math.sin(yurume.yaw);
      adimAt(((fx * ileri + sx * yan) / Math.max(1, len)) * hiz, ((fy * ileri + sy * yan) / Math.max(1, len)) * hiz);
      yurumeKamera();
      gunesYerlestir();
      iste();
      yurumeKare = requestAnimationFrame(yurumeDongusu);
    }
  }
  function yurumeBaslat() {
    if (!yurumeKare && durum.yurume && gorunuyor()) {
      sonZaman = performance.now();
      yurumeKare = requestAnimationFrame(yurumeDongusu);
    }
  }
  function yuruBasla(ad: 'eanna' | 'anu') {
    cancelAnimationFrame(kameraTween);
    durum.yurume = true;
    kontrol.enabled = false;
    kamera.fov = 62;
    kamera.updateProjectionMatrix();
    kamera.near = 0.15;
    kamera.updateProjectionMatrix();
    if (ad === 'eanna') {
      const [wx, wy] = rot(0, -34, eanna.don * RAD);
      yurume.x = eanna.merkez.x + wx;
      yurume.y = eanna.merkez.y + wy;
      yurume.yaw = Math.atan2(eanna.merkez.x - yurume.x, eanna.merkez.y - yurume.y);
    } else {
      const [wx, wy] = rot(0, rampaBas - 6, anu.don * RAD);
      yurume.x = anu.merkez.x + wx;
      yurume.y = anu.merkez.y + wy;
      yurume.yaw = Math.atan2(anu.merkez.x - yurume.x, anu.merkez.y - yurume.y);
    }
    yurume.pitch = ad === 'anu' ? 0.12 : -0.03;
    yurumeKamera();
    q('[data-ur-yurume-ipucu]')?.removeAttribute('hidden');
    q('[data-ur-ipucu]')?.setAttribute('hidden', '');
    q('[data-ur-joy]')?.removeAttribute('hidden');
    qa<HTMLButtonElement>('[data-ur-kamera]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
    qa<HTMLButtonElement>('[data-ur-yuru]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.urYuru === ad)));
    gunesYerlestir();
    iste();
  }
  function havayaDon() {
    durum.yurume = false;
    kontrol.enabled = true;
    cancelAnimationFrame(yurumeKare);
    yurumeKare = 0;
    yurume.tus.clear();
    kamera.near = 0.3;
    kamera.fov = 42;
    kamera.updateProjectionMatrix();
    q('[data-ur-yurume-ipucu]')?.setAttribute('hidden', '');
    q('[data-ur-ipucu]')?.removeAttribute('hidden');
    q('[data-ur-joy]')?.setAttribute('hidden', '');
    qa<HTMLButtonElement>('[data-ur-yuru]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
    kameraGit('genel');
  }

  const tusAsagi = (e: KeyboardEvent) => {
    if (!durum.yurume) return;
    const hedef = e.target as HTMLElement | null;
    if (hedef && /^(INPUT|TEXTAREA|SELECT)$/.test(hedef.tagName)) return;
    const k = e.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'shift', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
      yurume.tus.add(k);
      if (k.startsWith('arrow')) e.preventDefault();
      yurumeBaslat();
    }
    if (k === 'escape') havayaDon();
  };
  const tusYukari = (e: KeyboardEvent) => yurume.tus.delete(e.key.toLowerCase());
  window.addEventListener('keydown', tusAsagi);
  window.addEventListener('keyup', tusYukari);
  const odakKaybi = () => yurume.tus.clear();
  window.addEventListener('blur', odakKaybi);

  // Bakış: yürürken sürükle
  let bak: { x: number; y: number } | null = null;
  renderer.domElement.addEventListener('pointerdown', (e) => {
    basla = { x: e.clientX, y: e.clientY };
    if (durum.yurume) {
      bak = { x: e.clientX, y: e.clientY };
      renderer.domElement.setPointerCapture(e.pointerId);
      renderer.domElement.focus?.();
    }
  });
  renderer.domElement.addEventListener('pointermove', (e) => {
    if (!durum.yurume || !bak) return;
    yurume.yaw += (e.clientX - bak.x) * 0.0042;
    yurume.pitch = sinirla(yurume.pitch - (e.clientY - bak.y) * 0.0035, -1.2, 1.2);
    bak = { x: e.clientX, y: e.clientY };
    yurumeKamera();
    iste();
  });
  renderer.domElement.addEventListener('pointerup', (e) => {
    bak = null;
    tikla(e);
  });
  renderer.domElement.tabIndex = 0;

  // Dokunmatik joystick
  {
    const joy = q('[data-ur-joy]');
    const tut = joy?.querySelector<HTMLElement>('[data-ur-joy-tut]');
    if (joy && tut) {
      let aktif = false;
      const git = (e: PointerEvent) => {
        const r = joy.getBoundingClientRect();
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        let dx = (e.clientX - cx) / (r.width / 2), dy = (e.clientY - cy) / (r.height / 2);
        const l = Math.hypot(dx, dy);
        if (l > 1) { dx /= l; dy /= l; }
        yurume.joy.x = dx;
        yurume.joy.y = dy;
        tut.style.transform = `translate(${dx * 34}px, ${dy * 34}px)`;
        yurumeBaslat();
      };
      joy.addEventListener('pointerdown', (e) => { aktif = true; joy.setPointerCapture(e.pointerId); git(e); });
      joy.addEventListener('pointermove', (e) => { if (aktif) git(e); });
      const birak = () => { aktif = false; yurume.joy.x = 0; yurume.joy.y = 0; tut.style.transform = ''; };
      joy.addEventListener('pointerup', birak);
      joy.addEventListener('pointercancel', birak);
    }
  }

  // ---- Tıklama ----
  const ray = new THREE.Raycaster();
  const isaretci = new THREE.Vector2();
  let basla: { x: number; y: number } | null = null;
  const gorunurMu = (o: THREE.Object3D) => {
    for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return false;
    return true;
  };
  function tikla(e: PointerEvent) {
    if (!basla || Math.hypot(e.clientX - basla.x, e.clientY - basla.y) > 5) return;
    basla = null;
    const r = renderer.domElement.getBoundingClientRect();
    isaretci.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(isaretci, kamera);
    const adaylar = [...tiklanabilir.filter(gorunurMu), zemin];
    const v = ray.intersectObjects(adaylar, false)[0];
    if (v && v.object.userData.bilgi) bilgiGoster(v.object.userData.bilgi as Bilgi);
  }

  // ---- Kontroller ----
  const gunKay = q<HTMLInputElement>('[data-ur-gun]');
  const saatKay = q<HTMLInputElement>('[data-ur-saat]');
  if (gunKay) {
    gunKay.max = String(Math.floor(TROPIK_YIL));
    gunKay.value = String(Math.round(durum.gun));
    gunKay.addEventListener('input', () => { durum.gun = +gunKay.value; gunesGuncelle(); });
  }
  if (saatKay) {
    saatKay.value = String(durum.saat);
    saatKay.addEventListener('input', () => { durum.saat = +saatKay.value; gunesGuncelle(); });
  }
  qa<HTMLButtonElement>('[data-ur-don]').forEach((b) =>
    b.addEventListener('click', () => {
      const k = b.dataset.urDon as keyof typeof don;
      durum.gun = don[k];
      if (gunKay) gunKay.value = String(Math.round(durum.gun));
      gunesGuncelle();
    }),
  );
  qa<HTMLButtonElement>('[data-ur-kamera]').forEach((b) => b.addEventListener('click', () => kameraGit(b.dataset.urKamera!)));
  qa<HTMLButtonElement>('[data-ur-yuru]').forEach((b) => b.addEventListener('click', () => (b.getAttribute('aria-pressed') === 'true' ? havayaDon() : yuruBasla(b.dataset.urYuru as 'eanna' | 'anu'))));
  q<HTMLInputElement>('[data-ur-katman]')?.addEventListener('change', (e) => katman((e.target as HTMLInputElement).checked));
  qa<HTMLInputElement>('input[name="ur-mod"]').forEach((r) =>
    r.addEventListener('change', () => {
      if (!r.checked) return;
      durum.mod = r.value as typeof durum.mod;
      katman(beyazAcik);
    }),
  );
  const eksenKay = q<HTMLInputElement>('[data-ur-eksen]');
  eksenKay?.addEventListener('input', () => {
    eksenOfset = +eksenKay.value;
    if (!beyazAcik) katman(true);
    yonGuncelle();
    planIzleriGuncelle();
    iste();
  });
  q('[data-ur-eksen-sifirla]')?.addEventListener('click', () => {
    eksenOfset = 0;
    if (eksenKay) eksenKay.value = '0';
    yonGuncelle();
    planIzleriGuncelle();
    iste();
  });
  q<HTMLInputElement>('[data-ur-yonler]')?.addEventListener('change', (e) => {
    durum.yonler = (e.target as HTMLInputElement).checked;
    yonGrubu.visible = durum.yonler;
    if (durum.yonler && !beyazAcik) katman(true);
    if (durum.yonler) kameraGit('anu');
    iste();
  });

  // ---- Boyut, çizim isteği, görünürlük ----
  let kareId = 0;
  let ekranda = true;
  const gorunuyor = () => ekranda && !document.hidden;
  function iste() {
    if (kareId || !gorunuyor()) return;
    kareId = requestAnimationFrame(kare);
  }
  function kare() {
    kareId = 0;
    if (!gorunuyor()) return;
    const hareket = durum.yurume ? false : kontrol.update();
    if (!durum.yurume) gunesYerlestir();
    renderer.render(sahne, kamera);
    if (hareket) iste();
  }
  function boyutla() {
    const w = kap.clientWidth, h = kap.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    kamera.aspect = w / h;
    kamera.updateProjectionMatrix();
    iste();
  }
  const izleyici = new ResizeObserver(boyutla);
  izleyici.observe(kap);
  const gozlem = new IntersectionObserver((k) => {
    ekranda = k.some((x) => x.isIntersecting);
    if (ekranda) iste();
    else {
      cancelAnimationFrame(yurumeKare);
      yurumeKare = 0;
      yurume.tus.clear();
    }
  });
  gozlem.observe(kap);
  const gorunurlukDegisti = () => {
    if (!document.hidden) iste();
    else yurume.tus.clear();
  };
  document.addEventListener('visibilitychange', gorunurlukDegisti);
  kontrol.addEventListener('change', iste);

  gunesGuncelle();
  katman(false);
  modUygula();
  boyutla();
  bilgiGoster({
    ad: 'Geç Uruk kenti (şematik)',
    etiket: 'tamamlama',
    metin: 'Sağdaki Anu terası ve Eanna alanı kazılarda bulunan planlara dayanıyor; aradaki evleri, su yollarını ve yüksekliklerin çoğunu ben tamamladım. Bir yapıya, tabletli avluya ya da suya tıkla; "Yalnız kazıyla bilinen" görünümünde yalnız plan izleri kalır.',
  });

  ayrilirkenYap(() => {
    cancelAnimationFrame(kareId);
    cancelAnimationFrame(kameraTween);
    cancelAnimationFrame(yurumeKare);
    izleyici.disconnect();
    gozlem.disconnect();
    document.removeEventListener('visibilitychange', gorunurlukDegisti);
    window.removeEventListener('keydown', tusAsagi);
    window.removeEventListener('keyup', tusYukari);
    window.removeEventListener('blur', odakKaybi);
    kap.removeEventListener('wheel', tekerlek, { capture: true } as EventListenerOptions);
    kontrol.dispose();
    const texler = new Set<THREE.Texture>();
    sahne.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      for (const x of Array.isArray(mat) ? mat : mat ? [mat] : []) {
        const s = x as THREE.MeshStandardMaterial;
        if (s.map) texler.add(s.map);
        if (s.bumpMap) texler.add(s.bumpMap);
        x.dispose();
      }
    });
    texler.forEach((t) => t.dispose());
    ortamHedef?.dispose();
    pmrem.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  });

  (kok as HTMLElement & { __ur?: unknown }).__ur = {
    durum,
    kameraGit,
    ciz: () => renderer.render(sahne, kamera),
    gunes: () => sonGunes,
    yuruBasla,
    havayaDon,
    katman,
    mod: (m: 'gercek' | 'isaret' | 'kazi') => { durum.mod = m; katman(beyazAcik); },
    yurume,
    yurumeKamera,
    adim: adimAt,
    zOf,
    donumler: don,
    ayarla: (gun: number, saat: number) => { durum.gun = gun; durum.saat = saat; gunesGuncelle(); },
    dogusAzimut: (d: number) => dogusAzimut(gunesDurumu(cag, d).sapma),
    sayac: () => ({ cizim: renderer.info.render.calls, ucgen: renderer.info.render.triangles, doku: renderer.info.memory.textures }),
  };
}
