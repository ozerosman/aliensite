// 3B sahne kurulumu: Three.js sahnesi, kamera, fareyle döndürme/yakınlaştırma, KaTeX etiketleri.
//
// Fizik geleneği: z ekseni yukarı. Kamera bu yüzden z'yi "yukarı" sayar.
// Çizim sadece gerektiğinde yapılır (fare hareketi, geçiş, boyut değişimi); boşta işlemci yemez.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { renkler, type Renkler } from '../sim/grafik';
import { gecisYap, type Gecis } from './gecis';

export interface SahneAyar {
  /** Kamera konumu ve baktığı nokta. */
  kamera?: { konum: [number, number, number]; hedef?: [number, number, number]; gorusAcisi?: number };
  /** Yakınlaştırma sınırları (hedefe uzaklık). */
  yakinlik?: [number, number];
  /** false ise fareyle döndürme kapalı (sabit sunum sahneleri için). */
  dondur?: boolean;
}

export interface Sahne3B {
  sahne: THREE.Scene;
  kamera: THREE.PerspectiveCamera;
  kontrol: OrbitControls;
  renderer: THREE.WebGLRenderer;
  /** O anki dünyanın palet renkleri. */
  renk: Renkler;
  /** Bir sonraki karede çiz (bir şey değiştirdiysen çağır). */
  iste(): void;
  /** Kamerayı yumuşakça yeni konuma ve hedefe götürür. */
  kameraGit(konum: [number, number, number], hedef?: [number, number, number], sure?: number): void;
  /** Nesneyi (ve içindekileri) yumuşakça belirtir ya da kaybettirir. opaklik 0 → gizli. */
  gorunurluk(nesne: THREE.Object3D, opaklik: number, sure?: number): void;
  /** Her karede çalışacak bir geçiş ekler (kendi animasyonların için). */
  gecisEkle(g: Gecis): void;
  yokEt(): void;
}

const v3 = (a: [number, number, number]) => new THREE.Vector3(...a);

