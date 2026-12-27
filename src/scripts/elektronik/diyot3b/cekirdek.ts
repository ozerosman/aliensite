// DİYOT 3B SAHNELERİNİN ORTAK ÇEKİRDEĞİ: motor (çizim yalnız bir şey değişince), malzemeler, diyot gövdesi, kesit, kamera.
// Birim: santimetre. Eksenler: x sağ, y yukarı, z izleyiciye doğru. Diyotun ekseni x'tir; anot solda, katot (bantlı uç) sağda.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ayrilirkenYap } from '../../sayfa';
import { animAcik } from '../../ayarlar.js';

export const RAD = Math.PI / 180;
export const kis = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
export const yum = (a: number, b: number, x: number) => { const t = kis((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const kar = (a: number, b: number, t: number) => a + (b - a) * t;
export const tr = (n: number, k = 0) => n.toLocaleString('tr-TR', { minimumFractionDigits: k, maximumFractionDigits: k });

/** Santimetre cinsinden uzunluğu cm / mm / µm / nm olarak yazar. */
export function olcekYaz(cm: number): string {
  const m = cm / 100;
  if (m >= 0.1) return `${tr(cm, cm >= 100 ? 0 : 1)} cm`;
  if (m >= 1e-3) return `${tr(m * 1e3, m * 1e3 >= 10 ? 0 : 1)} mm`;
  if (m >= 1e-6) return `${tr(m * 1e6, m * 1e6 >= 10 ? 0 : 1)} µm`;
  return `${tr(m * 1e9, m * 1e9 >= 10 ? 0 : 1)} nm`;
}

// ---------------------------------------------------------------- motor
export interface Motor {
  renderer: THREE.WebGLRenderer;
  sahne: THREE.Scene;
  kamera: THREE.PerspectiveCamera;
  kap: HTMLElement;
  /** Bir sonraki karede yeniden çiz */
  iste(): void;
  /** Her karede çağrılır; true dönerse çizilir (bir şey değişti ya da hareket var) */
  kare: ((dt: number) => boolean) | null;
  hareketAz: boolean;
  /** gölge her çizimde yenilensin (hareketli sahne) */
  golgeCanli: boolean;
  /** bir sonraki karede gölgeyi bir kez yenile */
  golgeBir: boolean;
  gorunur: boolean;
}

export function motorKur(kok: HTMLElement): Motor {
  const kap = kok.querySelector<HTMLElement>('[data-sahne]')!;
  const tamKap = kok.querySelector<HTMLElement>('[data-tamkap]')!;
  const tam = kok.querySelector<HTMLButtonElement>('[data-tam]')!;
  const renderer = new THREE.WebGLRenderer({ antialias: true, stencil: true, logarithmicDepthBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  renderer.localClippingEnabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  kap.prepend(renderer.domElement);
  renderer.domElement.style.touchAction = 'none';
  const sahne = new THREE.Scene();
  sahne.background = new THREE.Color(0x15171c);
  const pm = new THREE.PMREMGenerator(renderer);
  sahne.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  sahne.environmentIntensity = 0.85;
  const kamera = new THREE.PerspectiveCamera(40, 1, 0.01, 500);
  const m: Motor = { renderer, sahne, kamera, kap, iste: () => { kirli = true; ayarla(); }, kare: null, hareketAz: !animAcik(), gorunur: false, golgeCanli: true, golgeBir: true };
  let kirli = true;
  let kareId = 0;
  let onceki = 0;
  const calis = () => m.gorunur && !document.hidden;
  function kareFn(simdi: number) {
    const dt = Math.max(0, Math.min(0.05, (simdi - onceki) / 1000));
    onceki = simdi;
    kareId = calis() ? requestAnimationFrame(kareFn) : 0;
    const degisti = m.kare ? m.kare(dt) : false;
    if (degisti || kirli) { kirli = false; if (m.golgeCanli || m.golgeBir) { renderer.shadowMap.needsUpdate = true; m.golgeBir = false; } renderer.render(sahne, kamera); }
  }
  function ayarla() {
    if (calis() && !kareId) { onceki = performance.now(); kareId = requestAnimationFrame(kareFn); }
    else if (!calis() && kareId) { cancelAnimationFrame(kareId); kareId = 0; }
  }
  const boyutla = () => {
    const w = Math.max(2, kap.clientWidth), h = Math.max(2, kap.clientHeight);
    renderer.setSize(w, h, true);
    kamera.aspect = w / h;
    kamera.updateProjectionMatrix();
    kirli = true;
  };
  const ro = new ResizeObserver(boyutla); ro.observe(kap);
  const onSahne = (a: boolean) => { const d = document.documentElement; if (('onSahne' in d.dataset) === a) return; if (a) d.dataset.onSahne = ''; else delete d.dataset.onSahne; window.dispatchEvent(new Event('uzayli:on-sahne')); };
  const io = new IntersectionObserver(([e]) => { m.gorunur = e.isIntersecting; ayarla(); onSahne(e.intersectionRatio > 0.5); }, { threshold: [0, 0.5] });
  io.observe(kap);
  const gizli = () => ayarla();
  document.addEventListener('visibilitychange', gizli);
  tam.hidden = !document.fullscreenEnabled;
  tam.addEventListener('click', () => { if (document.fullscreenElement) document.exitFullscreen(); else tamKap.requestFullscreen(); });
  const tamD = () => { const a = document.fullscreenElement === tamKap; tam.textContent = a ? 'Küçült' : 'Tam ekran'; tam.setAttribute('aria-pressed', String(a)); };
  document.addEventListener('fullscreenchange', tamD);
  boyutla();
  ayrilirkenYap(() => {
    cancelAnimationFrame(kareId); m.gorunur = false; ro.disconnect(); io.disconnect(); onSahne(false);
    document.removeEventListener('visibilitychange', gizli); document.removeEventListener('fullscreenchange', tamD);
    sahne.traverse((o) => { const x = o as THREE.Mesh; x.geometry?.dispose(); (Array.isArray(x.material) ? x.material : x.material ? [x.material] : []).forEach((mm) => mm.dispose()); });
    sahne.environment?.dispose(); pm.dispose(); renderer.dispose(); renderer.domElement.remove();
  });
  return m;
}

// ---------------------------------------------------------------- malzemeler
const std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(p);
export const MAL = {
  bakir: () => std({ color: 0xc27a45, metalness: 1, roughness: 0.32 }),
  pirinc: () => std({ color: 0xc9a24a, metalness: 1, roughness: 0.3 }),
  gumus: () => std({ color: 0xd3d6da, metalness: 1, roughness: 0.28 }),
  epoksi: () => new THREE.MeshPhysicalMaterial({ color: 0x141417, roughness: 0.5, clearcoat: 0.45, clearcoatRoughness: 0.35 }),
  ahsap: () => std({ color: 0x6b4a2e, roughness: 0.75, metalness: 0 }),
  masa: () => std({ color: 0x23262d, roughness: 0.85, metalness: 0 }),
  plastik: (c: number) => std({ color: c, roughness: 0.5, metalness: 0 }),
  silikon: (c: number) => std({ color: c, metalness: 0.6, roughness: 0.28 }),
  tel: (c: number) => std({ color: c, roughness: 0.45, metalness: 0 }),
  deri: () => std({ color: 0xd2a07c, roughness: 0.62, metalness: 0 }),
};

/** Yazı panosu: canvas dokusu olan düzlem */
export function yaziPano(metin: string, en: number, boy: number, renk = '#e9edf5', zemin: string | null = null, px = 64): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = Math.round(en * px); c.height = Math.round(boy * px);
  const g = c.getContext('2d')!;
  if (zemin) { g.fillStyle = zemin; g.fillRect(0, 0, c.width, c.height); }
  g.fillStyle = renk; g.font = `600 ${Math.round(c.height * 0.62)}px Inter, system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(metin, c.width / 2, c.height / 2 + 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return new THREE.Mesh(new THREE.PlaneGeometry(en, boy), new THREE.MeshBasicMaterial({ map: t, transparent: !zemin, toneMapped: false }));
}

// ---------------------------------------------------------------- diyot gövdesi (DO-41, 1N4007 / 1N4733A / 1N5819 aynı kılıf)
export interface Parca { mesh: THREE.Mesh; cap: THREE.Material }
export interface Diyot {
  grup: THREE.Group;
  parcalar: Parca[];
  govde: THREE.Mesh;
  govdeMal: THREE.MeshPhysicalMaterial;
  bant: THREE.Mesh;
  bacaklar: THREE.Mesh[];
  /** Çipin katmanları (anot solda): p, n-, n+ ; Schottky'de metal, n, n+ */
  cipKatman: THREE.Mesh[];
}

export const DO41 = { L: 0.52, R: 0.135, kafaR: 0.095, kafaA: -0.235, cipT: 0.03, bacakL: 2.2, bacakR: 0.0355 };
/** Çip katman sınırları (cm, diyot merkezinden): p⁺ 15 µm, n⁻ 220 µm, n⁺ 60 µm */
export const CIP_X = { p0: -0.015, pn: -0.0135, nn: 0.0085, n1: 0.0145 };

function silindir(r: number, x0: number, x1: number, mal: THREE.Material, seg = 28): THREE.Mesh {
  const g = new THREE.CylinderGeometry(r, r, x1 - x0, seg, 1);
  g.rotateZ(Math.PI / 2);
  g.translate((x0 + x1) / 2, 0, 0);
  return new THREE.Mesh(g, mal);
}
function kutu(x0: number, x1: number, y: number, z: number, mal: THREE.Material): THREE.Mesh {
  const g = new THREE.BoxGeometry(x1 - x0, y, z);
  g.translate((x0 + x1) / 2, 0, 0);
  return new THREE.Mesh(g, mal);
}

export function eksenelDiyot(katmanRenk: [number, number, number] = [0x9c6b73, 0x5f7694, 0x3f5a85], cipYarim = 0.065, bacakL: number = DO41.bacakL): Diyot {
  const grup = new THREE.Group();
  const govdeMal = MAL.epoksi() as THREE.MeshPhysicalMaterial;
  const govde = silindir(DO41.R, -DO41.L / 2, DO41.L / 2, govdeMal, 40);
  const bant = silindir(DO41.R * 1.004, 0.16, 0.24, std({ color: 0xdadde2, roughness: 0.55 }), 40);
  const bakirA = silindir(DO41.kafaR, DO41.kafaA, -0.019, MAL.bakir());
  const bakirB = silindir(DO41.kafaR, 0.019, -DO41.kafaA, MAL.bakir());
  const lehA = silindir(cipYarim * 0.96, -0.019, CIP_X.p0, MAL.gumus());
  const lehB = silindir(cipYarim * 0.96, CIP_X.n1, 0.019, MAL.gumus());
  const bacakA = silindir(DO41.bacakR, DO41.kafaA - bacakL, DO41.kafaA, MAL.gumus(), 12);
  const bacakB = silindir(DO41.bacakR, -DO41.kafaA, DO41.L / 2 + bacakL, MAL.gumus(), 12);
  const cip = katmanRenk.map((c, i) => kutu([CIP_X.p0, CIP_X.pn, CIP_X.nn][i], [CIP_X.pn, CIP_X.nn, CIP_X.n1][i], cipYarim * 2, cipYarim * 2, MAL.silikon(c)));
  const kapMal = (m: THREE.Material) => m;
  const capEpoksi = std({ color: 0x24252b, roughness: 0.6, metalness: 0 });
  const capBakir = MAL.bakir();
  const capGumus = MAL.gumus();
  const capKat = katmanRenk.map((c) => MAL.silikon(new THREE.Color(c).multiplyScalar(0.5).getHex()));
  const parcalar: Parca[] = [
    { mesh: govde, cap: capEpoksi }, { mesh: bakirA, cap: capBakir }, { mesh: bakirB, cap: MAL.bakir() },
    { mesh: bacakA, cap: capGumus }, { mesh: bacakB, cap: MAL.gumus() }, { mesh: lehA, cap: MAL.gumus() }, { mesh: lehB, cap: MAL.gumus() },
    ...cip.map((m, i) => ({ mesh: m, cap: capKat[i] })),
  ].map((p) => ({ mesh: p.mesh, cap: kapMal(p.cap) }));
  // gövde yarım saydam değil: içi kesit açılınca görünür. Çizim sırasında iç parçalar epoksinin içinde kalır (kesit olmadan görünmezler).
  [govde, bant, bakirA, bakirB, bacakA, bacakB, lehA, lehB, ...cip].forEach((m) => grup.add(m));
  return { grup, parcalar, govde, govdeMal, bant, bacaklar: [bacakA, bacakB], cipKatman: cip };
}

// ---------------------------------------------------------------- kesit: dilim düzlemi + damga tamponuyla kapak
export interface Kesit {
  duzlem: THREE.Plane;
  /** z = c düzlemi: z > c olan kısım kesilir */
  koy(c: number): void;
  goster(a: boolean): void;
  yokEt(): void;
}

export function kesitKur(sahne: THREE.Scene, renderer: THREE.WebGLRenderer, parcalar: Parca[], bant: THREE.Mesh | null, sirasi = 100): Kesit {
  const duzlem = new THREE.Plane(new THREE.Vector3(0, 0, -1), 1e3);
  const kapaklar: THREE.Mesh[] = [];
  const gecici: THREE.Mesh[] = [];
  parcalar.forEach(({ mesh, cap }, i) => {
    const mm = mesh.material as THREE.Material;
    mm.clippingPlanes = [duzlem];
    const ortak: THREE.MeshBasicMaterialParameters = { depthWrite: false, depthTest: false, colorWrite: false, stencilWrite: true, stencilFunc: THREE.AlwaysStencilFunc, clippingPlanes: [duzlem] };
    const arka = new THREE.Mesh(mesh.geometry, new THREE.MeshBasicMaterial({ ...ortak, side: THREE.BackSide, stencilFail: THREE.IncrementWrapStencilOp, stencilZFail: THREE.IncrementWrapStencilOp, stencilZPass: THREE.IncrementWrapStencilOp }));
    const on = new THREE.Mesh(mesh.geometry, new THREE.MeshBasicMaterial({ ...ortak, side: THREE.FrontSide, stencilFail: THREE.DecrementWrapStencilOp, stencilZFail: THREE.DecrementWrapStencilOp, stencilZPass: THREE.DecrementWrapStencilOp }));
    arka.renderOrder = sirasi + i * 3; on.renderOrder = sirasi + i * 3 + 1;
    mesh.add(arka, on);
    gecici.push(arka, on);
    const c = cap as THREE.MeshStandardMaterial;
    Object.assign(c, { depthTest: true, depthWrite: false, stencilWrite: true, stencilRef: 0, stencilFunc: THREE.NotEqualStencilFunc, stencilFail: THREE.ReplaceStencilOp, stencilZFail: THREE.ReplaceStencilOp, stencilZPass: THREE.ReplaceStencilOp });
    const kapak = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), c);
    kapak.renderOrder = sirasi + i * 3 + 2;
    kapak.visible = false;
    kapak.onAfterRender = (r) => r.clearStencil();
    sahne.add(kapak);
    kapaklar.push(kapak);
  });
  if (bant) (bant.material as THREE.Material).clippingPlanes = [duzlem];
  void renderer;
  // kapağın yeri mesh'in dünya konumuna göre değil, yalnız z'ye göre: x–y düzlemi, merkezi parçanın dünya x,y'sinde
  const w = new THREE.Vector3();
  return {
    duzlem,
    koy(c) {
      duzlem.constant = c;
      kapaklar.forEach((k, i) => { parcalar[i].mesh.getWorldPosition(w); k.position.set(w.x, w.y, c); });
    },
    goster(a) { kapaklar.forEach((k) => (k.visible = a)); gecici.forEach((g) => (g.visible = a)); },
    yokEt() { kapaklar.forEach((k) => sahne.remove(k)); gecici.forEach((g) => g.removeFromParent()); },
  };
}