export function sahneKur(kap: HTMLElement, ayar: SahneAyar = {}): Sahne3B {
  const { kamera: k = { konum: [6, 4, 3.5] }, yakinlik = [2, 30], dondur = true } = ayar;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.domElement.style.display = 'block';
  kap.appendChild(renderer.domElement);

  // KaTeX etiketleri gerçek HTML olarak tuvalin üstünde durur (keskin yazı, seçilebilir metin).
  const etiketci = new CSS2DRenderer();
  Object.assign(etiketci.domElement.style, { position: 'absolute', inset: '0', pointerEvents: 'none' });
  kap.style.position ||= 'relative';
  kap.appendChild(etiketci.domElement);

  const sahne = new THREE.Scene();
  const kamera = new THREE.PerspectiveCamera(k.gorusAcisi ?? 40, 1, 0.05, 200);
  kamera.up.set(0, 0, 1); // z yukarı
  kamera.position.copy(v3(k.konum));

  // Yumuşak ışık (v0.11 3B stili): gökten hafif mor-beyaz, yerden koyu lacivert; üstüne zayıf bir yönlü ışık.
  sahne.add(new THREE.AmbientLight(0xffffff, 0.9));
  const gok = new THREE.HemisphereLight(0xe6e2ff, 0x1a1745, 1.3);
  gok.position.set(0, 0, 1); // sahnede z yukarı
  sahne.add(gok);
  const isik = new THREE.DirectionalLight(0xffffff, 1.0);
  isik.position.set(4, -3, 8);
  sahne.add(isik);

  const kontrol = new OrbitControls(kamera, renderer.domElement);
  kontrol.target.copy(v3(k.hedef ?? [0, 0, 0]));
  kontrol.enableDamping = true;
  kontrol.dampingFactor = 0.12;
  kontrol.minDistance = yakinlik[0];
  kontrol.maxDistance = yakinlik[1];
  kontrol.enablePan = false;
  kontrol.enabled = dondur;
  kontrol.update();

  let gecisler: Gecis[] = [];
  let kareId = 0;
  // Sinema: 9:16 kayıtta kamera adımlar arasında yavaşça döner ve yaklaşır (uzayli:sinema olayı).
  // donus: derece/saniye (z ekseni etrafında), yakin: saniyede uzaklığın kesri (+ yaklaşır). Geçiş sürerken durur.
  let sinema: { donus: number; yakin: number } | null = null;
  let sonKare = 0;
  const sinemaDinle = (e: Event) => {
    sinema = (e as CustomEvent<{ donus: number; yakin: number } | null>).detail ?? null;
    sonKare = performance.now();
    iste();
  };
  kap.addEventListener('uzayli:sinema', sinemaDinle);

  function kare(simdi: number) {
    kareId = 0;
    const dt = Math.min(0.1, Math.max(0, (simdi - sonKare) / 1000));
    sonKare = simdi;
    gecisler = gecisler.filter((g) => g.ilerle(simdi));
    if (sinema && !gecisler.length) {
      const o = kamera.position.clone().sub(kontrol.target);
      const a = (sinema.donus * Math.PI * dt) / 180;
      const [c, sn] = [Math.cos(a), Math.sin(a)];
      o.set(o.x * c - o.y * sn, o.x * sn + o.y * c, o.z);
      const r = o.length();
      if (r > 1e-6) o.multiplyScalar(Math.min(kontrol.maxDistance, Math.max(kontrol.minDistance, r * (1 - sinema.yakin * dt))) / r);
      kamera.position.copy(kontrol.target).add(o);
      kamera.lookAt(kontrol.target);
    }
    const hareket = kontrol.update(); // sönümleme sürüyorsa true
    renderer.render(sahne, kamera);
    etiketci.render(sahne, kamera);
    if (gecisler.length || hareket || sinema) iste();
  }
  function iste() {
    if (!kareId) kareId = requestAnimationFrame(kare);
  }
  kontrol.addEventListener('change', iste);

  function boyutla() {
    const w = kap.clientWidth;
    const h = kap.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    etiketci.setSize(w, h);
    kamera.aspect = w / h;
    kamera.updateProjectionMatrix();
    iste();
  }
  // Bir aracın içindeyse işaretle: renk havası değişince 3B renkler ancak yeniden kurulumla
  // değişir; ayarlar.js bu işareti görünce sayfayı aynı adresle yeniler (anlatılar kendini kurar).
  kap.closest('[data-arac]')?.setAttribute('data-renk-yenile', '');
  const izleyici = new ResizeObserver(boyutla);
  izleyici.observe(kap);
  boyutla();

  const s: Sahne3B = {
    sahne,
    kamera,
    kontrol,
    renderer,
    renk: renkler(kap),
    iste,
    gecisEkle(g) {
      gecisler.push(g);
      iste();
    },
    kameraGit(konum, hedef, sure = 1.2) {
      const p0 = kamera.position.clone();
      const h0 = kontrol.target.clone();
      const p1 = v3(konum);
      const h1 = hedef ? v3(hedef) : h0.clone();
      // Düz çizgi yerine hedef etrafında yay çizerek git: uzaklık ve yön ayrı ayrı yumuşar.
      const o0 = p0.clone().sub(h0);
      const o1 = p1.clone().sub(h1);
      // Three.js'in küresel koordinatı y'yi yukarı sayar; bizde z yukarı. Eksenleri çevirip hesapla.
      const zUst = (v: THREE.Vector3) => new THREE.Vector3(v.x, v.z, -v.y);
      const geri = (v: THREE.Vector3) => new THREE.Vector3(v.x, -v.z, v.y);
      const k0 = new THREE.Spherical().setFromVector3(zUst(o0));
      const k1 = new THREE.Spherical().setFromVector3(zUst(o1));
      let dTheta = k1.theta - k0.theta;
      if (dTheta > Math.PI) dTheta -= 2 * Math.PI;
      if (dTheta < -Math.PI) dTheta += 2 * Math.PI;
      s.gecisEkle(
        gecisYap(sure, (u) => {
          const kk = new THREE.Spherical(
            k0.radius + (k1.radius - k0.radius) * u,
            k0.phi + (k1.phi - k0.phi) * u,
            k0.theta + dTheta * u,
          );
          kontrol.target.lerpVectors(h0, h1, u);
          kamera.position.copy(kontrol.target).add(geri(new THREE.Vector3().setFromSpherical(kk)));
          kamera.lookAt(kontrol.target);
        }),
      );
    },
    gorunurluk(nesne, opaklik, sure = 0.6) {
      const hedefler: { m: THREE.Material & { opacity: number }; tam: number; bas: number }[] = [];
      const etiketler: { el: HTMLElement; bas: number }[] = [];
      nesne.traverse((o) => {
        const mats = (o as THREE.Mesh).material;
        for (const m of mats ? (Array.isArray(mats) ? mats : [mats]) : []) {
          // Her malzemenin "tam görünür" opaklığı ilk seferde saklanır (yarı saydam kutu 0.35 gibi).
          m.userData.tamOpaklik ??= m.opacity;
          m.transparent = true;
          hedefler.push({ m: m as any, tam: m.userData.tamOpaklik, bas: m.opacity });
        }
        const el = (o as any).isCSS2DObject ? ((o as any).element as HTMLElement) : null;
        if (el) etiketler.push({ el, bas: Number(el.style.opacity || (o.visible ? 1 : 0)) });
      });
      const basOpaklik = nesne.visible ? (nesne.userData.opaklik ?? 1) : 0;
      if (opaklik > 0) nesne.visible = true;
      nesne.traverse((o) => {
        if ((o as any).isCSS2DObject) o.visible = true;
      });
      s.gecisEkle(
        gecisYap(sure, (u) => {
          const a = basOpaklik + (opaklik - basOpaklik) * u;
          nesne.userData.opaklik = a;
          for (const h of hedefler) h.m.opacity = h.tam * a;
          for (const e of etiketler) e.el.style.opacity = String(a);
          if (u >= 1 && opaklik === 0) {
            nesne.visible = false;
            nesne.traverse((o) => {
              if ((o as any).isCSS2DObject) o.visible = false;
            });
          }
        }),
      );
    },
    yokEt() {
      kap.removeEventListener('uzayli:sinema', sinemaDinle);
      izleyici.disconnect();
      kontrol.dispose();
      renderer.dispose();
      kap.replaceChildren();
    },
  };
  return s;
}

/** Tarayıcı WebGL çizebiliyor mu? (Yoksa sayfada düz yazı yedeği gösterilir.) */
export function webglVar(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}
